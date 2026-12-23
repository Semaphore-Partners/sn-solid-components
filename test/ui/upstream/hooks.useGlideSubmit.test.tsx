/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useGlideSubmit.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `useGlideSubmit(table, sysId, options)` is
 * `createGlideSubmit(() => ({ table, sysId, ...options }))`, made in a root.
 * `status` and `error` are accessors there; the helper below reads them
 * after a `flush()`, so a test reads `result.status` as upstream reads
 * `result.current.status`. `act` is the call followed by `flush()`, and a
 * `rerender` with new arguments is a write to the signal the request reads.
 * Left out:
 * - "keeps `submit` stable when the caller passes a fresh array each render":
 *   the referential stability of a hook's callback between renders, which is
 *   React's concern. Ours makes `submit` once, and nothing runs again to make
 *   a second.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, createSignal, flush } from 'solid-js';
import { waitFor } from './harness';

/**
 * The primitive drives core's `saveRecord`, which detects per-field outcomes by
 * comparing what it sent against the record the write echoes back.
 * `toGlideWriteError` is the real implementation — the normalization it does is
 * part of what these tests assert.
 */
vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return { ...actual, saveRecord: vi.fn() };
});

import { type GlideWriteError, GlideWriteFailure, type SaveRecordResult, saveRecord } from '@servicenow/ui-sdk';
import { createGlideSubmit, type GlideSubmitRequest, type SubmitResult } from '../../../src/ui/createGlideSubmit';

/** A clean save with nothing for the server to report. */
const SAVED: SaveRecordResult = {
  status: 'success',
  fieldErrors: [],
  serverValues: {},
  serverMessages: [],
};

/** The failure a business rule abort produces, as core normalizes it. */
function abortFailure(serverMessages?: GlideWriteError['serverMessages']): GlideWriteFailure {
  const error: GlideWriteError = {
    kind: 'business-rule-abort',
    message: 'This change was blocked by a rule on the server.',
    detail:
      "Operation against file 'incident' was aborted by Business Rule 'Block save^abc'. Business Rule Stack:Block save",
    businessRule: 'Block save',
    status: 403,
    ...(serverMessages ? { serverMessages } : {}),
    cause: new Error('Request failed with status code 403'),
  };
  return new GlideWriteFailure(error);
}

type Options = Omit<GlideSubmitRequest, 'table' | 'sysId' | 'instance'>;
type Args = { table: string; sysId?: string; options?: Options };

const roots: Array<() => void> = [];

/** `renderHook(({ table, sysId }) => useGlideSubmit(table, sysId, options), { initialProps })`. */
function glideSubmit(table: string, sysId?: string, options?: Options) {
  const [args, setArgs] = createSignal<Args>({ table, sysId, options });
  const save = createRoot((dispose) => {
    roots.push(dispose);
    return createGlideSubmit(() => ({ table: args().table, sysId: args().sysId, ...args().options }));
  });
  flush();
  const result = {
    submit: save.submit,
    get status() {
      flush();
      return save.status();
    },
    get error() {
      flush();
      return save.error();
    },
  };
  return {
    result,
    rerender(next: Partial<Args>) {
      setArgs((held) => ({ ...held, ...next }));
      flush();
    },
  };
}
/** React's `act`: run it, then apply what it wrote. */
async function act(run: () => void | Promise<void>): Promise<void> {
  await run();
  flush();
}

beforeEach(() => {
  vi.mocked(saveRecord).mockResolvedValue(SAVED);
});

afterEach(() => {
  for (const dispose of roots.splice(0)) dispose();
  vi.clearAllMocks();
});

describe('useGlideSubmit', () => {
  describe('initial state', () => {
    it('starts with status = idle and error = null', () => {
      const { result } = glideSubmit('incident', 'abc123');
      expect(result.status).toBe('idle');
      expect(result.error).toBeNull();
    });
  });

  describe('successful submit', () => {
    it('calls saveRecord with the given table, sysId, and data', async () => {
      const { result } = glideSubmit('incident', 'abc123');
      await act(async () => {
        await result.submit({ state: '1', priority: '2' });
      });
      expect(vi.mocked(saveRecord)).toHaveBeenCalledWith({
        table: 'incident',
        sysId: 'abc123',
        payload: { state: '1', priority: '2' },
        ignoreFields: [],
        instance: undefined,
      });
    });

    it('forwards inputDisplayValue to saveRecord', async () => {
      const { result } = glideSubmit('incident', 'abc123', { inputDisplayValue: true });
      await act(async () => {
        await result.submit({ state: '1' });
      });
      expect(vi.mocked(saveRecord)).toHaveBeenCalledWith({
        table: 'incident',
        sysId: 'abc123',
        payload: { state: '1' },
        ignoreFields: [],
        inputDisplayValue: true,
        instance: undefined,
      });
    });

    it('reports success with no field errors', async () => {
      const { result } = glideSubmit('incident', 'abc123');
      let res: SubmitResult | undefined;
      await act(async () => {
        res = await result.submit({ state: '1' });
      });
      expect(res?.status).toBe('success');
      expect(res?.fieldErrors).toEqual({});
    });

    it('sets status to saving then back to idle', async () => {
      let resolve!: () => void;
      vi.mocked(saveRecord).mockReturnValue(
        new Promise<SaveRecordResult>((res) => {
          resolve = () => res(SAVED);
        }),
      );

      const { result } = glideSubmit('incident', 'abc123');

      // Fire submit without awaiting so the pending promise keeps status = saving
      act(() => {
        result.submit({ state: '1' });
      });

      await waitFor(() => expect(result.status).toBe('saving'));

      resolve();
      await waitFor(() => expect(result.status).toBe('idle'));
    });

    it('clears a prior error on a successful submit', async () => {
      vi.mocked(saveRecord).mockRejectedValueOnce(abortFailure());
      const { result } = glideSubmit('incident', 'abc123');

      // First call fails; fire-and-forget so the re-throw doesn't escape act
      act(() => {
        result.submit({}).catch(() => {});
      });
      await waitFor(() => expect(result.error).not.toBeNull());

      // Second call succeeds
      vi.mocked(saveRecord).mockResolvedValue(SAVED);
      await act(async () => {
        await result.submit({});
      });
      expect(result.error).toBeNull();
      expect(result.status).toBe('idle');
    });
  });

  describe('create mode (new record)', () => {
    it('returns the new sysId when the save inserted', async () => {
      // `saveRecord` decides insert-vs-update from the sys_id; the primitive just
      // forwards whatever id comes back.
      vi.mocked(saveRecord).mockResolvedValue({ ...SAVED, sysId: 'new123' });
      const { result } = glideSubmit('incident', '');
      let res: SubmitResult | undefined;
      await act(async () => {
        res = await result.submit({ short_description: 'New' });
      });
      expect(vi.mocked(saveRecord)).toHaveBeenCalledWith({
        table: 'incident',
        sysId: '',
        payload: { short_description: 'New' },
        ignoreFields: [],
        instance: undefined,
      });
      expect(res?.sysId).toBe('new123');
    });

    it("passes the '-1' sentinel straight through", async () => {
      const { result } = glideSubmit('incident', '-1');
      await act(async () => {
        await result.submit({ short_description: 'New' });
      });
      expect(vi.mocked(saveRecord)).toHaveBeenCalledWith(
        expect.objectContaining({
          table: 'incident',
          sysId: '-1',
          instance: undefined,
        }),
      );
    });

    it('omits sysId when updating an existing record', async () => {
      const { result } = glideSubmit('incident', 'abc123');
      let res: SubmitResult | undefined;
      await act(async () => {
        res = await result.submit({ state: '2' });
      });
      expect(res?.sysId).toBeUndefined();
    });
  });

  describe('server messages — what the rules said', () => {
    it('forwards them from a resolved save', async () => {
      vi.mocked(saveRecord).mockResolvedValue({
        ...SAVED,
        serverMessages: [{ level: 'neutral', message: 'claim queued' }],
      });
      const { result } = glideSubmit('incident', 'abc123');
      let res: SubmitResult | undefined;
      await act(async () => {
        res = await result.submit({ state: '1' });
      });
      expect(res?.serverMessages).toEqual([{ level: 'neutral', message: 'claim queued' }]);
      // Messages are not a failure signal.
      expect(res?.status).toBe('success');
      expect(result.error).toBeNull();
    });

    it('forwards them alongside a partial save', async () => {
      vi.mocked(saveRecord).mockResolvedValue({
        status: 'partial',
        fieldErrors: [{ field: 'state', message: 'replaced' }],
        serverValues: { state: '3' },
        serverMessages: [{ level: 'caution', message: 'state was corrected' }],
      });
      const { result } = glideSubmit('incident', 'abc123');
      let res: SubmitResult | undefined;
      await act(async () => {
        res = await result.submit({ state: '1' });
      });
      expect(res?.serverMessages).toEqual([{ level: 'caution', message: 'state was corrected' }]);
      expect(res?.fieldErrors).toEqual({ state: ['replaced'] });
    });

    it('reports an empty list when the server sent none', async () => {
      const { result } = glideSubmit('incident', 'abc123');
      let res: SubmitResult | undefined;
      await act(async () => {
        res = await result.submit({ state: '1' });
      });
      expect(res?.serverMessages).toEqual([]);
    });

    /**
     * The refusal path: `submit` rethrows, so the messages have to reach the
     * caller through `error`, not the resolved result.
     */
    it('exposes them on error when a rule refused the write', async () => {
      vi.mocked(saveRecord).mockRejectedValue(abortFailure([{ level: 'neutral', message: 'this claim is locked' }]));
      const { result } = glideSubmit('incident', 'abc123');
      await act(async () => {
        await result.submit({}).catch(() => {});
      });
      expect(result.error?.serverMessages).toEqual([{ level: 'neutral', message: 'this claim is locked' }]);
    });
  });

  describe('partial saves — the server kept something else', () => {
    /**
     * A before business rule that overwrites a submitted value produces an
     * HTTP 200. Without this reporting, a form would treat it as a clean save
     * and close over the user's discarded input.
     */
    it('surfaces per-field reasons keyed by field name', async () => {
      vi.mocked(saveRecord).mockResolvedValue({
        status: 'partial',
        fieldErrors: [
          {
            field: 'description',
            message: 'The server saved a different value.',
            value: 'rewritten by a rule',
            submitted: 'typed by the user',
          },
        ],
        serverValues: { description: 'rewritten by a rule' },
        serverMessages: [],
      });
      const { result } = glideSubmit('incident', 'abc123');
      let res: SubmitResult | undefined;
      await act(async () => {
        res = await result.submit({ description: 'typed by the user' });
      });
      expect(res?.status).toBe('partial');
      expect(res?.fieldErrors).toEqual({
        description: ['The server saved a different value.'],
      });
      expect(res?.serverValues.description).toBe('rewritten by a rule');
      // The detailed form keeps what we submitted, so a caller can explain it.
      expect(res?.fieldWriteErrors[0].submitted).toBe('typed by the user');
      // A partial save is not a failure: status stays idle, no error banner.
      expect(result.status).toBe('idle');
      expect(result.error).toBeNull();
    });

    it('groups multiple reasons for the same field', async () => {
      vi.mocked(saveRecord).mockResolvedValue({
        status: 'partial',
        fieldErrors: [
          { field: 'state', message: 'first reason' },
          { field: 'state', message: 'second reason' },
        ],
        serverValues: {},
        serverMessages: [],
      });
      const { result } = glideSubmit('incident', 'abc123');
      let res: SubmitResult | undefined;
      await act(async () => {
        res = await result.submit({});
      });
      expect(res?.fieldErrors.state).toEqual(['first reason', 'second reason']);
    });
  });

  describe('error handling', () => {
    it('sets status to error when the save rejects', async () => {
      vi.mocked(saveRecord).mockRejectedValue(abortFailure());
      const { result } = glideSubmit('incident', 'abc123');
      act(() => {
        result.submit({}).catch(() => {});
      });
      await waitFor(() => expect(result.status).toBe('error'));
    });

    /**
     * The reported bug: this used to be the transport layer's
     * "Request failed with status code 403".
     */
    it('exposes the structured failure, not a raw status string', async () => {
      vi.mocked(saveRecord).mockRejectedValue(abortFailure());
      const { result } = glideSubmit('incident', 'abc123');
      act(() => {
        result.submit({}).catch(() => {});
      });
      await waitFor(() => expect(result.error).not.toBeNull());
      const error = result.error as GlideWriteError;
      expect(error.kind).toBe('business-rule-abort');
      expect(error.message).toBe('This change was blocked by a rule on the server.');
      expect(error.businessRule).toBe('Block save');
      expect(error.message).not.toContain('403');
    });

    it("normalizes a rejection that never reached core's helpers", async () => {
      vi.mocked(saveRecord).mockRejectedValue('string error');
      const { result } = glideSubmit('incident', 'abc123');
      act(() => {
        result.submit({}).catch(() => {});
      });
      await waitFor(() => expect(result.error).not.toBeNull());
      // Unrecognized, so its own message survives — see errors.ts.
      expect((result.error as GlideWriteError).kind).toBe('unknown');
    });

    it('re-throws so the caller can handle it', async () => {
      const failure = abortFailure();
      vi.mocked(saveRecord).mockRejectedValue(failure);
      const { result } = glideSubmit('incident', 'abc123');
      let caughtError: unknown;
      await act(async () => {
        try {
          await result.submit({});
        } catch (e) {
          caughtError = e;
        }
      });
      expect(caughtError).toBe(failure);
      expect(caughtError).toBeInstanceOf(Error);
    });
  });

  describe('ignoreFields', () => {
    /**
     * Journal fields write successfully but read back empty, so comparing them
     * would report every entry as discarded. The form derives this list from
     * its schema; the primitive just forwards it.
     */
    it('forwards the fields to leave out of the comparison', async () => {
      const { result } = glideSubmit('incident', 'abc123', {
        ignoreFields: ['work_notes', 'comments'],
      });
      await act(async () => {
        await result.submit({ work_notes: 'called the user' });
      });
      expect(vi.mocked(saveRecord)).toHaveBeenCalledWith({
        table: 'incident',
        sysId: 'abc123',
        payload: { work_notes: 'called the user' },
        ignoreFields: ['work_notes', 'comments'],
        instance: undefined,
      });
    });
  });

  describe('table and sysId binding', () => {
    it('uses the current table and sysId at call time', async () => {
      const { result, rerender } = glideSubmit('incident', 'abc');
      rerender({ table: 'sys_user', sysId: 'xyz' });
      await act(async () => {
        await result.submit({ name: 'Alice' });
      });
      expect(vi.mocked(saveRecord)).toHaveBeenCalledWith({
        table: 'sys_user',
        sysId: 'xyz',
        payload: { name: 'Alice' },
        ignoreFields: [],
        instance: undefined,
      });
    });
  });
});
