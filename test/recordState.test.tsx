import { describe, it, expect } from 'vitest';
import { createRoot, createEffect, flush } from 'solid-js';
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
      const form = createFormState({ sysId: 'a', table: 'incident' });
      expect(form.state.inputs.view).toBe('workspace');
      expect(form.state.inputs.workspaceConfigId).not.toBe('');
      expect(form.state.isLoading).toBe(true);
      dispose();
    });
  });

  it('derives the read-only view when isReadOnly', () => {
    createRoot((dispose) => {
      const form = createFormState({ sysId: 'a', table: 'incident', isReadOnly: true });
      expect(form.state.inputs.view).toBe('sys_popup');
      expect(form.state.inputs.workspaceConfigId).toBe('');
      dispose();
    });
  });

  it('updates are fine-grained: an isDirty effect does not rerun on sysId changes', () => {
    // Solid 2 batches everything on microtasks; flush() forces each write to
    // apply so the effect run count is observable step by step. The effect is
    // split compute/apply — the compute tracks only isDirty, so sysId writes
    // must not rerun it.
    let form!: ReturnType<typeof createFormState>;
    let dispose!: () => void;
    let runs = 0;
    createRoot((d) => {
      dispose = d;
      form = createFormState({ sysId: 'a', table: 'incident' });
      createEffect(
        () => form.state.isDirty,
        () => { runs++; }
      );
    });
    flush();                                // initial effect run
    expect(runs).toBe(1);
    form.setEffectiveSysId('b');            // unrelated path
    flush();
    expect(form.state.inputs.sysId).toBe('b');
    form.setIsDirty(true);
    flush();
    expect(form.state.isDirty).toBe(true);
    expect(runs).toBe(2);                   // initial run + isDirty change only
    dispose();
  });
});
