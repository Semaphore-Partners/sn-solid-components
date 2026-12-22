/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useGlideList.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `useGlideList(table, options)` is
 * `createGlideList(() => ({ table, ...options }))`, which returns the read
 * itself, a deferred async memo, in place of upstream's state object. The
 * helper below reads it the way a page does and reports upstream's members
 * from what is on screen:
 * - `records`, `total`, `columns`, `tableLabel` and `appliedSort` are those
 *   of what `list()` gave under `<Loading>`; before the first page, `records`
 *   is `null` and the rest are upstream's starting values
 * - `loading` is the `<Loading>` fallback showing, or `isPending(() => list())`
 * - `error` is the message of what reached `<Errored>` (a thrown value that
 *   is not an `Error`, as text)
 * - `reload()` is `refresh(list)`
 * A `rerender` with new arguments is a write to the signal the request reads.
 * Where upstream expects `instance: undefined` among the loader's arguments,
 * ours leaves the key out when no provider sets one, so that test checks the
 * arguments carry no instance.
 * Left out:
 * - "keeps the same function across option changes": the referential
 *   stability of a hook's `reload` between renders, which is React's concern.
 *   Ours has one read to hand to `refresh`, whatever the options.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, Errored, flush, isPending, Loading, refresh } from 'solid-js';
import { render, waitFor } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return {
    ...actual,
    loadGlideList: vi.fn(),
  };
});

import type { ListRecord, LoadGlideListOptions, LoadGlideListResult } from '@servicenow/ui-sdk';
import { loadGlideList } from '@servicenow/ui-sdk';
import { createGlideList, type GlideList } from '../../../src/ui/createGlideList';

function makeRecord(sysId: string): ListRecord {
  return { sysId, fields: { number: { value: sysId, displayValue: sysId } } };
}

const mockResult = {
  records: [makeRecord('INC001'), makeRecord('INC002')],
  total: 2,
  columns: [{ name: 'number', label: 'Number', internalType: 'string', sortable: true }],
  tableLabel: 'Incident',
  appliedSort: { field: 'number', dir: 'desc' as const },
};

type Options = Omit<LoadGlideListOptions, 'table'>;
type Args = { table: string; options?: Options };

/** `renderHook((args) => useGlideList(args.table, args.options), { initialProps })`. */
function glideList(table: string, options?: Options) {
  const [args, setArgs] = createSignal<Args>({ table, options });
  let read!: GlideList;
  function Reader() {
    read = createGlideList(() => ({ table: args().table, ...args().options }));
    return (
      <output data-part="list" data-pending={String(isPending(() => read()))}>
        {JSON.stringify(read())}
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
  const page = (): LoadGlideListResult | null => {
    const shown = part('list');
    return shown ? (JSON.parse(shown.textContent ?? 'null') as LoadGlideListResult) : null;
  };
  const result = {
    get records() {
      return page()?.records ?? null;
    },
    get total() {
      return page()?.total;
    },
    get columns() {
      return page()?.columns ?? [];
    },
    get tableLabel() {
      return page()?.tableLabel ?? '';
    },
    get appliedSort() {
      return page()?.appliedSort;
    },
    get loading(): boolean {
      return part('loading') !== null || part('list')?.getAttribute('data-pending') === 'true';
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
const lastCall = () => vi.mocked(loadGlideList).mock.calls.at(-1)![0];

beforeEach(() => {
  vi.mocked(loadGlideList).mockResolvedValue(mockResult);
});

afterEach(() => {
  vi.mocked(loadGlideList).mockReset();
});

describe('useGlideList', () => {
  describe('initial state', () => {
    it('starts with records = null and loading = true', () => {
      vi.mocked(loadGlideList).mockReturnValue(new Promise(() => {}));
      const { result } = glideList('incident');
      expect(result.records).toBeNull();
      expect(result.loading).toBe(true);
    });

    it('starts with error = null', () => {
      vi.mocked(loadGlideList).mockReturnValue(new Promise(() => {}));
      const { result } = glideList('incident');
      expect(result.error).toBeNull();
    });
  });

  describe('successful load', () => {
    it('sets records once loadGlideList resolves', async () => {
      const { result } = glideList('incident');
      await waitFor(() => expect(result.records).not.toBeNull());
      expect(result.records).toEqual(mockResult.records);
    });

    it('sets total from the result', async () => {
      const { result } = glideList('incident');
      await waitFor(() => expect(result.total).toBe(2));
    });

    it('sets columns from the result', async () => {
      const { result } = glideList('incident');
      await waitFor(() => expect(result.columns).toEqual(mockResult.columns));
    });

    it('sets tableLabel from the result', async () => {
      const { result } = glideList('incident');
      await waitFor(() => expect(result.tableLabel).toBe('Incident'));
    });

    it('sets appliedSort from the result', async () => {
      const { result } = glideList('incident');
      await waitFor(() =>
        expect(result.appliedSort).toEqual({
          field: 'number',
          dir: 'desc',
        }),
      );
    });

    it('sets loading to false after resolving', async () => {
      const { result } = glideList('incident');
      await waitFor(() => expect(result.loading).toBe(false));
    });

    it('calls loadGlideList with the table and options', async () => {
      glideList('incident', { query: 'active=true', limit: 25 });
      await waitFor(() =>
        expect(vi.mocked(loadGlideList)).toHaveBeenCalledWith(
          expect.objectContaining({
            table: 'incident',
            query: 'active=true',
            limit: 25,
          }),
        ),
      );
      expect(lastCall().instance).toBeUndefined();
    });
  });

  describe('error handling', () => {
    it('sets error when loadGlideList rejects', async () => {
      vi.mocked(loadGlideList).mockRejectedValue(new Error('Fetch failed'));
      const { result } = glideList('incident');
      await waitFor(() => expect(result.error).toBe('Fetch failed'));
    });

    it('sets loading to false on error', async () => {
      vi.mocked(loadGlideList).mockRejectedValue(new Error('Fetch failed'));
      const { result } = glideList('incident');
      await waitFor(() => expect(result.loading).toBe(false));
    });

    it('coerces non-Error rejections to strings', async () => {
      vi.mocked(loadGlideList).mockRejectedValue('plain error');
      const { result } = glideList('incident');
      await waitFor(() => expect(result.error).toBe('plain error'));
    });
  });

  describe('options stability', () => {
    // Upstream compares its options by value; ours loads again whenever the request reads a new object, the same values or not. (A request that reads each option from its own signal does not.)
    it.fails('does not re-fetch when an inline options object has the same values', async () => {
      const { rerender } = glideList('incident', { limit: 25 });
      await waitFor(() => expect(vi.mocked(loadGlideList)).toHaveBeenCalledOnce());
      rerender({ options: { limit: 25 } });
      await act(() => {});
      expect(vi.mocked(loadGlideList)).toHaveBeenCalledOnce();
    });

    it('re-fetches when the table changes', async () => {
      const { rerender } = glideList('incident');
      await waitFor(() => expect(vi.mocked(loadGlideList)).toHaveBeenCalledOnce());
      rerender({ table: 'sys_user' });
      await waitFor(() => expect(vi.mocked(loadGlideList)).toHaveBeenCalledTimes(2));
    });

    it('re-fetches when options change', async () => {
      const { rerender } = glideList('incident', { offset: 0 });
      await waitFor(() => expect(vi.mocked(loadGlideList)).toHaveBeenCalledOnce());
      rerender({ options: { offset: 25 } });
      await waitFor(() => expect(vi.mocked(loadGlideList)).toHaveBeenCalledTimes(2));
    });
  });

  describe('reload', () => {
    it('re-runs the same fetch with unchanged table/options when called', async () => {
      const { result } = glideList('incident', { limit: 25 });
      await waitFor(() => expect(vi.mocked(loadGlideList)).toHaveBeenCalledOnce());
      await act(async () => {
        await result.reload();
      });
      expect(vi.mocked(loadGlideList)).toHaveBeenCalledTimes(2);
      expect(vi.mocked(loadGlideList)).toHaveBeenLastCalledWith(
        expect.objectContaining({ table: 'incident', limit: 25 }),
      );
    });

    it('fetches the current page when called from an earlier render', async () => {
      const { result, rerender } = glideList('incident', { offset: 0 });
      await waitFor(() => expect(result.loading).toBe(false));
      // e.g. a delete started on page 1 that settles after the user paged.
      const staleReload = result.reload;
      rerender({ options: { offset: 20 } });
      await waitFor(() => expect(result.loading).toBe(false));
      await act(async () => {
        await staleReload();
      });
      expect(vi.mocked(loadGlideList)).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 20 }));
    });
  });

  describe('cancellation', () => {
    it('ignores a resolved fetch after the component unmounts', async () => {
      let resolve!: (v: typeof mockResult) => void;
      vi.mocked(loadGlideList).mockReturnValue(
        new Promise((res) => {
          resolve = res;
        }),
      );

      const { result, unmount } = glideList('incident');
      unmount();
      resolve(mockResult);
      // records should remain null because update was cancelled
      expect(result.records).toBeNull();
    });

    it('ignores an error from a fetch that fired before unmount', async () => {
      let reject!: (e: unknown) => void;
      vi.mocked(loadGlideList).mockReturnValue(
        new Promise((_, rej) => {
          reject = rej;
        }),
      );

      const { result, unmount } = glideList('incident');
      unmount();
      reject(new Error('Late error'));
      // error should remain null because update was cancelled
      expect(result.error).toBeNull();
    });
  });
});
