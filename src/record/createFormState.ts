import { createComputed } from 'solid-js';
import { createStore } from 'solid-js/store';
import type { FormState, FormAPI, FormInputs } from './types';

const DEFAULT_WORKSPACE_VIEW = 'workspace';
const DEFAULT_READ_ONLY_VIEW = 'sys_popup';
const WORKSPACE_CONFIG_ID = '7b24ceae5304130084acddeeff7b12a3';

export interface FormConfig {
  sysId: string;
  table: string;
  view?: string;
  isReadOnly?: boolean;
  query?: string;
  parentRecordSysId?: string;
  parentTable?: string;
  skipRelatedListFetch?: boolean;
}

/**
 * Creates the form state store.
 *
 * Solid equivalent of React's useFormAPI, but:
 * - No useState/useCallback/useMemo — just a store
 * - No manual dependency tracking — store paths are reactive automatically
 * - No re-render cycle — setters update specific paths, consumers react granularly
 *
 * `config` is an accessor because the values come from props. `inputs` is
 * recomputed whenever a config value changes (a new `sysId` loads a new
 * record), and stays writable in between (an insert replaces `sysId` with the
 * new record's id).
 */
export function createFormState(config: () => FormConfig): FormAPI {
  const [state, setState] = createStore<FormState>({
    inputs: {} as FormInputs,
    formData: {},
    gForm: undefined,
    isLoading: true,
    isReloading: false,
    isDirty: false,
  });

  // Runs now, before anything reads the store, and again when config changes.
  createComputed(() => {
    const c = config();
    setState('inputs', {
      sysId: c.sysId,
      table: c.table,
      view: c.view ? c.view : c.isReadOnly ? DEFAULT_READ_ONLY_VIEW : DEFAULT_WORKSPACE_VIEW,
      query: c.query ?? '',
      parentRecordSysId: c.parentRecordSysId,
      parentTable: c.parentTable,
      skipRelatedListFetch: c.skipRelatedListFetch ?? false,
      workspaceConfigId: c.isReadOnly ? '' : WORKSPACE_CONFIG_ID,
      isReadOnly: c.isReadOnly ?? false,
    });
  });

  return {
    state,
    setState,
    setIsDirty: (v: boolean) => setState('isDirty', v),
    setEffectiveSysId: (id: string) => setState('inputs', 'sysId', id),
  };
}
