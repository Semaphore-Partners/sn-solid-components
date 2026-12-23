import { createEffect, createMemo, createSignal, onCleanup, snapshot, untrack } from 'solid-js';
import {
  fetchAttachment,
  fetchChoiceData,
  getDependentField,
  getReferenceQueryParams,
  hasOptions,
  lookupReferences,
  optionsOf,
  runDataLookup,
  serializeFormFields,
  serializeReferenceChanges,
  withOptions,
} from '@servicenow/ui-sdk';
import type {
  DataLookupDefinition,
  DataLookupField,
  LoadGlideFormResult,
  Option,
  ReferenceOption,
} from '@servicenow/ui-sdk';
import { useInstanceOptions } from '../NowInstanceProvider';
import type { JSONSchema } from './types';

/** A plain copy of a store, or of any object: safe to hand to code outside Solid. */
export function plain<T extends object>(value: T): T {
  return { ...(snapshot(value) as T) };
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/* ─── reference lookup ─── */

export type ReferenceLookupOptions = {
  table: () => string | undefined;
  field: string;
  sysId: () => string | undefined;
  schema: () => JSONSchema;
  /** The form's values: a reference qualifier can depend on other fields. */
  formData: () => Record<string, unknown>;
  debounceMs?: number;
  limit?: number;
};

/**
 * Searches a reference field's table as the user types, after a pause.
 * `loading` and `options` are derived from which search last came back, so
 * a slow answer to an old search is never shown for the current one.
 */
export function createReferenceLookup(options: ReferenceLookupOptions) {
  const instance = useInstanceOptions();
  const [search, setSearch] = createSignal('');
  const [answer, setAnswer] = createSignal<{ key: string; options: ReferenceOption[]; error: string | null }>({
    key: '',
    options: [],
    error: null,
  });
  const request = createMemo(() => {
    const chars = search().trim();
    const table = options.table();
    // Before anything is typed this reads no form values, so an idle
    // reference field does nothing when another field changes.
    if (!table || chars === '') return null;
    return {
      table,
      field: options.field,
      sysId: options.sysId(),
      chars,
      limit: options.limit,
      params: getReferenceQueryParams(options.schema()),
      serializedChanges: serializeReferenceChanges(plain(options.formData())),
    };
  });
  const key = createMemo(() => {
    const current = request();
    return current ? JSON.stringify(current) : '';
  });

  createEffect(key, (asked) => {
    const current = untrack(request);
    if (!asked || !current) return;
    // An answer to a search that has been replaced is dropped: stored, it
    // would take the place of the current search's answer.
    let replaced = false;
    const timer = setTimeout(() => {
      lookupReferences({ ...current, instance: instance() }).then(
        (found) => replaced || setAnswer({ key: asked, options: found, error: null }),
        (error: unknown) => replaced || setAnswer({ key: asked, options: [], error: messageOf(error) }),
      );
    }, options.debounceMs ?? 250);
    return () => {
      replaced = true;
      clearTimeout(timer);
    };
  });

  const answered = () => key() !== '' && answer().key === key();
  return {
    /** What was last typed. */
    search,
    setSearch,
    options: () => (answered() ? answer().options : []),
    loading: () => key() !== '' && !answered(),
    error: () => (answered() ? answer().error : null),
  };
}

/* ─── data lookup ─── */

export type DataLookupUpdates = {
  values: Record<string, string>;
  displayValues: Record<string, string>;
};

/**
 * Runs the table's data lookup definitions for a field that changed
 * (priority from impact and urgency, say), following the chain when one
 * lookup's result is another's input.
 */
export function createDataLookup(options: {
  table: () => string | undefined;
  sysId: () => string | undefined;
  fields: () => DataLookupField[] | undefined;
  encodedRecord: () => string | undefined;
}) {
  const instance = useInstanceOptions();
  return async function recompute(
    changedField: string,
    data: Record<string, unknown>,
    displayValues: Record<string, string> = {},
  ): Promise<DataLookupUpdates | null> {
    const table = options.table();
    if (!table) return null;
    const byField = new Map<string, DataLookupField>();
    for (const field of options.fields() ?? []) byField.set(field.field, field);
    const trigger = byField.get(changedField);
    if (!trigger) return null;

    const values: Record<string, string> = {};
    const labels: Record<string, string> = {};
    const mergedData: Record<string, unknown> = { ...data };
    const mergedLabels: Record<string, string> = { ...displayValues };
    const queue: DataLookupDefinition[] = [...trigger.definitions];
    const processed = new Set<string>([changedField]);
    for (let i = 0; i < queue.length; i++) {
      let results: Awaited<ReturnType<typeof runDataLookup>>;
      try {
        results = await runDataLookup({
          definitionSysId: queue[i].sysId,
          table,
          sysId: options.sysId(),
          fields: serializeFormFields(mergedData, mergedLabels),
          encodedRecord: options.encodedRecord(),
          instance: instance(),
        });
      } catch {
        // One failed definition doesn't stop the rest.
        continue;
      }
      for (const result of results) {
        values[result.name] = result.value;
        labels[result.name] = result.displayValue;
        mergedData[result.name] = result.value;
        mergedLabels[result.name] = result.displayValue;
        const dependent = byField.get(result.name);
        if (dependent && !processed.has(result.name)) {
          processed.add(result.name);
          queue.push(...dependent.definitions);
        }
      }
    }
    return Object.keys(values).length ? { values, displayValues: labels } : null;
  };
}

/* ─── dependent choices ─── */

type Dependent = { field: string; controllingField: string };
type ChangedDependent = Dependent & { controllingValue: string };
type Refreshed = { form: LoadGlideFormResult; controllingValue: string; options: Option[] | null };

/** A dependent choice field whose choices are not ready; a save waits for it. */
export type PendingChoices = Dependent & { status: 'loading' | 'failed' };

const choiceValue = (record: Record<string, unknown> | undefined, name: string) => String(record?.[name] ?? '');

function dependentChoiceFields(form: LoadGlideFormResult): Dependent[] {
  return Object.entries(form.schema.properties ?? {}).flatMap(([field, prop]) => {
    if (typeof prop !== 'object' || !hasOptions(prop)) return [];
    const controllingField = getDependentField(prop);
    return controllingField ? [{ field, controllingField }] : [];
  });
}

/**
 * Keeps dependent choice lists (subcategory under category) in step with the
 * field that controls them. When the controlling value differs from the
 * loaded record's, the dependent's choices are fetched for it; until they
 * arrive the field is disabled and listed as pending. A value that is not
 * among the new choices is cleared through `onClear`.
 */
export function createDependentChoices(options: {
  table: () => string;
  sysId: () => string | undefined;
  form: () => LoadGlideFormResult;
  data: () => Record<string, unknown>;
  onClear: (field: string) => void;
}): { form: () => LoadGlideFormResult; pending: () => PendingChoices[] } {
  const instance = useInstanceOptions();
  const dependents = createMemo(() => dependentChoiceFields(options.form()));
  const changed = createMemo<ChangedDependent[]>(
    () =>
      dependents()
        .map((dependent) => ({
          ...dependent,
          controllingValue: choiceValue(options.data(), dependent.controllingField),
        }))
        .filter(
          (dependent) =>
            dependent.controllingValue !== choiceValue(options.form().data, dependent.controllingField),
        ),
    { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );
  const [refreshed, setRefreshed] = createSignal<Record<string, Refreshed>>({});
  const requests = new Map<string, Omit<Refreshed, 'options'>>();

  // Called from the effect's callback and from answers that arrive later:
  // neither follows the values it reads.
  const valueNow = (field: string) => untrack(() => choiceValue(options.data(), field));
  const clearIfNotIn = (field: string, choices: Option[]) => {
    const value = valueNow(field);
    if (value && !choices.some((choice) => choice.value === value)) untrack(() => options.onClear(field));
  };
  // An answer that arrives after the form is gone finds no request to match.
  onCleanup(() => requests.clear());

  createEffect(
    () => ({ form: options.form(), changed: changed() }),
    ({ form, changed: nowChanged }) => {
      for (const [field, request] of requests) {
        const isChanged = nowChanged.some((entry) => entry.field === field);
        if (request.form === form && isChanged) continue;
        requests.delete(field);
        if (request.form !== form) continue;
        // The controlling field went back to what was loaded: so do the choices.
        if (valueNow(field) !== choiceValue(form.data, field)) {
          clearIfNotIn(field, optionsOf(form.schema.properties?.[field] as JSONSchema));
        }
        setRefreshed(({ [field]: _dropped, ...rest }) => rest);
      }
      for (const { field, controllingField, controllingValue } of nowChanged) {
        const latest = requests.get(field);
        if (latest?.form === form && latest.controllingValue === controllingValue) continue;
        const request = { form, controllingValue };
        requests.set(field, request);
        const isLatest = () => requests.get(field) === request;
        fetchChoiceData(
          untrack(() => ({
            table: options.table(),
            field,
            sysId: options.sysId(),
            serializedChanges: JSON.stringify({ [controllingField]: controllingValue }),
            instance: instance(),
          })),
        ).then(
          (choices) => {
            if (!isLatest()) return;
            setRefreshed((prev) => ({ ...prev, [field]: { ...request, options: choices } }));
            clearIfNotIn(field, choices);
          },
          () => {
            if (!isLatest()) return;
            setRefreshed((prev) => ({ ...prev, [field]: { ...request, options: null } }));
            clearIfNotIn(field, []);
          },
        );
      }
      return undefined;
    },
  );

  const view = createMemo(() => {
    const form = options.form();
    const nowChanged = changed();
    if (nowChanged.length === 0) return { form, pending: [] as PendingChoices[] };
    const properties = { ...form.schema.properties };
    const uiFields = { ...form.ui.fields };
    const pending: PendingChoices[] = [];
    for (const { field, controllingField, controllingValue } of nowChanged) {
      const entry = refreshed()[field];
      const current = entry?.form === form ? entry : undefined;
      if (current?.options) properties[field] = withOptions(properties[field] as JSONSchema, current.options);
      const isReady = current?.controllingValue === controllingValue && current.options !== null;
      if (isReady) continue;
      uiFields[field] = { ...uiFields[field], 'ui:disabled': true };
      pending.push({
        field,
        controllingField,
        status: current?.controllingValue === controllingValue ? 'failed' : 'loading',
      });
    }
    return {
      form: { ...form, schema: { ...form.schema, properties }, ui: { ...form.ui, fields: uiFields } },
      pending,
    };
  });

  return { form: () => view().form, pending: () => view().pending };
}

/* ─── attachment image ─── */

/** An object URL for an attachment, fetched with the instance's auth; revoked when it is replaced. */
export function createAttachmentUrl(sysId: () => string): () => string | undefined {
  const instance = useInstanceOptions();
  const [loaded, setLoaded] = createSignal<{ sysId: string; url: string }>();
  createEffect(
    () => ({ sysId: sysId(), instance: instance() }),
    (request) => {
      if (!request.sysId) return;
      let url: string | undefined;
      let cancelled = false;
      fetchAttachment(request.sysId, { instance: request.instance }).then(
        (blob) => {
          if (cancelled) return;
          url = URL.createObjectURL(blob);
          setLoaded({ sysId: request.sysId, url });
        },
        () => {},
      );
      return () => {
        cancelled = true;
        if (url) URL.revokeObjectURL(url);
      };
    },
  );
  return () => (loaded()?.sysId === sysId() ? loaded()?.url : undefined);
}
