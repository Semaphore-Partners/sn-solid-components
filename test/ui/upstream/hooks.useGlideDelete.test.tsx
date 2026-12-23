/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useGlideDelete.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `useGlideDelete(table, sysId)` is
 * `createGlideDelete(() => ({ table, sysId }))`, made in a root. `status`
 * and `error` are accessors there; the helper below reads them after a
 * `flush()`, so a test reads `result.status` as upstream reads
 * `result.current.status`. `act` is the call followed by `flush()`.
 * Left out: nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, flush } from 'solid-js';
import { waitFor } from './harness';

/**
 * `toGlideWriteError` stays real — normalizing a rejection into a
 * {@link GlideWriteError} is part of the primitive's contract, so mocking it
 * would remove what these tests check.
 */
vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return { ...actual, deleteRecord: vi.fn() };
});

import { deleteRecord, type GlideWriteError, GlideWriteFailure, type ValidationFormMessage } from '@servicenow/ui-sdk';
import { createGlideDelete } from '../../../src/ui/createGlideDelete';

/** A delete blocked by a business rule, as core normalizes it. */
function blockedDelete(serverMessages?: GlideWriteError['serverMessages']): GlideWriteFailure {
  return new GlideWriteFailure({
    kind: 'business-rule-abort',
    message: 'This change was blocked by a rule on the server.',
    detail:
      "Operation against file 'incident' was aborted by Business Rule 'Block delete^abc'. Business Rule Stack:Block delete",
    businessRule: 'Block delete',
    status: 403,
    ...(serverMessages ? { serverMessages } : {}),
    cause: new Error('Request failed with status code 403'),
  });
}

const roots: Array<() => void> = [];

/** `renderHook(() => useGlideDelete(table, sysId))`. */
function glideDelete(table: string, sysId: string) {
  const record = createRoot((dispose) => {
    roots.push(dispose);
    return createGlideDelete(() => ({ table, sysId }));
  });
  flush();
  const result = {
    remove: record.remove,
    get status() {
      flush();
      return record.status();
    },
    get error() {
      flush();
      return record.error();
    },
  };
  return { result };
}
/** React's `act`: run it, then apply what it wrote. */
async function act(run: () => void | Promise<void>): Promise<void> {
  await run();
  flush();
}

beforeEach(() => {
  vi.mocked(deleteRecord).mockResolvedValue({ messages: [] });
});

afterEach(() => {
  for (const dispose of roots.splice(0)) dispose();
  vi.clearAllMocks();
});

describe('useGlideDelete', () => {
  it('starts with status = idle and error = null', () => {
    const { result } = glideDelete('incident', 'abc123');
    expect(result.status).toBe('idle');
    expect(result.error).toBeNull();
  });

  it('calls deleteRecord with the given table and sysId', async () => {
    const { result } = glideDelete('incident', 'abc123');
    await act(async () => {
      await result.remove();
    });
    expect(vi.mocked(deleteRecord)).toHaveBeenCalledWith(
      expect.objectContaining({
        table: 'incident',
        sysId: 'abc123',
        instance: undefined,
      }),
    );
  });

  it('sets status to deleting then back to idle', async () => {
    let resolve!: () => void;
    vi.mocked(deleteRecord).mockReturnValue(
      new Promise((res) => {
        resolve = () => res({ messages: [] });
      }),
    );
    const { result } = glideDelete('incident', 'abc123');
    act(() => {
      result.remove();
    });
    await waitFor(() => expect(result.status).toBe('deleting'));
    resolve();
    await waitFor(() => expect(result.status).toBe('idle'));
  });

  /**
   * A rule can block a delete just as it can block a save. This used to arrive
   * as "Request failed with status code 403".
   */
  it('exposes a blocked delete as a structured failure', async () => {
    vi.mocked(deleteRecord).mockRejectedValue(blockedDelete());
    const { result } = glideDelete('incident', 'abc123');
    act(() => {
      result.remove().catch(() => {});
    });
    await waitFor(() => expect(result.status).toBe('error'));
    const error = result.error as GlideWriteError;
    expect(error.kind).toBe('business-rule-abort');
    expect(error.message).toBe('This change was blocked by a rule on the server.');
    expect(error.businessRule).toBe('Block delete');
    expect(error.message).not.toContain('403');
  });

  it("normalizes a rejection that never reached core's helpers", async () => {
    vi.mocked(deleteRecord).mockRejectedValue('boom');
    const { result } = glideDelete('incident', 'abc123');
    act(() => {
      result.remove().catch(() => {});
    });
    await waitFor(() => expect(result.error).not.toBeNull());
    // Unrecognized, so its own message survives — see errors.ts.
    expect((result.error as GlideWriteError).kind).toBe('unknown');
  });

  it('re-throws so the caller can handle it', async () => {
    const failure = blockedDelete();
    vi.mocked(deleteRecord).mockRejectedValue(failure);
    const { result } = glideDelete('incident', 'abc123');
    let caught: unknown;
    await act(async () => {
      try {
        await result.remove();
      } catch (e) {
        caught = e;
      }
    });
    expect(caught).toBe(failure);
  });

  it('clears a prior error on a successful delete', async () => {
    vi.mocked(deleteRecord).mockRejectedValueOnce(blockedDelete());
    const { result } = glideDelete('incident', 'abc123');
    act(() => {
      result.remove().catch(() => {});
    });
    await waitFor(() => expect(result.error).not.toBeNull());
    await act(async () => {
      await result.remove();
    });
    expect(result.error).toBeNull();
    expect(result.status).toBe('idle');
  });

  describe('server messages', () => {
    it('resolves with what a rule said while allowing the delete', async () => {
      // The record is gone, so this response is the only place they exist.
      vi.mocked(deleteRecord).mockResolvedValue({
        messages: [{ level: 'neutral', message: 'Linked tasks were reassigned.' }],
      });
      const { result } = glideDelete('incident', 'abc123');
      let messages: ValidationFormMessage[] | undefined;
      await act(async () => {
        messages = await result.remove();
      });
      expect(messages).toEqual([{ level: 'neutral', message: 'Linked tasks were reassigned.' }]);
    });

    it('resolves with an empty list when the server sent none', async () => {
      const { result } = glideDelete('incident', 'abc123');
      let messages: ValidationFormMessage[] | undefined;
      await act(async () => {
        messages = await result.remove();
      });
      expect(messages).toEqual([]);
    });

    it('exposes them on error when a rule refused the delete', async () => {
      vi.mocked(deleteRecord).mockRejectedValue(
        blockedDelete([{ level: 'neutral', message: 'an approved claim may not be deleted' }]),
      );
      const { result } = glideDelete('incident', 'abc123');
      await act(async () => {
        await result.remove().catch(() => {});
      });
      expect(result.error?.serverMessages).toEqual([
        { level: 'neutral', message: 'an approved claim may not be deleted' },
      ]);
    });
  });
});
