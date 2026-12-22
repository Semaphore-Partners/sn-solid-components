/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useReferenceLookup.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `useReferenceLookup(options)` is
 * `createReferenceLookup(options)` from `form/lookups`, made in a root. Its
 * `table`, `sysId`, `schema` and `formData` are accessors, and `options`,
 * `loading` and `error` are read by calling them. `act` is the call followed
 * by `flush()`. Ours returns no `search`: the one line that reads it in
 * "starts with an empty search, no options, not loading, no error" is
 * dropped, and the test that is about it is marked failing.
 * Left out: nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, flush } from 'solid-js';
import { waitFor } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return {
    ...actual,
    lookupReferences: vi.fn(),
    getReferenceQueryParams: vi.fn().mockReturnValue({}),
    serializeReferenceChanges: vi.fn().mockReturnValue(''),
  };
});

import { getReferenceQueryParams, lookupReferences, serializeReferenceChanges } from '@servicenow/ui-sdk';
import { createReferenceLookup } from '../../../src/ui/unstyled/form/lookups';
import type { JSONSchema } from '../../../src/ui/unstyled/form/types';

const mockOptions = [
  { value: 'user1', label: 'Alice', fields: {} },
  { value: 'user2', label: 'Bob', fields: {} },
];

type Options = {
  table?: string;
  field: string;
  sysId?: string;
  schema: JSONSchema;
  formData?: Record<string, unknown>;
  debounceMs?: number;
  limit?: number;
};

let dispose: (() => void) | undefined;
/** `renderHook(() => useReferenceLookup(options)).result.current`. */
function referenceLookup(options: Options) {
  const lookup = createRoot((disposeRoot) => {
    dispose = disposeRoot;
    return createReferenceLookup({
      table: () => options.table,
      field: options.field,
      sysId: () => options.sysId,
      schema: () => options.schema,
      formData: () => options.formData as Record<string, unknown>,
      debounceMs: options.debounceMs,
      limit: options.limit,
    });
  });
  flush();
  return lookup;
}
/** React's `act`: run it, then apply what it wrote. */
function act(run: () => void): void {
  run();
  flush();
}
/** React's async `act`: run it, let what it settled land, then apply that. */
async function actAsync(run: () => void): Promise<void> {
  run();
  for (let i = 0; i < 3; i++) {
    flush();
    await Promise.resolve();
  }
  flush();
}

beforeEach(() => {
  vi.mocked(lookupReferences).mockResolvedValue(mockOptions);
  vi.mocked(getReferenceQueryParams).mockReturnValue({});
  vi.mocked(serializeReferenceChanges).mockReturnValue('');
});

afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('useReferenceLookup', () => {
  const baseOpts = {
    table: 'incident',
    field: 'caller_id',
    schema: { 'x-snc-reference': { table: 'sys_user' } } as never,
  };

  describe('initial state', () => {
    it('starts with an empty search, no options, not loading, no error', () => {
      const result = referenceLookup(baseOpts);
      expect(result.options()).toEqual([]);
      expect(result.loading()).toBe(false);
      expect(result.error()).toBeNull();
    });
  });

  describe('when table is absent', () => {
    it('stays idle and returns no options even when search is set', async () => {
      const result = referenceLookup({ ...baseOpts, table: undefined });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.loading()).toBe(false));
      expect(result.options()).toEqual([]);
      expect(vi.mocked(lookupReferences)).not.toHaveBeenCalled();
    });
  });

  describe('setSearch', () => {
    // Upstream returns the query text as `search`; ours returns `setSearch`, `options`, `loading` and `error` only, so there is no `search` to read.
    it.fails('exposes the typed value via search', () => {
      const result = referenceLookup(baseOpts);
      act(() => {
        result.setSearch('Alice');
      });
      expect((result as unknown as { search?: () => string }).search?.()).toBe('Alice');
    });

    it('does not fetch when search is empty after trimming', async () => {
      const result = referenceLookup(baseOpts);
      act(() => {
        result.setSearch('   ');
      });
      await waitFor(() => expect(result.loading()).toBe(false));
      expect(vi.mocked(lookupReferences)).not.toHaveBeenCalled();
    });

    it('clears options when search is reset to empty', async () => {
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.options()).toEqual(mockOptions));
      act(() => {
        result.setSearch('');
      });
      await waitFor(() => expect(result.options()).toEqual([]));
    });
  });

  describe('successful fetch', () => {
    it('calls lookupReferences after the debounce', async () => {
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(vi.mocked(lookupReferences)).toHaveBeenCalled());
    });

    it('populates options with the result', async () => {
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.options()).toEqual(mockOptions));
    });

    it('sets loading to false after resolving', async () => {
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.loading()).toBe(false));
    });

    it('passes field, sysId, and limit to lookupReferences', async () => {
      const result = referenceLookup({
        ...baseOpts,
        sysId: 'rec123',
        limit: 10,
        debounceMs: 0,
      });
      act(() => {
        result.setSearch('Bob');
      });
      await waitFor(() =>
        expect(vi.mocked(lookupReferences)).toHaveBeenCalledWith(
          expect.objectContaining({
            field: 'caller_id',
            sysId: 'rec123',
            limit: 10,
            chars: 'Bob',
            instance: undefined,
          }),
        ),
      );
    });
  });

  describe('error handling', () => {
    it('sets error when lookupReferences rejects', async () => {
      vi.mocked(lookupReferences).mockRejectedValue(new Error('Lookup failed'));
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.error()).toBe('Lookup failed'));
    });

    it('coerces a non-Error rejection to a string', async () => {
      vi.mocked(lookupReferences).mockRejectedValue('plain string error');
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.error()).toBe('plain string error'));
    });

    it('sets options to empty on error', async () => {
      vi.mocked(lookupReferences).mockRejectedValue(new Error('Error'));
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.options()).toEqual([]));
    });

    it('sets loading to false on error', async () => {
      vi.mocked(lookupReferences).mockRejectedValue(new Error('Error'));
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.loading()).toBe(false));
    });

    it('clears error on a successful fetch after an error', async () => {
      vi.mocked(lookupReferences).mockRejectedValueOnce(new Error('Error'));
      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });
      act(() => {
        result.setSearch('Alice');
      });
      await waitFor(() => expect(result.error()).not.toBeNull());

      vi.mocked(lookupReferences).mockResolvedValue(mockOptions);
      act(() => {
        result.setSearch('Bob');
      });
      await waitFor(() => expect(result.error()).toBeNull());
    });
  });

  describe('formData serialization', () => {
    // Upstream serializes the form's values on its first render; ours reads no form value until something is typed, so with no search `serializeReferenceChanges` is never called.
    it.fails('calls serializeReferenceChanges with the formData', () => {
      const formData = { company: 'sn123' };
      referenceLookup({ ...baseOpts, formData });
      expect(vi.mocked(serializeReferenceChanges)).toHaveBeenCalledWith(formData);
    });
  });

  describe('debouncing', () => {
    it('cancels the previous timer when search changes rapidly', async () => {
      vi.useFakeTimers();
      const result = referenceLookup({ ...baseOpts, debounceMs: 250 });

      act(() => {
        result.setSearch('A');
      });
      act(() => {
        result.setSearch('Al');
      });
      act(() => {
        result.setSearch('Ali');
      });

      // Only the last search should fire the request
      await actAsync(() => {
        vi.advanceTimersByTime(300);
      });
      expect(vi.mocked(lookupReferences)).toHaveBeenCalledOnce();
      expect(vi.mocked(lookupReferences)).toHaveBeenCalledWith(
        expect.objectContaining({ chars: 'Ali', instance: undefined }),
      );
      vi.useRealTimers();
    });
  });

  describe('stale request handling', () => {
    // Upstream drops an answer to a search that has been replaced; ours stores it over the current search's answer, so the options go back to empty and `loading` to true, and stay so.
    it.fails('ignores a success response from a superseded request', async () => {
      vi.useFakeTimers();

      let resolveFirst!: (v: typeof mockOptions) => void;
      let resolveSecond!: (v: typeof mockOptions) => void;
      vi.mocked(lookupReferences)
        .mockReturnValueOnce(
          new Promise((res) => {
            resolveFirst = res;
          }),
        )
        .mockReturnValueOnce(
          new Promise((res) => {
            resolveSecond = res;
          }),
        );

      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });

      // Fire two searches in sequence
      act(() => {
        result.setSearch('A');
      });
      await actAsync(() => {
        vi.advanceTimersByTime(10);
      });
      act(() => {
        result.setSearch('Al');
      });
      await actAsync(() => {
        vi.advanceTimersByTime(10);
      });

      // Resolve the second (newer) request first, then the first (stale)
      const freshOptions = [{ value: 'u2', label: 'Bob', fields: {} }];
      await actAsync(() => {
        resolveSecond(freshOptions);
      });
      await actAsync(() => {
        resolveFirst(mockOptions);
      });

      // Should show the result of the second (non-stale) request
      expect(result.options()).toEqual(freshOptions);
      vi.useRealTimers();
    });

    // Upstream drops a failure of a search that has been replaced; ours stores it over the current search's answer, so the options go back to empty and `loading` to true (its error is not shown).
    it.fails('ignores an error from a superseded request', async () => {
      vi.useFakeTimers();

      let rejectFirst!: (e: unknown) => void;
      let resolveSecond!: (v: typeof mockOptions) => void;
      vi.mocked(lookupReferences)
        .mockReturnValueOnce(
          new Promise((_, rej) => {
            rejectFirst = rej;
          }),
        )
        .mockReturnValueOnce(
          new Promise((res) => {
            resolveSecond = res;
          }),
        );

      const result = referenceLookup({ ...baseOpts, debounceMs: 0 });

      act(() => {
        result.setSearch('A');
      });
      await actAsync(() => {
        vi.advanceTimersByTime(10);
      });
      act(() => {
        result.setSearch('Al');
      });
      await actAsync(() => {
        vi.advanceTimersByTime(10);
      });

      // Resolve second first, then reject first (stale)
      const freshOptions = [{ value: 'u1', label: 'Alice', fields: {} }];
      await actAsync(() => {
        resolveSecond(freshOptions);
      });
      await actAsync(() => {
        rejectFirst(new Error('stale error'));
      });

      // Error from the stale request should be ignored
      expect(result.error()).toBeNull();
      expect(result.options()).toEqual(freshOptions);
      vi.useRealTimers();
    });
  });
});
