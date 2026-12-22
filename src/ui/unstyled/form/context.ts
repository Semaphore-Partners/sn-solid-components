import { createContext, useContext } from 'solid-js';
import type { GlideWriteError, UISchema } from '@servicenow/ui-sdk';
import type { FormAction, FormActionContext, FormMode } from './actions';
import type { FormMessagesService } from './messages';
import type { JSONSchema } from './types';

/** The form a widget is in. Every member is live: call it where the value is used. */
export type FormContextValue = {
  schema: () => JSONSchema;
  ui: () => UISchema;
  /** The values. Reading one field (`data().state`) follows that field alone. */
  data: () => Record<string, unknown>;
  displayValues: () => Record<string, string>;
  /**
   * Sets a field. `displayValue` is the label that goes with the value, for
   * a control that knows it (a reference just chosen); without one the
   * field's old label is dropped, since it described the old value.
   */
  setValue: (name: string, value: unknown, displayValue?: string) => void;
  table: () => string | undefined;
  sysId: () => string | undefined;
  mode: () => FormMode;
  /** True while a save or an action runs. Every field is read-only meanwhile. */
  busy: () => boolean;
};

export const FormContext = createContext<FormContextValue | null>(null);

/** The surrounding `NowForm`, for a widget that needs more than its own field. */
export function useFormContext(): FormContextValue {
  const context = useContext(FormContext);
  if (!context) throw new Error('[ui] useFormContext must be used inside <NowForm>.');
  return context;
}

/** A form's actions and what they are doing. Members are getters: read them in JSX. */
export type FormActionsState = {
  readonly actions: FormAction[];
  runAction: (action: FormAction) => void;
  readonly actionCtx: FormActionContext;
  readonly submitting: boolean;
  /** The `name` of the action that is running, other than a save. */
  readonly busyAction: string | null;
  readonly busy: boolean;
  readonly submitError: GlideWriteError | null;
  /** The `<form>`'s id, so a button outside it can submit it with `form={formId}`. */
  readonly formId: string;
};

/** Whether the form has unsaved edits, and in which fields. Members are getters. */
export type FormDirtyState = {
  readonly isDirty: boolean;
  readonly dirtyFields: string[];
};

type Read<T> = () => T | null;
type Register<T> = (value: T | null) => void;

export const FormActionsContext = createContext<Read<FormActionsState> | null>(null);
export const FormActionsRegistry = createContext<Register<FormActionsState> | null>(null);
export const FormDirtyContext = createContext<Read<FormDirtyState> | null>(null);
export const FormDirtyRegistry = createContext<Register<FormDirtyState> | null>(null);
export const FormMessagesContext = createContext<Read<FormMessagesService> | null>(null);
export const FormMessagesRegistry = createContext<Register<FormMessagesService> | null>(null);

const NOTHING = () => null;

/**
 * The nearest form's actions: inside a `NowForm`, or anywhere under a
 * `NowFormProvider` that has a form in it. `null` until there is one.
 */
export function useFormActions(): Read<FormActionsState> {
  return useContext(FormActionsContext) ?? NOTHING;
}

/** The nearest form's unsaved state, found the way `useFormActions` finds its form. */
export function useFormDirty(): Read<FormDirtyState> {
  return useContext(FormDirtyContext) ?? NOTHING;
}

export function useFormMessagesService(): Read<FormMessagesService> {
  return useContext(FormMessagesContext) ?? NOTHING;
}
