/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useDirtyFields.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: there is no `useDirtyFields` hook, and no incremental
 * dirty set. `NowForm` derives the dirty fields in a memo,
 * `createMemo(() => changedFields(baseline(), data(), schema), { equals: sameList })`,
 * and the helper below wires `changedFields` and `sameList` (from
 * `form/merge`) the same way, in a root. `markChanged(changes)` is then a
 * write of those values to the data, and `rebase(values)` makes `values` both
 * the baseline and the data, as a load or a save does in the form.
 * Left out:
 * - "keeps markChanged and rebase identity-stable across updates": the
 *   referential stability of a hook's callbacks, which is React's concern.
 * - "does not hand out a new result when a change does not flip a field's
 *   state": the identity of a hook's result between renders. There is no
 *   result object here; the memo's `equals: sameList` is what stops a reader
 *   from running again.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createMemo, createRoot, createSignal, flush } from 'solid-js';
import './harness';
import { changedFields, sameList } from '../../../src/ui/unstyled/form/merge';

let dispose: (() => void) | undefined;
/** `renderHook(() => useDirtyFields(initialBaseline)).result.current`, read through getters. */
function dirtyFieldsOf(initialBaseline: Record<string, unknown> = {}) {
  return createRoot((disposeRoot) => {
    dispose = disposeRoot;
    const [baseline, setBaseline] = createSignal(initialBaseline);
    const [data, setData] = createSignal(initialBaseline);
    const dirtyFields = createMemo(() => changedFields(baseline(), data(), {}), { equals: sameList });
    return {
      get isDirty() {
        return dirtyFields().length > 0;
      },
      get dirtyFields() {
        return dirtyFields();
      },
      markChanged(changes: Record<string, unknown>) {
        setData((held) => ({ ...held, ...changes }));
        flush();
      },
      rebase(values: Record<string, unknown>) {
        setBaseline(values);
        setData(values);
        flush();
      },
    };
  });
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('useDirtyFields', () => {
  it('starts clean', () => {
    const result = dirtyFieldsOf({ name: 'Alice' });
    expect(result.isDirty).toBe(false);
    expect(result.dirtyFields).toEqual([]);
  });

  it('tracks a field that differs from the baseline', () => {
    const result = dirtyFieldsOf({ name: 'Alice', email: 'a@b.com' });
    result.markChanged({ name: 'Bob' });
    expect(result.isDirty).toBe(true);
    expect(result.dirtyFields).toEqual(['name']);
  });

  it('clears a field changed back to its baseline value', () => {
    const result = dirtyFieldsOf({ name: 'Alice' });
    result.markChanged({ name: 'Bob' });
    result.markChanged({ name: 'Alice' });
    expect(result.isDirty).toBe(false);
    expect(result.dirtyFields).toEqual([]);
  });

  it('folds a batch of changes in, tracking only those that differ', () => {
    const result = dirtyFieldsOf({ impact: '3', priority: '5' });
    result.markChanged({ impact: '1', priority: '5' });
    expect(result.dirtyFields).toEqual(['impact']);
  });

  it('compares by content, not reference', () => {
    const result = dirtyFieldsOf({ tags: ['a', 'b'] });
    result.markChanged({ tags: ['a', 'b'] });
    expect(result.isDirty).toBe(false);
    result.markChanged({ tags: ['a', 'c'] });
    expect(result.dirtyFields).toEqual(['tags']);
  });

  it('treats a value absent from the baseline as dirty', () => {
    const result = dirtyFieldsOf();
    result.markChanged({ name: 'Alice' });
    expect(result.dirtyFields).toEqual(['name']);
  });

  it('rebase adopts the new values as the baseline and forgets what was dirty', () => {
    const result = dirtyFieldsOf({ name: 'Alice' });
    result.markChanged({ name: 'Bob' });
    result.rebase({ name: 'Bob' });
    expect(result.isDirty).toBe(false);
    // Alice is now a change away from the baseline, not a return to it.
    result.markChanged({ name: 'Alice' });
    expect(result.dirtyFields).toEqual(['name']);
  });
});
