/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useGlideActions.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `useGlideActions(table, sysId, options)` is
 * `createGlideActions(() => ({ table, sysId, ...options }))`, which returns the
 * read itself, an async memo, in place of `{ actions, loading, error, reload }`.
 * The helper below reads it the way a page does and reports upstream's four
 * from what is on screen:
 * - `actions` is what `actions()` gave under `<Loading>` (the object itself,
 *   so `toBe` holds), `null` while the fallback or a failure shows in its place
 * - `loading` is the `<Loading>` fallback showing, or `isPending(() => actions())`
 * - `error` is the message of what reached `<Errored>` (a thrown value that
 *   is not an `Error`, as text)
 * - `reload()` is `refresh(actions)`
 * A `rerender` with new arguments is a write to the signal the request reads.
 * Where upstream expects `query`, `encodedRecord` or `instance` to be among
 * the loader's arguments as `undefined`, ours passes the request on as it was
 * given (and leaves `instance` out when no provider sets one), so those check
 * that the arguments carry none.
 * - "ignores a reload captured before the sysId changed": upstream's `reload`
 *   is a new function each time the arguments change, and one kept from
 *   before does nothing. Ours has one reload, `refresh(actions)`, and it
 *   always asks for the request as it is now. So the test checks what the
 *   behaviour is for: a reload after the sysId changed asks for the new
 *   record, never the old one, and leaves the new record's actions in place.
 * Left out: nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, Errored, flush, isPending, Loading, refresh } from 'solid-js';
import { render, waitFor } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return { ...actual, fetchFormActions: vi.fn() };
});

import { fetchFormActions, type FormActionsResult } from '@servicenow/ui-sdk';
import { createGlideActions, type GlideActions, type GlideActionsRequest } from '../../../src/ui/createGlideActions';

const RESULT = { buttons: [], links: [], contextMenu: [] };

type Options = Omit<GlideActionsRequest, 'table' | 'sysId' | 'instance'>;
type Args = { table: string; sysId?: string; options?: Options };

/** `renderHook((args) => useGlideActions(args.table, args.sysId, args.options), { initialProps })`. */
function glideActions(table: string, sysId?: string, options?: Options) {
  const [args, setArgs] = createSignal<Args>({ table, sysId, options });
  let read!: GlideActions;
  let given: FormActionsResult | null = null;
  function Reader() {
    read = createGlideActions(() => ({ table: args().table, sysId: args().sysId, ...args().options }));
    return (
      <output data-part="actions" data-pending={String(isPending(() => read()))}>
        {JSON.stringify((given = read()))}
      </output>
    );
  }
  const view = render(() => (
    <Errored
      fallback={(error) => (
        <output data-part="error">{error() instanceof Error ? (error() as Error).message : String(error())}</output>
      )}
    >
      <Loading fallback={<output data-part="loading" />}>
        <Reader />
      </Loading>
    </Errored>
  ));
  flush();
  const part = (name: string) => view.container.querySelector(`[data-part="${name}"]`);
  const result = {
    get actions(): FormActionsResult | null {
      return part('actions') ? given : null;
    },
    get loading(): boolean {
      return part('loading') !== null || part('actions')?.getAttribute('data-pending') === 'true';
    },
    get error(): string | null {
      return part('error')?.textContent ?? null;
    },
    reload: async (): Promise<void> => {
      await refresh(read);
    },
  };
  return {
    result,
    rerender(next: Partial<Args>) {
      setArgs((held) => ({ ...held, ...next }));
      flush();
    },
    unmount: view.unmount,
  };
}
/** React's async `act`: run it, let what it settled land, then apply that. */
async function act(run: () => void | Promise<void>): Promise<void> {
  await run();
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
}

beforeEach(() => {
  vi.mocked(fetchFormActions).mockResolvedValue(RESULT);
});

afterEach(() => {
  vi.mocked(fetchFormActions).mockReset();
});

describe('useGlideActions', () => {
  it('fetches on mount and exposes the actions', async () => {
    const { result } = glideActions('incident', 'abc123', { view: 'default' });
    await waitFor(() => expect(result.actions).toBe(RESULT));
    expect(result.error).toBeNull();
    expect(vi.mocked(fetchFormActions)).toHaveBeenCalledWith(
      expect.objectContaining({
        table: 'incident',
        sysId: 'abc123',
        view: 'default',
      }),
    );
    const sent = vi.mocked(fetchFormActions).mock.calls[0][0];
    expect(sent.query).toBeUndefined();
    expect(sent.encodedRecord).toBeUndefined();
    expect(sent.instance).toBeUndefined();
  });

  it('starts loading when enabled, and idle when not', () => {
    vi.mocked(fetchFormActions).mockReturnValue(new Promise(() => {}));
    expect(glideActions('incident', 'abc').result.loading).toBe(true);
    expect(glideActions('incident', 'abc', { enabled: false }).result.loading).toBe(false);
  });

  it('does not fetch when enabled is false', () => {
    const { result } = glideActions('incident', 'abc123', { enabled: false });
    expect(vi.mocked(fetchFormActions)).not.toHaveBeenCalled();
    expect(result.actions).toBeNull();
  });

  it('surfaces an error when the fetch rejects', async () => {
    vi.mocked(fetchFormActions).mockRejectedValue(new Error('boom'));
    const { result } = glideActions('incident', 'abc123');
    await waitFor(() => expect(result.error).toBe('boom'));
    expect(result.actions).toBeNull();
  });

  it('coerces a non-Error mount rejection to a string', async () => {
    vi.mocked(fetchFormActions).mockRejectedValue('plain string');
    const { result } = glideActions('incident', 'abc123');
    await waitFor(() => expect(result.error).toBe('plain string'));
  });

  it('refetches when encodedRecord changes (conditions re-evaluate)', async () => {
    const { rerender } = glideActions('incident', 'abc123', { encodedRecord: 'enc-1' });
    await waitFor(() => expect(vi.mocked(fetchFormActions)).toHaveBeenCalledTimes(1));
    rerender({ options: { encodedRecord: 'enc-2' } });
    await waitFor(() => expect(vi.mocked(fetchFormActions)).toHaveBeenCalledTimes(2));
    expect(vi.mocked(fetchFormActions).mock.calls[1][0]).toMatchObject({
      encodedRecord: 'enc-2',
    });
  });

  it('reload() refetches on demand', async () => {
    const { result } = glideActions('incident', 'abc123');
    await waitFor(() => expect(vi.mocked(fetchFormActions)).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.reload();
    });
    expect(vi.mocked(fetchFormActions)).toHaveBeenCalledTimes(2);
  });

  // `refresh(actions)` rejects with the failure, where a hook's `reload()` resolves; it reaches `<Errored>` either way.
  it('reload() surfaces an Error message', async () => {
    const { result } = glideActions('incident', 'abc123');
    await waitFor(() => expect(result.actions).toBe(RESULT));
    vi.mocked(fetchFormActions).mockRejectedValueOnce(new Error('reload boom'));
    await act(async () => {
      await result.reload().catch(() => {});
    });
    expect(result.error).toBe('reload boom');
  });

  it('reload() coerces a non-Error rejection to a string', async () => {
    const { result } = glideActions('incident', 'abc123');
    await waitFor(() => expect(result.actions).toBe(RESULT));
    vi.mocked(fetchFormActions).mockRejectedValueOnce('reload string');
    await act(async () => {
      await result.reload().catch(() => {});
    });
    expect(result.error).toBe('reload string');
  });

  it('reload() passes an omitted sysId through', async () => {
    const { result } = glideActions('incident');
    await waitFor(() => expect(vi.mocked(fetchFormActions)).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.reload();
    });
    expect(vi.mocked(fetchFormActions).mock.calls[1][0]).toMatchObject({
      sysId: undefined,
    });
  });

  it('ignores a stale resolved fetch after deps change', async () => {
    let resolveStale!: (v: typeof RESULT) => void;
    const stale = { buttons: [{}], links: [], contextMenu: [] };
    vi.mocked(fetchFormActions)
      .mockImplementationOnce(
        () =>
          new Promise((res) => {
            resolveStale = res as (v: typeof RESULT) => void;
          }),
      )
      .mockResolvedValue(RESULT);
    const { rerender, result } = glideActions('incident', 'abc123', { encodedRecord: 'e1' });
    // Change deps so the first request is dropped before it resolves.
    rerender({ options: { encodedRecord: 'e2' } });
    await waitFor(() => expect(result.actions).toBe(RESULT));
    // Resolving the stale first fetch must not overwrite the current result.
    await act(async () => {
      resolveStale(stale as unknown as typeof RESULT);
    });
    expect(result.actions).toBe(RESULT);
  });

  it('ignores a stale rejected fetch after deps change', async () => {
    let rejectStale!: (e: unknown) => void;
    vi.mocked(fetchFormActions)
      .mockImplementationOnce(
        () =>
          new Promise((_res, rej) => {
            rejectStale = rej;
          }),
      )
      .mockResolvedValue(RESULT);
    const { rerender, result } = glideActions('incident', 'abc123', { encodedRecord: 'e1' });
    rerender({ options: { encodedRecord: 'e2' } });
    await waitFor(() => expect(result.actions).toBe(RESULT));
    await act(async () => {
      rejectStale(new Error('stale'));
    });
    // A stale rejection must not surface as an error.
    expect(result.error).toBeNull();
  });

  it('ignores a reload captured before the sysId changed', async () => {
    const old = { buttons: [], links: [], contextMenu: [] };
    const current = { buttons: [], links: [], contextMenu: [] };
    vi.mocked(fetchFormActions).mockImplementation(async ({ sysId }) => (sysId === 'old' ? old : current));
    const { result, rerender } = glideActions('incident', 'old');
    await waitFor(() => expect(result.actions).toBe(old));
    const reloadOfOld = result.reload;
    rerender({ sysId: 'new' });
    await waitFor(() => expect(result.actions).toBe(current));
    vi.mocked(fetchFormActions).mockClear();
    await act(async () => {
      await reloadOfOld();
    });
    expect(vi.mocked(fetchFormActions)).not.toHaveBeenCalledWith(expect.objectContaining({ sysId: 'old' }));
    expect(result.actions).toBe(current);
  });

  it('ignores a reload captured before the hook was disabled', async () => {
    const { result, rerender } = glideActions('incident', 'abc123', { enabled: true });
    await waitFor(() => expect(result.actions).toBe(RESULT));
    const reloadWhileEnabled = result.reload;
    rerender({ options: { enabled: false } });
    expect(result.actions).toBeNull();
    vi.mocked(fetchFormActions).mockClear();
    await act(async () => {
      await reloadWhileEnabled();
    });
    expect(vi.mocked(fetchFormActions)).not.toHaveBeenCalled();
    expect(result.actions).toBeNull();
  });

  it('reload() clears actions instead of fetching when disabled', async () => {
    const { result } = glideActions('incident', 'abc123', { enabled: false });
    await act(async () => {
      await result.reload();
    });
    expect(vi.mocked(fetchFormActions)).not.toHaveBeenCalled();
    expect(result.actions).toBeNull();
  });

  it('passes an omitted sysId through', async () => {
    glideActions('incident');
    await waitFor(() =>
      expect(vi.mocked(fetchFormActions)).toHaveBeenCalledWith(
        expect.objectContaining({
          table: 'incident',
          sysId: undefined,
        }),
      ),
    );
    expect(vi.mocked(fetchFormActions).mock.calls[0][0].instance).toBeUndefined();
  });
});
