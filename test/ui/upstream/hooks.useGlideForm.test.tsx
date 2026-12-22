/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useGlideForm.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `useGlideForm(table, sysId, options)` is
 * `createGlideForm(() => ({ table, sysId, ...options }))`, which returns the
 * read itself, an async memo, in place of `{ form, loading, error, reload }`.
 * The helper below reads it the way a page does and reports upstream's four
 * from what is on screen:
 * - `form` is what `form()` gave under `<Loading>`, `null` while the fallback
 *   or a failure shows in its place
 * - `loading` is the `<Loading>` fallback showing, or `isPending(() => form())`
 * - `error` is the message of what reached `<Errored>` (a thrown value that
 *   is not an `Error`, as text)
 * - `reload()` is `refresh(form)`
 * A `rerender` with new arguments is a write to the signal the request reads.
 * Where upstream expects `instance: undefined` among the loader's arguments,
 * ours leaves the key out when no provider sets one, so those check that the
 * arguments carry no instance.
 * Upstream's `it.each` over "loaded" and "failed" is written out as its two
 * tests, since they differ in why they fail.
 * Left out: nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, Errored, flush, isPending, Loading, refresh } from 'solid-js';
import { render, waitFor } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return {
    ...actual,
    loadGlideForm: vi.fn(),
  };
});

import { loadGlideForm, type LoadGlideFormOptions, type LoadGlideFormResult } from '@servicenow/ui-sdk';
import { createGlideForm, type GlideForm } from '../../../src/ui/createGlideForm';

const mockForm = {
  schema: {
    type: 'object' as const,
    properties: { name: { type: 'string' as const } },
  },
  ui: {},
  data: { name: 'Alice' },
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
  actions: null,
};

type Options = Omit<LoadGlideFormOptions, 'table' | 'sysId'>;
type Args = { table: string; sysId?: string; options?: Options };

/** `renderHook((args) => useGlideForm(args.table, args.sysId, args.options), { initialProps })`. */
function glideForm(table: string, sysId?: string, options?: Options) {
  const [args, setArgs] = createSignal<Args>({ table, sysId, options });
  let read!: GlideForm;
  function Reader() {
    read = createGlideForm(() => ({ table: args().table, sysId: args().sysId, ...args().options }));
    return (
      <output data-part="form" data-pending={String(isPending(() => read()))}>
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
  const result = {
    get form(): LoadGlideFormResult | null {
      const shown = part('form');
      return shown ? (JSON.parse(shown.textContent ?? 'null') as LoadGlideFormResult) : null;
    },
    get loading(): boolean {
      return part('loading') !== null || part('form')?.getAttribute('data-pending') === 'true';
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
const lastCall = () => vi.mocked(loadGlideForm).mock.calls.at(-1)![0];

beforeEach(() => {
  vi.mocked(loadGlideForm).mockResolvedValue(mockForm);
});

afterEach(() => {
  vi.mocked(loadGlideForm).mockReset();
});

describe('useGlideForm', () => {
  describe('initial state', () => {
    it('starts with form = null and error = null', () => {
      vi.mocked(loadGlideForm).mockReturnValue(new Promise(() => {}));
      const { result } = glideForm('incident', 'abc123');
      expect(result.form).toBeNull();
      expect(result.error).toBeNull();
    });
  });

  describe('loading', () => {
    it('is true from the first render until the load settles', async () => {
      const { result } = glideForm('incident', 'abc123');
      expect(result.loading).toBe(true);
      await waitFor(() => expect(result.loading).toBe(false));
      expect(result.form).toEqual(mockForm);
    });

    // Upstream's `loading` is true during every reload; ours re-asks quietly: `refresh(form)` leaves `isPending` false and shows no fallback, so nothing says a reload is under way.
    it.fails('is true during a refetch, and false once it fails', async () => {
      const { result } = glideForm('incident', 'abc123');
      await waitFor(() => expect(result.loading).toBe(false));
      let fail!: (e: Error) => void;
      vi.mocked(loadGlideForm).mockReturnValueOnce(
        new Promise((_, reject) => {
          fail = reject;
        }),
      );
      const done = result.reload();
      flush();
      expect(result.loading).toBe(true);
      await act(async () => {
        fail(new Error('boom'));
        await done;
      });
      expect(result.loading).toBe(false);
      expect(result.error).toBe('boom');
    });

    const firstRenderForNewSysId = async (loadOld: () => Promise<typeof mockForm>) => {
      vi.mocked(loadGlideForm).mockImplementationOnce(loadOld);
      const { result, rerender } = glideForm('incident', 'old');
      await waitFor(() => expect(result.loading).toBe(false));
      rerender({ sysId: 'new' });
      const first = { sysId: 'new', form: result.form, loading: result.loading, error: result.error };
      await waitFor(() => expect(result.form).toEqual(mockForm));
      expect(first).toEqual({
        sysId: 'new',
        form: null,
        loading: true,
        error: null,
      });
    };

    // Upstream's `form` is null again while a new sysId loads; ours keeps the old record's form on screen, with `isPending` true, until the new one is in.
    it.fails('reports loading with no form or error on the first render for a new sysId after the old one loaded', async () => {
      await firstRenderForNewSysId(() => Promise.resolve(mockForm));
    });

    // Upstream clears `error` and is loading as soon as the sysId changes; ours goes on showing the old record's failure under `<Errored>`, and nothing pending, until the new one is in.
    it.fails('reports loading with no form or error on the first render for a new sysId after the old one failed', async () => {
      await firstRenderForNewSysId(() => Promise.reject(new Error('boom')));
    });
  });

  describe('stale responses', () => {
    it('ignores a slow load for a sysId that has since changed', async () => {
      let resolveOld!: (f: typeof mockForm) => void;
      vi.mocked(loadGlideForm)
        .mockReturnValueOnce(
          new Promise((res) => {
            resolveOld = res;
          }),
        )
        .mockResolvedValueOnce({
          ...mockForm,
          meta: { ...mockForm.meta, sysId: 'new' },
        });
      const { result, rerender } = glideForm('incident', 'old');
      rerender({ sysId: 'new' });
      await waitFor(() => expect(result.form?.meta.sysId).toBe('new'));
      await act(async () => {
        resolveOld({ ...mockForm, meta: { ...mockForm.meta, sysId: 'old' } });
      });
      expect(result.form?.meta.sysId).toBe('new');
    });

    it('ignores a reload captured before the sysId changed', async () => {
      const formFor = (sysId: string) => ({
        ...mockForm,
        meta: { ...mockForm.meta, sysId },
      });
      vi.mocked(loadGlideForm).mockImplementation(async ({ sysId }) => formFor(sysId as string));
      const { result, rerender } = glideForm('incident', 'old');
      await waitFor(() => expect(result.form?.meta.sysId).toBe('old'));
      const reloadOfOld = result.reload;
      rerender({ sysId: 'new' });
      await waitFor(() => expect(result.form?.meta.sysId).toBe('new'));
      await act(async () => {
        await reloadOfOld();
      });
      expect(result.form?.meta.sysId).toBe('new');
    });
  });

  describe('successful load', () => {
    it('sets form once loadGlideForm resolves', async () => {
      const { result } = glideForm('incident', 'abc123');
      await waitFor(() => expect(result.form).not.toBeNull());
      expect(result.form).toEqual(mockForm);
      expect(result.error).toBeNull();
    });

    it('calls loadGlideForm with the correct table and sysId', async () => {
      glideForm('sys_user', 'user123');
      await waitFor(() =>
        expect(vi.mocked(loadGlideForm)).toHaveBeenCalledWith(
          expect.objectContaining({
            table: 'sys_user',
            sysId: 'user123',
          }),
        ),
      );
      expect(lastCall().instance).toBeUndefined();
    });

    it('passes an omitted sysId through, for the SDK to load the create form', async () => {
      glideForm('incident');
      await waitFor(() =>
        expect(vi.mocked(loadGlideForm)).toHaveBeenCalledWith(
          expect.objectContaining({ table: 'incident', sysId: undefined }),
        ),
      );
    });
  });

  describe('error handling', () => {
    it('sets error when loadGlideForm rejects', async () => {
      vi.mocked(loadGlideForm).mockRejectedValue(new Error('Server error'));
      const { result } = glideForm('incident', 'abc');
      await waitFor(() => expect(result.error).toBe('Server error'));
      expect(result.form).toBeNull();
    });

    it('coerces non-Error rejection to a string', async () => {
      vi.mocked(loadGlideForm).mockRejectedValue('raw string error');
      const { result } = glideForm('incident', 'abc');
      await waitFor(() => expect(result.error).toBe('raw string error'));
    });
  });

  describe('reload', () => {
    it('re-fetches and replaces the form', async () => {
      const { result } = glideForm('incident', 'abc123');
      await waitFor(() => expect(result.form).not.toBeNull());

      const updatedForm = { ...mockForm, data: { name: 'Bob' } };
      vi.mocked(loadGlideForm).mockResolvedValue(updatedForm);

      await act(async () => {
        await result.reload();
      });

      expect(result.form).toEqual(updatedForm);
      expect(result.error).toBeNull();
    });

    // Upstream's `reload()` never rejects; ours, `refresh(form)`, rejects with the failure. The failure does reach `<Errored>` as well.
    it.fails('sets error when reload fails', async () => {
      const { result } = glideForm('incident', 'abc123');
      await waitFor(() => expect(result.form).not.toBeNull());

      vi.mocked(loadGlideForm).mockRejectedValue(new Error('Reload failed'));

      await act(async () => {
        await result.reload();
      });

      expect(result.error).toBe('Reload failed');
    });

    // As above: `refresh(form)` rejects with what the loader threw, where upstream's `reload()` resolves and sets `error`.
    it.fails('coerces non-Error reload failures to strings', async () => {
      const { result } = glideForm('incident', 'abc123');
      await waitFor(() => expect(result.form).not.toBeNull());

      vi.mocked(loadGlideForm).mockRejectedValue('plain string');

      await act(async () => {
        await result.reload();
      });

      expect(result.error).toBe('plain string');
    });
  });

  describe('options stability', () => {
    // Upstream compares its options by value; ours loads again whenever the request reads a new object, the same values or not. (A request that reads each option from its own signal does not.)
    it.fails('does not re-fetch when options values are the same (reference changes)', async () => {
      const { rerender } = glideForm('incident', 'abc123', { view: 'default' });
      await waitFor(() => expect(vi.mocked(loadGlideForm)).toHaveBeenCalledOnce());
      // Re-render with a new object reference but same value
      rerender({ options: { view: 'default' } });
      await act(() => {});
      // Still only one call
      expect(vi.mocked(loadGlideForm)).toHaveBeenCalledOnce();
    });

    it('re-fetches when the table changes', async () => {
      const { rerender } = glideForm('incident', 'abc123');
      await waitFor(() => expect(vi.mocked(loadGlideForm)).toHaveBeenCalledOnce());
      rerender({ table: 'sys_user' });
      await waitFor(() => expect(vi.mocked(loadGlideForm)).toHaveBeenCalledTimes(2));
    });
  });

  describe('cancellation', () => {
    it('ignores a resolved fetch after the component unmounts', async () => {
      let resolve!: (v: typeof mockForm) => void;
      vi.mocked(loadGlideForm).mockReturnValue(
        new Promise((res) => {
          resolve = res;
        }),
      );

      const { result, unmount } = glideForm('incident', 'abc123');
      unmount();
      await act(async () => {
        resolve(mockForm);
      });
      // form should remain null because the update was cancelled
      expect(result.form).toBeNull();
    });

    it('ignores a rejected fetch after the component unmounts', async () => {
      let reject!: (e: Error) => void;
      vi.mocked(loadGlideForm).mockReturnValue(
        new Promise((_, rej) => {
          reject = rej;
        }),
      );

      const { result, unmount } = glideForm('incident', 'abc123');
      unmount();
      await act(async () => {
        reject(new Error('late error'));
      });
      // error should remain null because the update was cancelled
      expect(result.error).toBeNull();
    });
  });

  describe('reload with no sysId', () => {
    it('passes the omitted sysId through again', async () => {
      const { result } = glideForm('incident');
      await waitFor(() => expect(result.form).not.toBeNull());

      await act(async () => {
        await result.reload();
      });

      expect(vi.mocked(loadGlideForm)).toHaveBeenLastCalledWith(
        expect.objectContaining({ table: 'incident', sysId: undefined }),
      );
    });
  });
});
