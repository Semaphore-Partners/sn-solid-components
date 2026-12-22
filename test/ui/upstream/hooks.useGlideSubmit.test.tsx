/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useGlideSubmit.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: there is no `useGlideSubmit` to call. The save is inside
 * `NowForm`'s table mode, so each test renders `<NowForm table sysId>` over a
 * mocked `loadGlideForm` and reads the save from outside it:
 * - `submit(data)` is typing each value into its field and submitting the form
 * - `status` is read from `useFormActions()`: `"saving"` while `submitting`,
 *   `"error"` when there is a `submitError`, `"idle"` otherwise
 * - `error` is `useFormActions()`'s `submitError`
 * - the `serverMessages` of a save that resolved are what the form publishes
 *   to its `session` messages, seen through `messageOptions.onMessage`
 * Left out:
 * - "keeps `submit` stable when the caller passes a fresh array each render":
 *   the referential stability of a hook's callback, which is React's concern.
 * Not reachable (eleven tests). `NowForm` decides what `saveRecord` is sent
 * (only the fields that changed, with its own `ignoreFields`, `baseline` and
 * `inputDisplayValue: true`), keeps the result to itself and catches a
 * failure, so a test that gives the hook its options, checks the exact
 * arguments, reads what `submit` resolved with or catches what it threw has
 * nothing to hold. An exported
 * `createGlideSubmit(() => ({ table, sysId, ignoreFields, baseline, inputDisplayValue }))`
 * returning `{ submit, status, error }` would let them run:
 * - "calls saveRecord with the given table, sysId, and data"
 * - "forwards inputDisplayValue to saveRecord"
 * - "reports success with no field errors"
 * - "returns the new sysId when the save inserted"
 * - "omits sysId when updating an existing record"
 * - "forwards them alongside a partial save"
 * - "surfaces per-field reasons keyed by field name"
 * - "groups multiple reasons for the same field"
 * - "re-throws so the caller can handle it"
 * - "forwards the fields to leave out of the comparison"
 * - "uses the current table and sysId at call time"
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { render, waitFor } from './harness';

/**
 * `toGlideWriteError` is the real implementation — the normalization it does is
 * part of what these tests assert.
 */
const sdk = vi.hoisted(() => ({ loadGlideForm: vi.fn(), saveRecord: vi.fn() }));
vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return { ...actual, ...sdk };
});

import {
  type GlideWriteError,
  GlideWriteFailure,
  type LoadGlideFormResult,
  type SaveRecordResult,
  saveRecord,
} from '@servicenow/ui-sdk';
import { NowForm, NowFormProvider, useFormActions } from '../../../src/ui/unstyled/NowForm';
import type { FormMessageEvent } from '../../../src/ui/unstyled/NowForm';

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

/** The record the form loads: two text fields, nothing required. */
const record = (): LoadGlideFormResult => ({
  schema: {
    type: 'object',
    properties: {
      state: { type: 'string', title: 'State' },
      short_description: { type: 'string', title: 'Short description' },
    },
  },
  ui: {},
  data: { state: '', short_description: '' },
  displayValues: {},
  meta: {
    sysId: 'abc123',
    modCount: 0,
    baseTable: 'incident',
    canRead: true,
    isValid: true,
    lastErrorMessage: '',
    encodedRecord: '',
  },
  formMessages: [],
  fieldMessages: [],
  dataLookupFields: [],
  actions: { buttons: [], links: [], contextMenu: [] },
});

/** Let what was asked for arrive, and what it wrote land. */
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
};

/** `renderHook(() => useGlideSubmit(table, sysId))`, once the form it is in has loaded. */
async function glideSubmit(table: string, sysId?: string) {
  let actions!: ReturnType<typeof useFormActions>;
  const Probe = () => {
    actions = useFormActions();
    return null;
  };
  const onMessage = vi.fn<(event: FormMessageEvent) => void>();
  const onSuccess = vi.fn();
  const view = render(() => (
    <NowFormProvider>
      <Probe />
      <NowForm table={table} sysId={sysId} actions={{ onSuccess }} messageOptions={{ onMessage }} />
    </NowFormProvider>
  ));
  await settle();
  const result = {
    get status(): 'idle' | 'saving' | 'error' {
      if (actions()?.submitting) return 'saving';
      return actions()?.submitError ? 'error' : 'idle';
    },
    get error(): GlideWriteError | null {
      return actions()?.submitError ?? null;
    },
    /** Type the values in, then save. Resolves once the save has been asked for. */
    submit(data: Record<string, string>): void {
      for (const [field, value] of Object.entries(data)) {
        const input = view.container.querySelector(`[data-field="${field}"] input`) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new InputEvent('input', { bubbles: true }));
        flush();
      }
      view.container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      flush();
    },
  };
  /** What the form said the rules said: its `session` messages, as the server sent them. */
  const serverMessages = () =>
    onMessage.mock.calls
      .map(([event]) => event)
      .filter((event) => event.bucket === 'session')
      .map((event) => ({ level: event.level, message: event.text }));
  return { result, serverMessages, onSuccess };
}

beforeEach(() => {
  sdk.loadGlideForm.mockReset();
  sdk.saveRecord.mockReset();
  sdk.loadGlideForm.mockImplementation(async () => record());
  vi.mocked(saveRecord).mockResolvedValue(SAVED);
});

describe('useGlideSubmit', () => {
  describe('initial state', () => {
    it('starts with status = idle and error = null', async () => {
      const { result } = await glideSubmit('incident', 'abc123');
      expect(result.status).toBe('idle');
      expect(result.error).toBeNull();
    });
  });

  describe('successful submit', () => {
    it('sets status to saving then back to idle', async () => {
      let resolve!: () => void;
      vi.mocked(saveRecord).mockReturnValue(
        new Promise<SaveRecordResult>((res) => {
          resolve = () => res(SAVED);
        }),
      );

      const { result } = await glideSubmit('incident', 'abc123');

      // Fire submit without awaiting so the pending promise keeps status = saving
      result.submit({ state: '1' });

      await waitFor(() => expect(result.status).toBe('saving'));

      resolve();
      await waitFor(() => expect(result.status).toBe('idle'));
    });

    it('clears a prior error on a successful submit', async () => {
      vi.mocked(saveRecord).mockRejectedValueOnce(abortFailure());
      const { result } = await glideSubmit('incident', 'abc123');

      // First call fails
      result.submit({});
      await waitFor(() => expect(result.error).not.toBeNull());

      // Second call succeeds
      vi.mocked(saveRecord).mockResolvedValue(SAVED);
      result.submit({});
      await settle();
      expect(result.error).toBeNull();
      expect(result.status).toBe('idle');
    });
  });

  describe('create mode (new record)', () => {
    it("passes the '-1' sentinel straight through", async () => {
      const { result } = await glideSubmit('incident', '-1');
      result.submit({ short_description: 'New' });
      await settle();
      expect(vi.mocked(saveRecord)).toHaveBeenCalledWith(
        expect.objectContaining({
          table: 'incident',
          sysId: '-1',
          instance: undefined,
        }),
      );
    });
  });

  describe('server messages — what the rules said', () => {
    it('forwards them from a resolved save', async () => {
      vi.mocked(saveRecord).mockResolvedValue({
        ...SAVED,
        serverMessages: [{ level: 'neutral', message: 'claim queued' }],
      });
      const { result, serverMessages, onSuccess } = await glideSubmit('incident', 'abc123');
      result.submit({ state: '1' });
      await settle();
      expect(serverMessages()).toEqual([{ level: 'neutral', message: 'claim queued' }]);
      // Messages are not a failure signal.
      expect(onSuccess).toHaveBeenCalledOnce();
      expect(result.error).toBeNull();
    });

    it('reports an empty list when the server sent none', async () => {
      const { result, serverMessages } = await glideSubmit('incident', 'abc123');
      result.submit({ state: '1' });
      await settle();
      expect(vi.mocked(saveRecord)).toHaveBeenCalledOnce();
      expect(serverMessages()).toEqual([]);
    });

    /**
     * The refusal path: `submit` rethrows, so the messages have to reach the
     * caller through `error`, not the resolved result.
     */
    it('exposes them on error when a rule refused the write', async () => {
      vi.mocked(saveRecord).mockRejectedValue(abortFailure([{ level: 'neutral', message: 'this claim is locked' }]));
      const { result } = await glideSubmit('incident', 'abc123');
      result.submit({});
      await settle();
      expect(result.error?.serverMessages).toEqual([{ level: 'neutral', message: 'this claim is locked' }]);
    });
  });

  describe('error handling', () => {
    it('sets status to error when the save rejects', async () => {
      vi.mocked(saveRecord).mockRejectedValue(abortFailure());
      const { result } = await glideSubmit('incident', 'abc123');
      result.submit({});
      await waitFor(() => expect(result.status).toBe('error'));
    });

    /**
     * The reported bug: this used to be the transport layer's
     * "Request failed with status code 403".
     */
    it('exposes the structured failure, not a raw status string', async () => {
      vi.mocked(saveRecord).mockRejectedValue(abortFailure());
      const { result } = await glideSubmit('incident', 'abc123');
      result.submit({});
      await waitFor(() => expect(result.error).not.toBeNull());
      const error = result.error as GlideWriteError;
      expect(error.kind).toBe('business-rule-abort');
      expect(error.message).toBe('This change was blocked by a rule on the server.');
      expect(error.businessRule).toBe('Block save');
      expect(error.message).not.toContain('403');
    });

    it("normalizes a rejection that never reached core's helpers", async () => {
      vi.mocked(saveRecord).mockRejectedValue('string error');
      const { result } = await glideSubmit('incident', 'abc123');
      result.submit({});
      await waitFor(() => expect(result.error).not.toBeNull());
      // Unrecognized, so its own message survives — see errors.ts.
      expect((result.error as GlideWriteError).kind).toBe('unknown');
    });
  });
});
