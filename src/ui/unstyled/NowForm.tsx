import {
  action,
  children,
  createEffect,
  createMemo,
  createOptimistic,
  createSignal,
  createStore,
  createUniqueId,
  Errored,
  For,
  Loading,
  onSettled,
  refresh,
  Show,
  untrack,
  useContext,
} from 'solid-js';
import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  createValidationEngine,
  customFieldRule,
  dataToWriteValues,
  displayStringOf,
  executeFormAction,
  fetchFormActions,
  hasOptions,
  hintOf,
  isDisplayMode,
  isJournalInternalType,
  isNewRecord,
  NEW_RECORD_SYS_ID,
  omitUnsavedFields,
  optionsOf,
  serializeFormFields,
  toFieldContext,
  loadGlideForm,
  toFormMessages,
  toGlideWriteError,
  walkSchema,
  widgetKindOf,
} from '@servicenow/ui-sdk';
import type {
  LoadGlideFormResult,
  FieldSpec,
  FormActionRecord,
  FormActionsResult,
  GlideWriteError,
  UISchema,
  UISection,
  ValidationFormMessage,
  ValidationResult,
  WidgetContext,
} from '@servicenow/ui-sdk';
import type { GlideForm } from '../createGlideForm';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from './AlertDialog';
import { Button } from './Button';
import type { ButtonVariant } from './Button';
import { FieldA11yContext, FieldWrapper } from './FieldWrapper';
import { buildDefaultActions } from './form/actions';
import type { FormAction, FormActionContext, FormActionMessage, FormMode } from './form/actions';
import {
  FormActionsContext,
  FormActionsRegistry,
  FormContext,
  FormDirtyContext,
  FormDirtyRegistry,
  FormMessagesContext,
  FormMessagesRegistry,
} from './form/context';
import type { FormActionsState, FormContextValue, FormDirtyState } from './form/context';
import { createDataLookup, createDependentChoices, plain } from './form/lookups';
import type { PendingChoices } from './form/lookups';
import {
  applyFormDefaults,
  changedFields,
  hasRenderableField,
  labelForField,
  mergeUi,
  pendingChoicesMessage,
  propertyOf,
  sameList,
} from './form/merge';
import { createFormMessages } from './form/messages';
import type { BucketOptions, FormMessageOptions, MessageInput } from './form/messages';
import { FormMessages, FormSkeleton, NowFormActions } from './form/parts';
import type { JSONSchema, Widget } from './form/types';
import { resolveWidget } from './form/widgets';
import { fieldValuesEqual } from './form/equality';
import { Icon } from './icons';
import * as paths from './iconPaths';
import { isNowFieldMarker } from './NowField';
import type { NowFieldProps } from './NowField';
import { NotificationMessage } from './NotificationMessage';
import { createGlideDelete } from '../createGlideDelete';
import { createGlideSubmit } from '../createGlideSubmit';
import { useInstanceOptions } from './NowInstanceProvider';
import { ReadOnlyValue } from './ReadOnlyValue';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './Tabs';

export { useFormActions, useFormContext, useFormDirty } from './form/context';
export type { FormActionsState, FormContextValue, FormDirtyState } from './form/context';
export { FormMessages, NowFormActions, NowFormProvider } from './form/parts';
export type { FormActionOverride, FormMessagesProps, NowFormActionsProps, OfferedPlacement } from './form/parts';
export type {
  FormAction,
  FormActionConfirm,
  FormActionContext,
  FormActionMessage,
  FormMode,
} from './form/actions';
export type {
  BucketOptions,
  FormMessageEvent,
  FormMessageOptions,
  MessageBucket,
  MessageLevel,
  MessageOperation,
  MessagePlacement,
  PublishedMessage,
} from './form/messages';
export type { JSONSchema, Widget } from './form/types';
export { resolveWidget } from './form/widgets';

/** A platform UI action's style, as a button variant. */
export function formActionStyleToVariant(style: FormActionRecord['formStyle']): ButtonVariant {
  if (style === 'primary') return 'primary';
  if (style === 'destructive') return 'negative';
  return 'secondary';
}

/** Thrown by a submit event's `validateField(name)` for a name the form doesn't have. */
export class UnknownFieldError extends Error {}

/** Passed to `actions.submit.onSubmit`, once the form's own validation has passed. */
export type NowFormSubmitEvent = {
  /** The values when Save was pressed: a plain copy. */
  data: Record<string, unknown>;
  /** Stop here: no save, no `onSuccess` or `onError`, and the form keeps its edits. */
  preventDefault: () => void;
  /** Check one field; resolves with its messages. */
  validateField: (name: string) => Promise<string[]>;
  validateForm: () => Promise<ValidationResult>;
  /** Show errors under fields. Fields not named keep theirs. */
  setFieldErrors: (errors: Record<string, string[]>) => void;
  /** Add form-level messages. */
  setFormMessages: (messages: ValidationFormMessage[]) => void;
};

export type NowFormSubmitAction = {
  /** Default "Save", or "Create" for a new record. */
  label?: string;
  variant?: ButtonVariant;
  /** Take Save out of every bar. A button with `form={formId}` still submits. */
  hideAction?: boolean;
  /**
   * Runs before the save. In table mode the record is saved once this
   * resolves, unless it called `preventDefault()`. In schema mode this is the
   * save.
   */
  onSubmit?: (event: NowFormSubmitEvent) => void | Promise<void>;
};

export type DeleteEvent = {
  data: Record<string, unknown>;
  /** Skip the form's own delete. */
  preventDefault: () => void;
};

export type NowFormDeleteAction = {
  label?: string;
  variant?: ButtonVariant;
  /** `true` always hides Delete; `false` shows it for a new record too. */
  hideAction?: boolean;
  /** Runs after the user confirms, before the form's own delete. */
  onDelete?: (event: DeleteEvent) => void | Promise<void>;
};

export type NowFormCancelAction = {
  label?: string;
  variant?: ButtonVariant;
  hideAction?: boolean;
  /** Cancel shows only when this is set. The form does not reset itself. */
  onCancel?: () => void;
};

export type FormOperation = 'submit' | 'delete';
export type FormResultEvent = {
  operation: FormOperation;
  /** Don't show the form's own follow-up messages. */
  preventDefault: () => void;
};
export type FormErrorEvent = {
  operation: FormOperation;
  error: GlideWriteError;
  /** Don't show the form's own failure message. */
  preventDefault: () => void;
};

/** The form's actions: the three built in, any of your own, and what follows them. */
export type NowFormActionsConfig = {
  submit?: NowFormSubmitAction;
  delete?: NowFormDeleteAction;
  cancel?: NowFormCancelAction;
  /** Your own actions, after the platform's and before Cancel and Save. */
  custom?: FormAction[];
  onSuccess?: (event: FormResultEvent) => void;
  onError?: (event: FormErrorEvent) => void;
  /** Leave out the bar at the form's foot; a `NowFormActions` elsewhere still works. */
  hideActions?: boolean;
};

export type NowFormCommonProps = {
  /** Show only the fields that have a `NowField` child, in that order. */
  selective?: boolean;
  class?: JSX.HTMLAttributes<HTMLFormElement>['class'];
  actions?: NowFormActionsConfig;
  /**
   * `"create"` and `"edit"` are editable (`"create"` hides Delete);
   * `"readonly"` shows read-only controls without Save or Delete;
   * `"display"` shows labels and values and no actions.
   * Default `"edit"`; in table mode, `"create"` when there is no `sysId`.
   */
  mode?: FormMode;
  /** Where the form's messages render, and how each kind is treated. */
  messageOptions?: FormMessageOptions;
  /**
   * Keep the markup characters in message text. It is still shown as text,
   * never as HTML. Sanitize it yourself if you pass it to anything that
   * renders HTML.
   */
  allowDangerousMarkup?: boolean;
  /**
   * Your own widgets, keyed by a widget name, a `format` or a `type`. A field
   * that names a widget looks up that name only; any other looks up its
   * format, then its type.
   */
  widgetMap?: Record<string, Widget>;
  /** `NowField`s. Nothing else given as a child is rendered. */
  children?: JSX.Element;
};

/** The form loads `table`/`sysId` itself, and saves to it. */
export type NowFormTableProps = NowFormCommonProps & {
  table: string;
  /**
   * The record. Leave it out (or give `""` or `"-1"`) for a new record.
   * Changing it, or `table`, replaces the form: unsaved edits are dropped.
   */
  sysId?: string;
  /** Called with the new record's sys_id after an insert. Set `sysId` from it. */
  onCreated?: (sysId: string) => void;
  /** The form view, such as `"mobile"`. */
  view?: string;
  /** Don't show the record's platform UI actions. */
  hidePlatformActions?: boolean;
  schema?: never;
  ui?: never;
  data?: never;
  defaultData?: never;
  onChange?: never;
  displayValues?: never;
};

/** You supply the schema and the values, and save in `actions.submit.onSubmit`. */
export type NowFormSchemaProps = NowFormCommonProps & {
  table?: never;
  sysId?: never;
  schema: JSONSchema;
  /** Per-field options and, optionally, a section layout. */
  ui?: UISchema;
  /** The values, when you hold them. Pass `onChange` too, or edits are ignored. */
  data?: Record<string, unknown>;
  /** The starting values, when the form holds them. */
  defaultData?: Record<string, unknown>;
  onChange?: (data: Record<string, unknown>, change: { field: string; value: unknown }) => void;
  /** Labels for reference values, by field name. */
  displayValues?: Record<string, string>;
};

export type NowFormProps = NowFormTableProps | NowFormSchemaProps;

/* ─── what the two modes hand the shared form ─── */

type SaveOutcome = {
  fieldErrors: Record<string, string[]>;
  /** Fields the server stored with a different value than was sent. */
  replacedFields: string[];
  serverMessages: ValidationFormMessage[];
};

type CarriedMessages = { session: MessageInput[]; action: MessageInput[] };
/** One per `NowForm`: outlives the form of each record it shows. */
type Carry = { held?: CarriedMessages & { sysId: string } };

type FormModel = {
  schema: Accessor<JSONSchema>;
  ui: Accessor<UISchema>;
  data: Accessor<Record<string, unknown>>;
  displayValues: Accessor<Record<string, string>>;
  /** False when the edit could not be applied. */
  setValue: (name: string, value: unknown, displayValue?: string) => boolean;
  /** A field's value now, including a write this flush has not shown yet. */
  peek?: (name: string) => unknown;
  /** Messages a form left for the one that replaces it (a record just created). */
  takeCarried?: () => CarriedMessages | undefined;
  /** Runs last in a save that worked, with the messages it showed. */
  afterReport?: (said: CarriedMessages) => void;
  dirtyFields: Accessor<string[]>;
  mode: Accessor<FormMode>;
  table?: string;
  sysId?: string;
  /** Writes the record. Runs outside the save's transaction. */
  save?: (data: Record<string, unknown>, changed: string[]) => Promise<SaveOutcome | undefined>;
  /** Runs inside the save's transaction once it succeeded: the reload, or the new baseline. */
  afterSave: (data: Record<string, unknown>) => void;
  remove?: () => Promise<ValidationFormMessage[]>;
  reload?: () => Promise<void>;
  extraActions?: Accessor<FormAction[]>;
  serverMessages?: Accessor<ValidationFormMessage[]>;
  pendingChoices?: Accessor<PendingChoices[]>;
  /** Filled in by the form, for a value the model changes itself. */
  hooks: { resetFieldError: (field: string) => void; addSessionMessages: (said?: ValidationFormMessage[]) => void };
};

const NO_PENDING: PendingChoices[] = [];
const NO_ACTIONS: FormAction[] = [];
const NO_MESSAGES: ValidationFormMessage[] = [];
const SAVE_DELETE_VERB = /^sysverb_(ws_)?(update|insert|save|delete)/;

const keepMarkup = (explicit: boolean | undefined, allowMarkup: boolean | undefined) =>
  explicit ?? (allowMarkup ? false : undefined);

/** A value as text. A choice with no display value given shows its label, not its key. */
function displayText(ctx: WidgetContext): string {
  if (!ctx.displayValue && ctx.value != null && ctx.schema.type !== 'boolean' && hasOptions(ctx.schema)) {
    const chosen = optionsOf(ctx.schema).find((option) => option.value === String(ctx.value));
    if (chosen) return chosen.label;
  }
  return displayStringOf(ctx);
}

const displayWidget: Widget = (ctx) => (
  <FieldWrapper ctx={ctx}>
    <ReadOnlyValue value={displayText(ctx)} name={ctx.name} />
  </FieldWrapper>
);

/**
 * A record's form. Give it a `table` (and a `sysId`) and it loads the form,
 * lays it out as the instance does, validates, saves and reloads. Or give it
 * a JSON `schema` and values, and save them yourself.
 *
 * `NowField` children adjust single fields. `useFormActions`, `useFormDirty`
 * and `FormMessages` reach the form from inside it, or from anywhere under a
 * `NowFormProvider` around it.
 */
export function NowForm(props: NowFormProps): JSX.Element {
  // A new record is one target however its sys_id is spelled.
  const target = createMemo(
    () =>
      typeof props.table === 'string'
        ? { table: props.table, sysId: isNewRecord(props.sysId) ? NEW_RECORD_SYS_ID : (props.sysId as string) }
        : null,
    { equals: (a, b) => a?.table === b?.table && a?.sysId === b?.sysId },
  );
  const carry: Carry = {};
  return (
    <Show when={target()} keyed fallback={<SchemaForm {...(props as NowFormSchemaProps)} />}>
      {(record) => <TableForm {...(props as NowFormTableProps)} record={record} carry={carry} />}
    </Show>
  );
}

/* ─── schema mode ─── */

function SchemaForm(props: NowFormSchemaProps): JSX.Element {
  const [internal, setInternal] = createSignal<Record<string, unknown> | undefined>(undefined);
  const controlled = () => props.data !== undefined;
  const data = createMemo(() => props.data ?? internal() ?? props.defaultData ?? {});
  // What the form opened with, until a save makes its values the baseline.
  const opened = createMemo<Record<string, unknown>>((first) => first ?? { ...data() });
  const [saved, setSaved] = createSignal<Record<string, unknown> | undefined>(undefined);
  const dirtyFields = createMemo(() => changedFields(saved() ?? opened(), data(), props.schema), {
    equals: sameList,
  });
  // `data()` shows a write at the next flush. Until then this is the value
  // as it will be, so two fields set in one tick both land.
  let ahead: Record<string, unknown> | undefined;
  // Labels given with a value (a reference just chosen), each for the value it came with.
  const [labels, setLabels] = createSignal<Record<string, { value: unknown; label: string }>>({});
  const displayValues = createMemo(() => {
    const given = props.displayValues ?? {};
    const own = Object.entries(labels()).filter(([name, entry]) => Object.is(data()[name], entry.value));
    return own.length ? { ...given, ...Object.fromEntries(own.map(([name, entry]) => [name, entry.label])) } : given;
  });
  return createForm(props, {
    schema: () => props.schema,
    ui: () => props.ui ?? {},
    data,
    displayValues,
    peek: (name) => (ahead ?? data())[name],
    setValue: (name, value, displayValue) => {
      if (controlled() && !props.onChange) return false;
      const next = { ...(ahead ?? data()), [name]: value };
      if (!controlled()) {
        if (!ahead) queueMicrotask(() => (ahead = undefined));
        ahead = next;
        setInternal(next);
      }
      if (displayValue !== undefined) setLabels((held) => ({ ...held, [name]: { value, label: displayValue } }));
      props.onChange?.(next, { field: name, value });
      return true;
    },
    dirtyFields,
    mode: () => props.mode ?? 'edit',
    afterSave: (savedData) => setSaved(savedData),
    hooks: { resetFieldError: () => {}, addSessionMessages: () => {} },
  });
}

/* ─── table mode ─── */

type TableTarget = { table: string; sysId: string };
type TableFormProps = NowFormTableProps & { record: TableTarget; carry: Carry };

function TableForm(props: TableFormProps): JSX.Element {
  const provided = useInstanceOptions();
  // A first load that fails has nothing to show but the failure. A later one
  // (the read back after a save, a reload) keeps the record already shown,
  // with its edits, and says the read failed: the form is still worth more
  // than an error in its place.
  let shown: LoadGlideFormResult | undefined;
  const [unread, setUnread] = createSignal<GlideWriteError | null>(null);
  const form: GlideForm = createMemo<LoadGlideFormResult>(() => {
    const instance = provided();
    const request = {
      table: props.record.table,
      sysId: props.record.sysId,
      ...(props.view ? { view: props.view } : {}),
      ...(instance ? { instance } : {}),
    };
    return loadGlideForm(request).then(
      (loaded) => {
        shown = loaded;
        setUnread(null);
        return loaded;
      },
      (error) => {
        if (!shown) throw error;
        setUnread(toGlideWriteError(error));
        return shown;
      },
    );
  });
  return (
    <Errored
      fallback={(error) => (
        <NotificationMessage level="negative">
          Error loading {props.record.table}: {toGlideWriteError(error()).message}
        </NotificationMessage>
      )}
    >
      <Loading fallback={<FormSkeleton class={props.class} />}>
        <LoadedForm {...props} form={form} unread={unread()} />
      </Loading>
    </Errored>
  );
}

/** Copies `source` over a store's draft, dropping what the source no longer has. */
function reseed<T>(draft: Record<string, T>, source: Record<string, T>): void {
  for (const key of Object.keys(draft)) if (!(key in source)) delete draft[key];
  Object.assign(draft, source);
}

function LoadedForm(props: TableFormProps & { form: GlideForm; unread: GlideWriteError | null }): JSX.Element {
  const instance = useInstanceOptions();
  const form = () => props.form();
  const table = () => props.record.table;
  const sysId = () => props.record.sysId;
  const isCreate = () => sysId() === NEW_RECORD_SYS_ID;

  // The record as loaded, open to edits, and seeded again by each reload.
  const [data, setData] = createStore<Record<string, unknown>>((draft) => reseed(draft, form().data), {});
  const [displayValues, setDisplayValues] = createStore<Record<string, string>>(
    (draft) => reseed(draft, form().displayValues),
    {},
  );
  // An insert is not followed by a reload, so what was inserted becomes the baseline.
  const [inserted, setInserted] = createSignal<Record<string, unknown> | undefined>(undefined);
  const dirtyFields = createMemo(() => changedFields(inserted() ?? form().data, data, form().schema), {
    equals: sameList,
  });

  const hooks = {
    resetFieldError: (_field: string) => {},
    addSessionMessages: (_said?: ValidationFormMessage[]) => {},
  };
  const recompute = createDataLookup({
    table,
    sysId,
    fields: () => form().dataLookupFields,
    encodedRecord: () => form().meta.encodedRecord,
  });
  // Fields the instance derives (priority from impact and urgency).
  // Answers can arrive out of order, or after a save reloaded the record.
  // An answer writes a field only if nothing later has: not a later lookup
  // (whichever edit asked for it), not the user. One about a record since
  // reloaded writes nothing.
  let writes = 0;
  const writtenAt = new Map<string, number>();
  const runDataLookups = (field: string, next: Record<string, unknown>) => {
    const run = ++writes;
    const loaded = untrack(form);
    void recompute(field, next, plain(displayValues)).then((updates) => {
      if (!updates || untrack(form) !== loaded) return;
      const fresh = Object.keys(updates.values).filter((name) => (writtenAt.get(name) ?? 0) <= run);
      if (fresh.length === 0) return;
      for (const name of fresh) writtenAt.set(name, run);
      setData((draft) => {
        for (const name of fresh) draft[name] = updates.values[name];
      });
      setDisplayValues((draft) => {
        for (const name of fresh) if (name in updates.displayValues) draft[name] = updates.displayValues[name];
      });
    });
  };
  const change = (field: string, value: unknown, displayValue?: string) => {
    // Built by hand: the store does not show this write until the next flush.
    const next = { ...plain(data), [field]: value };
    setData((draft) => {
      draft[field] = value;
    });
    writtenAt.set(field, ++writes);
    // The label held was the old value's. Back at the loaded value (a
    // password typed in and cleared), the loaded label, its mask, is right again.
    const loaded = untrack(form);
    const restored = fieldValuesEqual(value, loaded.data[field], undefined) ? loaded.displayValues?.[field] : undefined;
    setDisplayValues((draft) => {
      const label = displayValue ?? restored;
      if (label !== undefined) draft[field] = label;
      else delete draft[field];
    });
    runDataLookups(field, next);
  };
  let created: string | undefined;

  const live = createDependentChoices({
    table,
    sysId,
    form,
    data: () => data,
    onClear: (field) => {
      change(field, '');
      hooks.resetFieldError(field);
    },
  });

  // A journal field reads back empty and a password2 as ciphertext, so a
  // write to one always looks discarded. They are left out of that check.
  const writeOnlyFields = createMemo(() =>
    Object.entries(form().schema.properties ?? {})
      .filter(([, property]) => {
        const type = (property as Record<string, unknown>)['x-snc-internal-type'] as string | undefined;
        return isJournalInternalType(type) || type === 'password2';
      })
      .map(([name]) => name),
  );

  const record = createGlideSubmit(() => ({
    table: table(),
    sysId: sysId(),
    ignoreFields: writeOnlyFields(),
    // Without it, values the server derives would read as input it discarded.
    baseline: form().data,
    // The loader's date-times are in the user's zone, not UTC.
    inputDisplayValue: true,
    instance: instance(),
  }));
  const deletion = createGlideDelete(() => ({ table: table(), sysId: sysId(), instance: instance() }));
  const save = async (next: Record<string, unknown>, changed: string[]): Promise<SaveOutcome | undefined> => {
    const loaded = form();
    // An update sends what changed, and "" for what was emptied.
    const payload = isCreate()
      ? next
      : Object.fromEntries(changed.map((name) => [name, next[name] === undefined ? '' : next[name]]));
    const result = await record.submit(dataToWriteValues(payload, loaded.schema));
    // Told once the save has reported: `onCreated` usually moves the form to
    // the new record, which ends this one.
    if (isCreate() && result.sysId) created = result.sysId;
    if (result.status === 'success' && result.serverMessages.length === 0) return undefined;
    return {
      fieldErrors: result.fieldErrors,
      replacedFields: result.fieldWriteErrors.map((error) => error.field),
      serverMessages: result.serverMessages,
    };
  };

  // Older instances don't send the actions with the form.
  const [fetchedActions, setFetchedActions] = createSignal<FormActionsResult | null>(null);
  const needsFetch = () => !props.hidePlatformActions && form().actions == null;
  createEffect(
    () =>
      needsFetch()
        ? { form: form(), view: props.view, instance: instance(), encodedRecord: form().meta.encodedRecord }
        : null,
    (request) => {
      if (!request) return;
      let current = true;
      fetchFormActions({
        table: table(),
        sysId: sysId(),
        view: request.view,
        encodedRecord: request.encodedRecord,
        instance: request.instance,
      }).then(
        (result) => current && setFetchedActions(result),
        () => {},
      );
      return () => {
        current = false;
      };
    },
  );
  const reload = () => refresh(props.form).then(() => {});

  // The record's UI actions (Resolve and the like). Save and Delete are the form's own.
  const platformActions = createMemo<FormAction[]>(() => {
    if (props.hidePlatformActions) return NO_ACTIONS;
    const buttons = (form().actions ?? fetchedActions())?.buttons;
    if (!buttons?.length) return NO_ACTIONS;
    return buttons
      .filter((button) => !SAVE_DELETE_VERB.test(button.actionName))
      .sort((a, b) => a.order - b.order)
      .map((button) => ({
        name: `platform:${button.id || button.actionName}`,
        label: button.name,
        title: button.hint,
        variant: formActionStyleToVariant(button.formStyle),
        onClick: async (ctx) => {
          const result = await executeFormAction({
            actionId: button.id,
            table: table(),
            sysId: sysId(),
            fields: serializeFormFields(omitUnsavedFields(plain(ctx.data), form().schema), plain(displayValues)),
            encodedRecord: form().meta.encodedRecord,
            instance: instance(),
          });
          // What the action's script said, whether or not it went on to write.
          hooks.addSessionMessages(result.messages);
          const insertedId = result.operation === 'insert' ? result.record?.sys_id : undefined;
          if (isCreate() && insertedId) {
            props.onCreated?.(insertedId);
            return;
          }
          await reload();
        },
      }));
  });

  const serverMessages = createMemo(() => {
    const sent = toFormMessages(form(), {
      stripMarkup: keepMarkup(props.messageOptions?.load?.stripMarkup, props.allowDangerousMarkup),
    });
    const unread = props.unread;
    if (!unread) return sent;
    return [
      ...sent,
      { level: 'caution' as const, message: `This record could not be read again, so it may not be current: ${unread.message}` },
    ];
  });

  return (
    <Show
      when={isCreate() || (form().meta.isValid && form().meta.canRead)}
      fallback={<NotificationMessage level="negative">Record not found</NotificationMessage>}
    >
      {createForm(props, {
        schema: () => live.form().schema,
        ui: () => live.form().ui,
        data: () => data,
        displayValues: () => displayValues,
        setValue: (name, value, displayValue) => {
          change(name, value, displayValue);
          return true;
        },
        takeCarried: () => {
          // For the next form shown, and only if it is the record created.
          const held = props.carry.held;
          props.carry.held = undefined;
          return held?.sysId === sysId() ? held : undefined;
        },
        afterReport: (said) => {
          if (!created) return;
          const id = created;
          created = undefined;
          props.carry.held = { sysId: id, ...said };
          props.onCreated?.(id);
        },
        dirtyFields,
        mode: () => props.mode ?? (isCreate() ? 'create' : 'edit'),
        table: props.record.table,
        sysId: props.record.sysId,
        save,
        afterSave: (saved) => {
          if (isCreate()) setInserted(saved);
          // The server is the authority now: read back what it stored.
          else refresh(props.form);
        },
        remove: deletion.remove,
        reload,
        extraActions: platformActions,
        serverMessages,
        pendingChoices: live.pending,
        hooks,
      })}
    </Show>
  );
}

/* ─── the form both modes share ─── */

type ResolvedConfirm = {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  confirmVariant: ButtonVariant;
};

function resolveConfirm(formAction: FormAction): ResolvedConfirm {
  const confirm = typeof formAction.confirm === 'string' ? { description: formAction.confirm } : (formAction.confirm ?? {});
  return {
    title: confirm.title ?? formAction.label ?? 'Confirm',
    description: confirm.description,
    confirmLabel: confirm.confirmLabel ?? formAction.label ?? 'Confirm',
    cancelLabel: confirm.cancelLabel ?? 'Cancel',
    confirmVariant: confirm.confirmVariant ?? 'primary',
  };
}

/** Runs a caller's callback without letting what it throws pass for a failed save. */
function notify<E>(name: string, callback: ((event: E) => void) | undefined, event: E): void {
  try {
    callback?.(event);
  } catch (error) {
    console.error(`[sn-solid-components] <NowForm ${name}> threw:`, error);
  }
}

function createForm(props: NowFormCommonProps, model: FormModel): JSX.Element {
  const submitConfig = () => props.actions?.submit;
  const deleteConfig = () => props.actions?.delete;
  const cancelConfig = () => props.actions?.cancel;
  const mode = model.mode;
  const formReadOnly = () => mode() === 'readonly';
  const displayMode = () => (mode() === 'display' ? 'display' : 'edit');
  const pendingChoices = () => model.pendingChoices?.() ?? NO_PENDING;

  /* messages */

  const messageOptions = createMemo<FormMessageOptions | undefined>(() => {
    const options = props.messageOptions;
    if (!props.allowDangerousMarkup) return options;
    const keep = (bucket?: BucketOptions): BucketOptions => ({
      ...bucket,
      stripMarkup: keepMarkup(bucket?.stripMarkup, true),
    });
    return { ...options, load: keep(options?.load), session: keep(options?.session), action: keep(options?.action) };
  });
  const messages = createFormMessages(messageOptions);
  createEffect(
    () => !!props.allowDangerousMarkup,
    (on) => {
      if (!on) return;
      console.warn(
        '[sn-solid-components] <NowForm allowDangerousMarkup> is on: message text keeps its markup characters. ' +
          'The form shows it as text, never as HTML. If you read it out through onMessage and pass it to ' +
          'something that renders HTML, sanitize it first: its source can include what users typed.',
      );
    },
  );
  const addSessionMessages = (said: ValidationFormMessage[] | undefined) => {
    if (said?.length) messages.add('session', said.map((entry) => ({ level: entry.level, text: entry.message })));
  };
  const failureMessage = (operation: MessageInput['operation'], error: GlideWriteError): MessageInput => ({
    operation,
    level: 'negative',
    text: error.message,
    ...(error.detail ? { detail: error.detail } : {}),
  });
  // What the form of a record just created said as it gave way to this one.
  const carried = model.takeCarried?.();
  if (carried) {
    onSettled(() => {
      messages.add('session', carried.session);
      messages.add('action', carried.action);
    });
  }
  // What the server sent with the record: one batch, replaced by each load.
  createEffect(
    () => model.serverMessages?.() ?? NO_MESSAGES,
    (sent) => {
      messages.set(
        'load',
        sent.map((entry): MessageInput => ({ operation: 'load', level: entry.level, text: entry.message })),
      );
    },
  );

  /* field errors */

  /** Filled in where the layout is known. */
  let revealFirstError: (errors: Record<string, string[]>) => void = () => {};

  const [fieldErrors, setFieldErrors] = createSignal<Record<string, string[]>>({});
  // The signal shows a write at the next flush; this is the value now.
  let latestErrors: Record<string, string[]> = {};
  const writeFieldErrors = (next: Record<string, string[]>) => {
    latestErrors = next;
    setFieldErrors(next);
  };
  const mergeFieldErrors = (errors: Record<string, string[]>) => {
    writeFieldErrors({ ...latestErrors, ...errors });
    revealFirstError(errors);
  };
  const shownFieldErrors = createMemo(() => {
    const failed = pendingChoices().filter((pending) => pending.status === 'failed');
    if (failed.length === 0) return fieldErrors();
    return {
      ...fieldErrors(),
      ...Object.fromEntries(failed.map((pending) => [pending.field, [pendingChoicesMessage(pending, model.schema())]])),
    };
  });
  // An edit clears that field's error, and the summary with the last of them.
  // What a save, a delete or an action reported stays: an edit doesn't make it untrue.
  const resetFieldError = (name: string) => {
    if (name in latestErrors) {
      const { [name]: _cleared, ...rest } = latestErrors;
      writeFieldErrors(rest);
    }
    if (Object.keys(latestErrors).length === 0) {
      messages.remove('action', (message) => message.operation === undefined || message.operation === 'validate');
    }
  };
  model.hooks.resetFieldError = resetFieldError;
  model.hooks.addSessionMessages = addSessionMessages;

  // What each field was set to since the last flush, which the values
  // themselves do not show yet.
  const justSet = new Map<string, unknown>();
  const setValue = (name: string, value: unknown, displayValue?: string) => {
    // A control that re-announces the value it already has is not an edit.
    const held = justSet.has(name) ? justSet.get(name) : model.peek ? model.peek(name) : model.data()[name];
    if (Object.is(held, value)) return;
    if (!model.setValue(name, value, displayValue)) return;
    resetFieldError(name);
    if (justSet.size === 0) queueMicrotask(() => justSet.clear());
    justSet.set(name, value);
  };

  /* fields */

  const resolved = children(() => props.children);
  const overrides = createMemo(() => {
    const order: string[] = [];
    const byName: Record<string, NowFieldProps> = {};
    for (const child of resolved.toArray() as unknown[]) {
      if (!isNowFieldMarker(child)) continue;
      const name = child.props.name;
      if (!name) {
        console.warn('[sn-solid-components] <NowField> needs a "name". Ignoring it.');
      } else if (name in byName) {
        console.warn(`[sn-solid-components] Duplicate <NowField name="${name}">. Keeping the first.`);
      } else {
        order.push(name);
        byName[name] = child.props;
      }
    }
    return { order, byName };
  });

  const fields = createMemo<FieldSpec[]>(() => {
    const schema = model.schema();
    if (!props.selective) return walkSchema(schema, model.ui());
    if (overrides().order.length === 0) {
      console.warn('[sn-solid-components] <NowForm selective> has no <NowField> children, so it shows no fields.');
    }
    const required = new Set(Array.isArray(schema.required) ? schema.required : []);
    return overrides().order.flatMap((name): FieldSpec[] => {
      const property = propertyOf(schema, name);
      if (!property) {
        console.warn(`[sn-solid-components] <NowField name="${name}"> matches no property of the schema. Skipping it.`);
        return [];
      }
      return [{ name, schema: property, required: required.has(name), ui: model.ui().fields?.[name] }];
    });
  });
  const fieldNames = createMemo(() => fields().map((field) => field.name), { equals: sameList });

  // Fields as validation sees them: with the same options they are drawn
  // with, so a read-only field is not validated as an editable one.
  const validationFields = createMemo<FieldSpec[]>(() =>
    fields().map((field) => ({
      ...field,
      ui: applyFormDefaults(mergeUi(field.ui, overrides().byName[field.name]), formReadOnly(), displayMode()),
    })),
  );
  const engine = createMemo(() => {
    const created = createValidationEngine();
    for (const [name, override] of Object.entries(overrides().byName)) {
      if (override.validate) created.use(customFieldRule(name, override.validate));
    }
    return created;
  });

  /* submit */

  const hasSubmit = () => !!submitConfig()?.onSubmit || !!model.save;
  // Optimistic: true for as long as the save runs, then back by itself.
  const [submitting, setSubmitting] = createOptimistic(false);
  const [submitError, setSubmitError] = createSignal<GlideWriteError | null>(null);

  // One transaction: nothing it writes shows until it ends, so the reloaded
  // record, its messages and the cleared edits arrive as one update. Each
  // `await` leaves the transaction and the bare `yield` after it comes back.
  const submit = action(async function* (): AsyncGenerator<undefined, void, unknown> {
    setSubmitting(true);
    setSubmitError(null);
    const current = plain(model.data());
    const changed = model.dirtyFields();
    const checked = validationFields();
    const validator = engine();
    const pending = pendingChoices();
    const schema = model.schema();
    const actions = props.actions;
    try {
      const validation = await validator.validateForm(checked, current);
      yield;
      writeFieldErrors(validation.fieldErrors);
      revealFirstError(validation.fieldErrors);
      // A new attempt starts both batches over, bringing back anything dismissed.
      messages.set('action', [
        ...validation.formMessages.map(
          (entry): MessageInput => ({ operation: 'validate', level: entry.level, text: entry.message }),
        ),
        ...pending.map(
          (entry): MessageInput => ({
            operation: 'validate',
            level: 'negative',
            text: pendingChoicesMessage(entry, schema),
          }),
        ),
      ]);
      messages.set('session', []);
      if (!validation.valid || pending.length > 0) return;

      let prevented = false;
      await actions?.submit?.onSubmit?.({
        data: current,
        preventDefault: () => {
          prevented = true;
        },
        validateField: async (name) => {
          const field = checked.find((candidate) => candidate.name === name);
          if (!field) throw new UnknownFieldError(`validateField: no field named "${name}" in this form`);
          return validator.validateField(toFieldContext(field, current));
        },
        validateForm: () => validator.validateForm(checked, current),
        setFieldErrors: mergeFieldErrors,
        setFormMessages: (added) =>
          messages.add('action', added.map((entry) => ({ level: entry.level, text: entry.message }))),
      });
      if (prevented) return;
      const outcome = await model.save?.(current, changed);
      yield;
      // The record was saved, but a rule replaced or refused some of it.
      if (outcome && Object.keys(outcome.fieldErrors).length > 0) mergeFieldErrors(outcome.fieldErrors);
      model.afterSave(current);

      let quiet = false;
      notify('onSuccess', actions?.onSuccess, {
        operation: 'submit',
        preventDefault: () => {
          quiet = true;
        },
      });
      const said: CarriedMessages = { session: [], action: [] };
      if (!quiet && outcome) {
        said.session = outcome.serverMessages.map((entry) => ({ level: entry.level, text: entry.message }));
        if (outcome.replacedFields.length > 0) {
          said.action = [
            {
              operation: 'save',
              level: 'caution',
              text: `Saved, but the server replaced what you entered for: ${outcome.replacedFields
                .map((name) => labelForField(checked, name))
                .join(', ')}`,
            },
          ];
        }
        messages.add('session', said.session);
        messages.add('action', said.action);
      }
      model.afterReport?.(said);
    } catch (error) {
      // A mistyped field name is the caller's bug, not a failed save.
      if (error instanceof UnknownFieldError) throw error;
      yield;
      const writeError = toGlideWriteError(error);
      setSubmitError(writeError);
      let quiet = false;
      notify('onError', actions?.onError, {
        operation: 'submit',
        error: writeError,
        preventDefault: () => {
          quiet = true;
        },
      });
      if (quiet) return;
      messages.add('action', [failureMessage('save', writeError)]);
      addSessionMessages(writeError.serverMessages);
    }
  });

  /* delete */

  const hasDelete = () => !!deleteConfig()?.onDelete || !!model.remove;
  const runDelete = async () => {
    const actions = props.actions;
    try {
      let prevented = false;
      await actions?.delete?.onDelete?.({
        data: plain(model.data()),
        preventDefault: () => {
          prevented = true;
        },
      });
      let said: ValidationFormMessage[] = [];
      if (!prevented && model.remove) {
        messages.set('session', []);
        said = await model.remove();
      }
      let quiet = false;
      notify('onSuccess', actions?.onSuccess, {
        operation: 'delete',
        preventDefault: () => {
          quiet = true;
        },
      });
      if (!quiet) addSessionMessages(said);
    } catch (error) {
      const writeError = toGlideWriteError(error);
      let quiet = false;
      notify('onError', actions?.onError, {
        operation: 'delete',
        error: writeError,
        preventDefault: () => {
          quiet = true;
        },
      });
      if (quiet) return;
      messages.add('action', [failureMessage('delete', writeError)]);
      addSessionMessages(writeError.serverMessages);
    }
  };

  /* actions */

  const actionCtx: FormActionContext = {
    get data() {
      return model.data();
    },
    get mode() {
      return mode();
    },
    table: model.table,
    sysId: model.sysId,
    reload: model.reload ?? (async () => {}),
    addMessages: (added: FormActionMessage[]) =>
      messages.add(
        'action',
        added.map(
          (entry): MessageInput => ({
            operation: 'ui-action',
            level: entry.level,
            text: entry.text,
            ...(entry.detail ? { detail: entry.detail } : {}),
          }),
        ),
      ),
  };

  const resolvedActions = createMemo(() => {
    // A display form is a view of the record: no bar at all.
    if (mode() === 'display') return NO_ACTIONS;
    const locked = mode() === 'readonly';
    return buildDefaultActions({
      hasSubmit: hasSubmit(),
      submitLabel: submitConfig()?.label ?? (mode() === 'create' ? 'Create' : 'Save'),
      submitVariant: submitConfig()?.variant,
      hideSubmit: locked ? true : submitConfig()?.hideAction,
      onDelete: hasDelete() ? runDelete : undefined,
      deleteLabel: deleteConfig()?.label ?? 'Delete',
      deleteVariant: deleteConfig()?.variant,
      hideDelete: locked ? true : deleteConfig()?.hideAction,
      onCancel: cancelConfig()?.onCancel,
      cancelLabel: cancelConfig()?.label ?? 'Cancel',
      cancelVariant: cancelConfig()?.variant,
      hideCancel: cancelConfig()?.hideAction,
      extraActions: [...(model.extraActions?.() ?? NO_ACTIONS), ...(props.actions?.custom ?? NO_ACTIONS)],
    });
  });
  const visibleActions = createMemo(() => resolvedActions().filter((entry) => !entry.hidden?.(actionCtx)));

  const [busyAction, setBusyAction] = createSignal<string | null>(null);
  const busy = () => submitting() || busyAction() !== null;

  // Not a transaction: an action's own handler may reload the record and
  // wait for it, which a transaction that is waiting on the handler can't give it.
  const executeAction = async (formAction: FormAction) => {
    if (!formAction.onClick) return;
    setBusyAction(formAction.name);
    // A new run replaces what its own last run reported.
    const stale = formAction.name === 'delete' ? 'delete' : 'ui-action';
    messages.remove('action', (message) => message.operation === stale);
    try {
      await formAction.onClick(actionCtx);
    } catch (error) {
      const writeError = toGlideWriteError(error);
      messages.add('action', [failureMessage('ui-action', writeError)]);
      addSessionMessages(writeError.serverMessages);
    } finally {
      setBusyAction(null);
    }
  };

  const [confirming, setConfirming] = createSignal<FormAction | null>(null);
  const runAction = (formAction: FormAction) => {
    if (!formAction.onClick) return;
    if (formAction.confirm) setConfirming(formAction);
    else void executeAction(formAction);
  };
  // Kept while the dialog closes, so its text doesn't empty on the way out.
  const prompt = createMemo<ResolvedConfirm | undefined>((last) => {
    const asked = confirming();
    return asked ? resolveConfirm(asked) : last;
  });

  const formId = createUniqueId();
  const actionsState: FormActionsState = {
    get actions() {
      return visibleActions();
    },
    runAction,
    actionCtx,
    get submitting() {
      return submitting();
    },
    get busyAction() {
      return busyAction();
    },
    get busy() {
      return busy();
    },
    get submitError() {
      return submitError();
    },
    formId,
  };
  const dirtyState: FormDirtyState = {
    get isDirty() {
      return model.dirtyFields().length > 0;
    },
    get dirtyFields() {
      return model.dirtyFields();
    },
  };

  // Ask before the page is left with unsaved edits.
  createEffect(
    () => model.dirtyFields().length > 0,
    (dirty) => {
      if (!dirty || typeof window === 'undefined') return;
      const ask = (event: BeforeUnloadEvent) => {
        event.preventDefault();
        event.returnValue = '';
      };
      window.addEventListener('beforeunload', ask);
      return () => window.removeEventListener('beforeunload', ask);
    },
  );

  // A NowFormProvider above lets parts outside the form reach it.
  const registerActions = useContext(FormActionsRegistry);
  const registerDirty = useContext(FormDirtyRegistry);
  const registerMessages = useContext(FormMessagesRegistry);
  onSettled(() => {
    registerActions?.(actionsState);
    registerDirty?.(dirtyState);
    registerMessages?.(messages);
    return () => {
      registerActions?.(null);
      registerDirty?.(null);
      registerMessages?.(null);
    };
  });

  /* layout */

  // The layout's sections, unless the NowFields are the layout. A section
  // with no field in the schema is skipped, so it can't become an empty tab.
  const sections = createMemo(() => {
    const laidOut = model.ui().layout?.sections;
    if (props.selective || !laidOut?.length) return null;
    return laidOut.filter((section) => hasRenderableField(section, model.schema()));
  });
  // As on the platform: sections without a caption sit at the top; one with a
  // caption is a named group, and several are tabs.
  const primarySections = createMemo(() => (sections() ?? []).filter((section) => !section.caption?.trim()));
  const tabSections = createMemo(() => (sections() ?? []).filter((section) => section.caption?.trim()));
  const sectionKey = (section: UISection) => section.sysId || section.caption || section;
  const tabValue = (section: UISection) => section.sysId || section.caption;
  const [chosenTab, setChosenTab] = createSignal<string>();
  const activeTab = () => {
    const values = tabSections().map(tabValue);
    const chosen = chosenTab();
    return chosen && values.includes(chosen) ? chosen : values[0];
  };
  // A tab's fields are in the page only while it is chosen. When a save is
  // refused and none of the fields at fault can be seen, show the first tab
  // that has one.
  revealFirstError = (errors) => {
    const tabs = tabSections();
    if (tabs.length < 2) return;
    const failed = (section: UISection) =>
      section.rows.some((row) => row.some((cell) => cell.fields.some((name) => errors[name]?.length)));
    if (primarySections().some(failed)) return;
    const active = activeTab();
    if (tabs.some((section) => tabValue(section) === active && failed(section))) return;
    const first = tabs.find(failed);
    if (first) setChosenTab(tabValue(first));
  };

  const context: FormContextValue = {
    schema: model.schema,
    ui: model.ui,
    data: model.data,
    displayValues: model.displayValues,
    setValue,
    table: () => model.table,
    sysId: () => model.sysId,
    mode,
    busy: () => busy(),
  };

  /** One field. Runs once per name; everything in it follows the form. */
  const renderField = (name: string): JSX.Element => {
    const id = createUniqueId();
    const schema = createMemo(() => {
      const property = propertyOf(model.schema(), name);
      if (!property) {
        console.warn(`[sn-solid-components] The layout names "${name}", which is not in the schema. Skipping it.`);
      }
      return property;
    });
    const override = () => overrides().byName[name];
    const ui = createMemo(() =>
      applyFormDefaults(mergeUi(model.ui().fields?.[name], override()), formReadOnly() || busy(), displayMode()),
    );
    const errors = createMemo(() => {
      const found = shownFieldErrors()[name];
      return found?.length ? found : undefined;
    });
    // Its own value, so an edit elsewhere is not news to this field's widget.
    const value = createMemo(() => model.data()[name]);
    const displayValue = createMemo(() => model.displayValues()[name]);
    const ctx: WidgetContext = {
      name,
      get schema() {
        return schema() ?? {};
      },
      get ui() {
        return ui();
      },
      get value() {
        return value();
      },
      setValue: (next) => setValue(name, next),
      get displayValue() {
        return displayValue();
      },
      get required() {
        const required = model.schema().required;
        return Array.isArray(required) && required.includes(name);
      },
      get errors() {
        return errors();
      },
    };
    const widget = createMemo<Widget>(() => {
      const render = override()?.render;
      if (render) return render;
      if (isDisplayMode(ctx) && widgetKindOf(ctx.schema, ctx.ui) !== 'image') return displayWidget;
      // Own keys only, so a name like "toString" finds nothing inherited.
      const map = props.widgetMap;
      const mapped = (key: unknown) =>
        typeof key === 'string' && map && Object.hasOwn(map, key) ? map[key] : undefined;
      const named = ctx.ui?.['ui:widget'];
      const found = named ? mapped(named) : (mapped(ctx.schema.format) ?? mapped(ctx.schema.type));
      return found ?? resolveWidget(ctx.schema, ctx.ui);
    });
    // Boxed, because a function can't be told from "nothing to show".
    const drawn = createMemo(() => ({ widget: widget() }));
    const a11y = createMemo(() => {
      const hintId = hintOf(ctx) ? `${id}-hint` : undefined;
      const errorId = errors() ? `${id}-error` : undefined;
      return {
        id,
        labelId: `${id}-label`,
        hintId,
        describedBy: [hintId, errorId].filter(Boolean).join(' ') || undefined,
        invalid: !!errors(),
      };
    });
    return (
      <Show when={schema()}>
        <FieldA11yContext value={a11y}>
          <div class="ds-form__field-group">
            <Show when={drawn()} keyed>
              {(box) => box.widget(ctx)}
            </Show>
            <Show when={errors()}>
              <div id={`${id}-error`} class="ds-form__field-errors" data-field-error={name} role="alert">
                <For each={errors()}>
                  {(message) => (
                    <p class="ds-form__field-error">
                      <Icon path={paths.exclamationTriangle} />
                      {message}
                    </p>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </FieldA11yContext>
      </Show>
    );
  };

  // Rows and cells go by position and fields by name, so a reload moves
  // values through the form without rebuilding it.
  const SectionRows = (rows: { section: UISection }): JSX.Element => (
    <div class="ds-form__section-rows">
      <For each={rows.section.rows} keyed={false}>
        {(row) => (
          <div class="ds-form__row" style={{ 'grid-template-columns': `repeat(${row().length}, minmax(0, 1fr))` }}>
            <For each={row()} keyed={false}>
              {(cell) => (
                <div class="ds-form__cell">
                  <For each={cell().fields}>{(name) => renderField(name)}</For>
                </div>
              )}
            </For>
          </div>
        )}
      </For>
    </div>
  );

  return (
    <FormMessagesContext value={() => messages}>
      <FormContext value={context}>
        <FormDirtyContext value={() => dirtyState}>
          <FormActionsContext value={() => actionsState}>
            <form
              id={formId}
              class={['ds-form', props.class]}
              novalidate
              onSubmit={(event) => {
                event.preventDefault();
                if (hasSubmit() && !busy()) void submit();
              }}
            >
              <FormMessages offers="top" class="ds-form__messages" />
              <Show when={sections()} fallback={<For each={fieldNames()}>{(name) => renderField(name)}</For>}>
                <For each={primarySections()} keyed={sectionKey}>
                  {(section) => (
                    <fieldset class="ds-form__section">
                      <SectionRows section={section()} />
                    </fieldset>
                  )}
                </For>
                <Show when={tabSections().length === 1 && tabSections()[0]}>
                  {(section) => (
                    <fieldset class="ds-form__section">
                      <legend class="ds-form__section-caption">{section().captionDisplay}</legend>
                      <SectionRows section={section()} />
                    </fieldset>
                  )}
                </Show>
                <Show when={tabSections().length > 1}>
                  <Tabs value={activeTab()} onChange={setChosenTab}>
                    <TabsList>
                      <For each={tabSections()} keyed={sectionKey}>
                        {(section) => <TabsTrigger value={tabValue(section())}>{section().captionDisplay}</TabsTrigger>}
                      </For>
                    </TabsList>
                    <For each={tabSections()} keyed={sectionKey}>
                      {(section) => (
                        <TabsContent value={tabValue(section())}>
                          <SectionRows section={section()} />
                        </TabsContent>
                      )}
                    </For>
                  </Tabs>
                </Show>
              </Show>
              <FormMessages offers="bottom" class="ds-form__messages" />
              <Show when={!props.actions?.hideActions}>
                <NowFormActions />
              </Show>
            </form>
            {/* Outside the form, so its overflow can't clip a floating message. */}
            <FormMessages offers="toast" />
            <AlertDialog
              open={confirming() !== null}
              onOpenChange={(open) => {
                if (!open) setConfirming(null);
              }}
            >
              <AlertDialogContent>
                <AlertDialogTitle>{prompt()?.title}</AlertDialogTitle>
                <Show when={prompt()?.description}>
                  <AlertDialogDescription>{prompt()?.description}</AlertDialogDescription>
                </Show>
                <AlertDialogFooter>
                  <AlertDialogCancel as={Button} variant="secondary">
                    {prompt()?.cancelLabel}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    as={Button}
                    variant={prompt()?.confirmVariant}
                    onClick={() => {
                      const confirmed = confirming();
                      if (confirmed) void executeAction(confirmed);
                    }}
                  >
                    {prompt()?.confirmLabel}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </FormActionsContext>
        </FormDirtyContext>
      </FormContext>
    </FormMessagesContext>
  );
}
