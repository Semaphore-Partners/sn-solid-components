import { createStore } from 'solid-js';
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
 */
export function createFormState(config: FormConfig): FormAPI {
  const effectiveView = config.view
    ? config.view
    : config.isReadOnly
      ? DEFAULT_READ_ONLY_VIEW
      : DEFAULT_WORKSPACE_VIEW;

  const [state, setState] = createStore<FormState>({
    inputs: {
      sysId: config.sysId,
      table: config.table,
      view: effectiveView,
      query: config.query ?? '',
      parentRecordSysId: config.parentRecordSysId,
      parentTable: config.parentTable,
      skipRelatedListFetch: config.skipRelatedListFetch ?? false,
      workspaceConfigId: config.isReadOnly ? '' : WORKSPACE_CONFIG_ID,
      isReadOnly: config.isReadOnly ?? false,
    },
    formData: {},
    gForm: undefined,
    isLoading: true,
    isReloading: false,
    isDirty: false,
  });

  return {
    state,
    setState,
    setIsDirty: (v: boolean) =>
      setState((s) => {
        s.isDirty = v;
      }),
    setEffectiveSysId: (id: string) =>
      setState((s) => {
        s.inputs.sysId = id;
      }),
  };
}
