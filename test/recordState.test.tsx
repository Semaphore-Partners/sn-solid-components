import { describe, it, expect } from 'vitest';
import { createRoot, createEffect, createSignal } from 'solid-js';
import { useRecord } from '../src/record/RecordContext';
import { createFormState } from '../src/record/createFormState';

describe('useRecord', () => {
  it('throws a descriptive error outside RecordProvider', () => {
    expect(() => createRoot(() => useRecord())).toThrow(/RecordProvider/);
  });
});

describe('createFormState', () => {
  it('derives the workspace view and config id by default', () => {
    createRoot((dispose) => {
      const form = createFormState(() => ({ sysId: 'a', table: 'incident' }));
      expect(form.state.inputs.view).toBe('workspace');
      expect(form.state.inputs.workspaceConfigId).not.toBe('');
      expect(form.state.isLoading).toBe(true);
      dispose();
    });
  });

  it('derives the read-only view when isReadOnly', () => {
    createRoot((dispose) => {
      const form = createFormState(() => ({ sysId: 'a', table: 'incident', isReadOnly: true }));
      expect(form.state.inputs.view).toBe('sys_popup');
      expect(form.state.inputs.workspaceConfigId).toBe('');
      dispose();
    });
  });

  it('updates are fine-grained: an isDirty effect does not rerun on sysId changes', () => {
    // NOTE: effect creation is isolated in its own createRoot/batch, separate from the
    // mutations below. Solid defers a createEffect's first run — and any subsequent
    // reruns — to the end of the enclosing batch/transaction. If the mutations below
    // were made inside the same createRoot call as the effect (as in a naive reading
    // of "create effect, then mutate, then assert, then dispose" all in one callback),
    // every write would coalesce into the *same* deferred flush as the initial run,
    // so `runs` would still read 0 (or 1) at assertion time — the effect wouldn't have
    // fired even once yet. Splitting effect-creation from the mutations into separate
    // top-level batches lets the initial run flush before we mutate, so the run count
    // is actually observable and provably tied to `isDirty` alone.
    let form!: ReturnType<typeof createFormState>;
    let dispose!: () => void;
    let runs = 0;
    createRoot((d) => {
      dispose = d;
      form = createFormState(() => ({ sysId: 'a', table: 'incident' }));
      createEffect(() => { void form.state.isDirty; runs++; });
    });
    form.setEffectiveSysId('b');           // unrelated path
    expect(form.state.inputs.sysId).toBe('b');
    form.setIsDirty(true);
    expect(form.state.isDirty).toBe(true);
    expect(runs).toBe(2);                   // initial run + isDirty change only
    dispose();
  });

  it('follows its config: a new sysId replaces the inputs, including one set after an insert', () => {
    const [sysId, setSysId] = createSignal('-1');
    createRoot((dispose) => {
      const form = createFormState(() => ({ sysId: sysId(), table: 'incident' }));
      expect(form.state.inputs.sysId).toBe('-1');
      form.setEffectiveSysId('new1');         // the record was inserted
      expect(form.state.inputs.sysId).toBe('new1');
      setSysId('other');                      // the caller moves to another record
      expect(form.state.inputs.sysId).toBe('other');
      expect(form.state.inputs.table).toBe('incident');
      dispose();
    });
  });
});
