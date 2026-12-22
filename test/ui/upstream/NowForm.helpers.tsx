/*
 * What the files ported from @servicenow/ui-react's NowForm.test.tsx share.
 * Most of it is upstream's own test setup (MIT, packages/react/src/components/NowForm.test.tsx
 * at 201bb4d), rewritten for Solid. See ./README.md.
 *
 * Upstream replaces `resolveWidget` with one plain text input, and its four
 * data hooks (`useGlideForm`, `useGlideSubmit`, `useGlideDelete`,
 * `useGlideActions`) with mocks a test fills in. Our form has no such hooks:
 * it calls the SDK itself. So the same four mocks are kept here under the
 * same names, and `wireHooks` answers the SDK calls our form makes from them.
 * A test then reads as upstream wrote it.
 */
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { vi } from 'vitest';
import type {
  FieldWriteError,
  FormActionsResult,
  LoadGlideFormResult,
  SaveRecordResult,
  ValidationFormMessage,
  WidgetContext,
} from '@servicenow/ui-sdk';
import { fireEvent as dispatch, render, within } from './harness';
import { useFormDirty } from '../../../src/ui/unstyled/NowForm';

/** What `act(async () => …)` gave upstream: the work done, and what it set off settled. */
export async function settle(rounds = 4): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
}

type Dispatch = typeof dispatch;
const flushed =
  <A extends unknown[], R>(fire: (...args: A) => R) =>
  (...args: A): R => {
    const result = fire(...args);
    flush();
    return result;
  };
/**
 * The testing library's `fireEvent`, with the two things React's does for a
 * test: what the event wrote is applied before the next line reads it
 * (`flush()`), and an edit is the `input` event (React's `onChange`).
 */
export const fireEvent = new Proxy(dispatch, {
  apply: (target, _self, args: Parameters<Dispatch>) => flushed(target)(...args),
  get: (target, key: keyof Dispatch) => (key === 'change' ? flushed(target.input) : flushed(target[key] as never)),
}) as Dispatch;

/** Renders a form on a table and waits for its record to load, as upstream's mocked hook has it at once. */
export async function renderLoaded(view: () => JSX.Element) {
  const result = render(view);
  await settle();
  return result;
}

export function DirtyProbe() {
  const dirty = useFormDirty();
  return (
    <div data-testid="dirty-probe">
      {String(dirty()?.isDirty)}:{(dirty()?.dirtyFields ?? []).join(',')}
    </div>
  );
}

/** What upstream's `useGlideSubmit` `submit` resolves with. */
export type SubmitResult = {
  sysId?: string;
  status: 'success' | 'partial';
  fieldErrors: Record<string, string[]>;
  fieldWriteErrors: FieldWriteError[];
  serverValues: Record<string, string>;
  serverMessages: ValidationFormMessage[];
};

export function submitResult(overrides: Partial<SubmitResult> = {}): SubmitResult {
  return {
    status: 'success',
    fieldErrors: {},
    fieldWriteErrors: [],
    serverValues: {},
    serverMessages: [],
    ...overrides,
  };
}

/** Submit the rendered form, narrowing the query result rather than casting it. */
export function submitForm(container: HTMLElement) {
  const form = container.querySelector('form');
  if (!form) throw new Error('expected a <form> to be rendered');
  fireEvent.submit(form);
}

/**
 * A button of the confirm dialog, by its text. Upstream finds it by role and
 * name; ours carries `aria-label="Dismiss"` on both buttons, so its name is
 * not its text. The tests of the dialog itself (NowForm.test.tsx, "actions
 * footer") keep upstream's query and record that difference; a test of what
 * the confirmed action then does uses this.
 */
export function dialogButton(dialog: HTMLElement, text: string): HTMLElement {
  return within(dialog).getByText(text, { selector: 'button' });
}

/** A query whose miss should read as a failed expectation, not a null deref. */
export function required(root: ParentNode, selector: string): Element {
  const el = root.querySelector(selector);
  if (!el) throw new Error(`expected ${selector} to be rendered`);
  return el;
}

export const simpleSchema = {
  type: 'object' as const,
  properties: {
    name: { type: 'string' as const, title: 'Name' },
    email: { type: 'string' as const, title: 'Email' },
  },
};

// The classic data-lookup case: impact drives a recompute of priority.
export const lookupSchema = {
  type: 'object' as const,
  properties: {
    impact: { type: 'string' as const, title: 'Impact' },
    priority: { type: 'string' as const, title: 'Priority' },
  },
};

export const priorityLookupFields = [{ field: 'impact', definitions: [{ name: 'Priority', sysId: 'dl_pri' }] }];

export function makeFormResult(overrides: Partial<LoadGlideFormResult> = {}): LoadGlideFormResult {
  return {
    schema: simpleSchema,
    ui: {},
    data: {},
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
    ...overrides,
  };
}

export function textWidget(ctx: WidgetContext) {
  return (
    <input
      data-testid={`field-${ctx.name}`}
      name={ctx.name}
      value={String(ctx.value ?? '')}
      onInput={(e) => ctx.setValue(e.currentTarget.value)}
    />
  );
}

/* ─── upstream's hooks, as mocks the SDK calls are answered from ─── */

type GlideFormState = {
  form: LoadGlideFormResult | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};
type GlideSubmitState = { submit: (payload: Record<string, unknown>) => Promise<SubmitResult>; status: string; error: unknown };
type GlideDeleteState = { remove: () => Promise<ValidationFormMessage[]>; status: string; error: unknown };
type GlideActionsState = {
  actions: FormActionsResult | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

export const useGlideForm = vi.fn<(table: string, sysId: string, options?: { view: string }) => GlideFormState>();
export const useGlideSubmit = vi.fn<(table?: string, sysId?: string, options?: unknown) => GlideSubmitState>();
export const useGlideDelete = vi.fn<(table?: string, sysId?: string) => GlideDeleteState>();
export const useGlideActions = vi.fn<(table?: string, sysId?: string, options?: unknown) => GlideActionsState>();

type Sdk = {
  loadGlideForm: unknown;
  saveRecord: unknown;
  deleteRecord: unknown;
  fetchFormActions: unknown;
};

/**
 * Upstream's `beforeEach`: the hook mocks at their defaults. Then the SDK's
 * load, save, delete and action-list calls (mocked by the test file) are
 * answered from them:
 *  - a load asks `useGlideForm(table, sysId, view)`: no form is a load that
 *    never ends, an error a load that fails; a second load of the same record
 *    is the hook's `reload()`;
 *  - a save asks `useGlideSubmit(table, sysId, options)` and calls its
 *    `submit(payload)`;
 *  - a delete calls `useGlideDelete(table, sysId).remove()`;
 *  - a separate fetch of the record's actions reads `useGlideActions(…).actions`,
 *    and a second fetch for the same record is that hook's `reload()`.
 */
export function wireHooks(sdk: Sdk): void {
  useGlideForm.mockReset().mockReturnValue({
    form: null,
    loading: false,
    error: null,
    reload: vi.fn().mockResolvedValue(undefined),
  });
  useGlideSubmit.mockReset().mockReturnValue({
    submit: vi.fn().mockResolvedValue(submitResult()),
    status: 'idle',
    error: null,
  });
  useGlideDelete.mockReset().mockReturnValue({
    remove: vi.fn().mockResolvedValue([]),
    status: 'idle',
    error: null,
  });
  useGlideActions.mockReset().mockReturnValue({
    actions: null,
    loading: false,
    error: null,
    reload: vi.fn().mockResolvedValue(undefined),
  });

  const loaded = new Set<string>();
  const fetched = new Set<string>();
  vi.mocked(sdk.loadGlideForm as (options: { table: string; sysId: string; view?: string }) => Promise<LoadGlideFormResult>)
    .mockReset()
    .mockImplementation(async ({ table, sysId, view }) => {
      const key = `${table}/${sysId}`;
      const again = loaded.has(key);
      const state = useGlideForm(table, sysId, view ? { view } : undefined);
      if (state.error) throw new Error(state.error);
      if (!state.form) return new Promise<LoadGlideFormResult>(() => {});
      loaded.add(key);
      if (!again) return state.form;
      await state.reload();
      // The hook's answer now, which a test may have changed since.
      // A copy, as each real load answers with a new object.
      return { ...(useGlideForm(table, sysId, view ? { view } : undefined).form ?? state.form) };
    });
  vi.mocked(
    sdk.saveRecord as (options: {
      table: string;
      sysId?: string;
      payload: Record<string, unknown>;
      ignoreFields?: string[];
      baseline?: Record<string, unknown>;
      inputDisplayValue?: boolean;
    }) => Promise<SaveRecordResult>,
  )
    .mockReset()
    .mockImplementation(async ({ table, sysId, payload, ignoreFields, baseline, inputDisplayValue }) => {
      const result = await useGlideSubmit(table, sysId, { ignoreFields, baseline, inputDisplayValue }).submit(payload);
      const fieldErrors = result.fieldWriteErrors.length
        ? result.fieldWriteErrors
        : Object.entries(result.fieldErrors).flatMap(([field, messages]) => messages.map((message) => ({ field, message })));
      return {
        status: result.status,
        fieldErrors,
        serverValues: result.serverValues,
        serverMessages: result.serverMessages,
        ...(result.sysId ? { sysId: result.sysId } : {}),
      } as SaveRecordResult;
    });
  vi.mocked(sdk.deleteRecord as (options: { table: string; sysId: string }) => Promise<{ messages: ValidationFormMessage[] }>)
    .mockReset()
    .mockImplementation(async ({ table, sysId }) => ({ messages: await useGlideDelete(table, sysId).remove() }));
  vi.mocked(
    sdk.fetchFormActions as (options: {
      table: string;
      sysId: string;
      view?: string;
      encodedRecord?: string;
    }) => Promise<FormActionsResult | null>,
  )
    .mockReset()
    .mockImplementation(async ({ table, sysId, view, encodedRecord }) => {
      const key = `${table}/${sysId}`;
      const again = fetched.has(key);
      fetched.add(key);
      const state = useGlideActions(table, sysId, { view, encodedRecord, enabled: true });
      if (again) await state.reload();
      return state.actions;
    });
}
