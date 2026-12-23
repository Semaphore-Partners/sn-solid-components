import { createEffect, createMemo, createSignal, For, Show, useContext } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  getReferenceSelection,
  hintOf,
  inputTextOf,
  isDisabled,
  isInvalid,
  isReadOnly,
  labelOf,
  losesIntegerPrecision,
  optionsOf,
  placeholderOf,
  widgetKindOf,
} from '@servicenow/ui-sdk';
import type { ReferenceOption, UIOptions, WidgetContext, WidgetKind } from '@servicenow/ui-sdk';
import { Checkbox } from '../Checkbox';
import { extraHtmlAttrs, FieldShell, FieldWrapper } from '../FieldWrapper';
import { Input } from '../Input';
import type { InputProps } from '../Input';
import { RadioGroup, RadioGroupItem } from '../RadioGroup';
import { ReadOnlyValue } from '../ReadOnlyValue';
import { Select, SelectContent, SelectTrigger, SelectValue } from '../Select';
import { Textarea } from '../Textarea';
import { Typeahead } from '../Typeahead';
import { FormContext, useFormContext } from './context';
import { createAttachmentUrl, createReferenceLookup } from './lookups';
import type { JSONSchema, Widget } from './types';

const numberOr = (value: unknown) => (typeof value === 'number' ? value : undefined);

/** What every text-like input takes from its field. */
function TextInput(props: { ctx: WidgetContext } & InputProps): JSX.Element {
  return (
    <Input
      name={props.ctx.name}
      required={props.ctx.required || undefined}
      readonly={isReadOnly(props.ctx) || undefined}
      disabled={isDisabled(props.ctx) || undefined}
      placeholder={placeholderOf(props.ctx)}
      {...props}
    />
  );
}

const stringWidget: Widget = (ctx) => (
  <FieldWrapper ctx={ctx}>
    <TextInput
      ctx={ctx}
      value={inputTextOf(ctx)}
      onInput={(event) => ctx.setValue(event.currentTarget.value)}
      maxlength={numberOr(ctx.schema.maxLength)}
      minlength={numberOr(ctx.schema.minLength)}
      pattern={typeof ctx.schema.pattern === 'string' ? ctx.schema.pattern : undefined}
    />
  </FieldWrapper>
);

const typedText =
  (type: 'email' | 'url'): Widget =>
  (ctx) => (
    <FieldWrapper ctx={ctx}>
      <TextInput
        ctx={ctx}
        type={type}
        value={(ctx.value as string | undefined) ?? ''}
        onInput={(event) => ctx.setValue(event.currentTarget.value)}
        maxlength={numberOr(ctx.schema.maxLength)}
        pattern={typeof ctx.schema.pattern === 'string' ? ctx.schema.pattern : undefined}
      />
    </FieldWrapper>
  );

const textareaWidget: Widget = (ctx) => {
  const rows = () => {
    const configured = (ctx.ui?.['ui:options'] as Record<string, unknown> | undefined)?.rows;
    return typeof configured === 'number' ? configured : 4;
  };
  return (
    <FieldWrapper ctx={ctx}>
      <Textarea
        name={ctx.name}
        rows={rows()}
        value={inputTextOf(ctx)}
        onInput={(event) => ctx.setValue(event.currentTarget.value)}
        required={ctx.required || undefined}
        readonly={isReadOnly(ctx) || undefined}
        disabled={isDisabled(ctx) || undefined}
        placeholder={placeholderOf(ctx)}
        maxlength={numberOr(ctx.schema.maxLength)}
        minlength={numberOr(ctx.schema.minLength)}
      />
    </FieldWrapper>
  );
};

const dateWidget: Widget = (ctx) => (
  <FieldWrapper ctx={ctx}>
    <TextInput
      ctx={ctx}
      type="date"
      value={(ctx.value as string | undefined) ?? ''}
      onInput={(event) => ctx.setValue(event.currentTarget.value || undefined)}
    />
  </FieldWrapper>
);

// The instance writes a date-time with a space; the browser's input wants a "T".
const datetimeWidget: Widget = (ctx) => (
  <FieldWrapper ctx={ctx}>
    <TextInput
      ctx={ctx}
      type="datetime-local"
      value={((ctx.value as string | undefined) ?? '').replace(' ', 'T')}
      onInput={(event) => ctx.setValue(event.currentTarget.value || undefined)}
    />
  </FieldWrapper>
);

const timeWidget: Widget = (ctx) => {
  // A time can carry a zone offset the input can't show: keep it, and put it back.
  const parts = () => {
    const raw = typeof ctx.value === 'string' ? ctx.value : '';
    const offset = /(Z|[+-]\d{2}:\d{2})$/i.exec(raw)?.[0] ?? '';
    return { offset, time: raw.slice(0, raw.length - offset.length) };
  };
  return (
    <FieldWrapper ctx={ctx}>
      <TextInput
        ctx={ctx}
        type="time"
        step={1}
        value={parts().time}
        onInput={(event) =>
          ctx.setValue(event.currentTarget.value ? event.currentTarget.value + parts().offset : undefined)
        }
      />
    </FieldWrapper>
  );
};

const numberWidget: Widget = (ctx) => {
  let input: HTMLInputElement | undefined;
  // What the user last typed and the value it became. While the field still
  // holds that value, the input keeps their text ("1.", "1e", "-") instead
  // of having it rewritten to the number's canonical form.
  let lastEdit: { text: string; value: unknown } | null = null;
  const text = () => {
    const value = ctx.value;
    if (lastEdit && Object.is(lastEdit.value, value)) return lastEdit.text;
    // A value set from outside the field replaces the typed text for good.
    lastEdit = null;
    return value == null || value === '' || Number.isNaN(value) ? '' : String(value);
  };
  // Written by hand, not through `value=`: text the browser can't parse reads
  // back as "", and assigning "" over it would erase what is being typed.
  createEffect(text, (next) => {
    if (!input || input.value === next) return;
    if (next === '' && input.validity?.badInput) return;
    input.value = next;
  });
  const onEdit = (event: InputEvent & { currentTarget: HTMLInputElement }) => {
    const raw = event.currentTarget.value;
    let next: number | string | undefined;
    if (raw === '') {
      // NaN marks "something is typed, but it isn't a number" for validation.
      next = event.currentTarget.validity?.badInput ? Number.NaN : undefined;
    } else if (ctx.schema.type === 'integer' && losesIntegerPrecision(raw)) {
      // Too long for a JS number to hold exactly: it stays as the text typed.
      next = raw;
    } else {
      const parsed = Number(raw);
      next = Number.isFinite(parsed) ? parsed : undefined;
    }
    if (lastEdit?.text === raw && Object.is(lastEdit.value, next)) return;
    lastEdit = { text: raw, value: next };
    ctx.setValue(next);
  };
  const step = () =>
    typeof ctx.schema.multipleOf === 'number'
      ? String(ctx.schema.multipleOf)
      : ctx.schema.type === 'integer'
        ? '1'
        : 'any';
  return (
    <FieldWrapper ctx={ctx}>
      <TextInput
        ctx={ctx}
        type="number"
        ref={(element) => {
          input = element;
        }}
        step={step()}
        min={numberOr(ctx.schema.minimum)}
        max={numberOr(ctx.schema.maximum)}
        onInput={onEdit}
      />
    </FieldWrapper>
  );
};

const passwordWidget: Widget = (ctx) => {
  const [editing, setEditing] = createSignal(false);
  const typed = () => (ctx.value as string | undefined) ?? '';
  // A stored secret shows as the instance's mask until the user starts on a new one.
  const mask = () => (!typed() && (isReadOnly(ctx) || !editing()) ? ctx.displayValue || '' : '');
  return (
    <FieldWrapper ctx={ctx}>
      <TextInput
        ctx={ctx}
        type="password"
        autocomplete="new-password"
        value={mask() || typed()}
        onInput={(event) => ctx.setValue(event.currentTarget.value)}
        onFocus={() => setEditing(true)}
        onBlur={() => setEditing(false)}
      />
    </FieldWrapper>
  );
};

const booleanWidget: Widget = (ctx) => {
  const extra = createMemo(() => extraHtmlAttrs(ctx.ui));
  const showRequired = () => !!ctx.required && !isReadOnly(ctx) && !isDisabled(ctx);
  return (
    <FieldShell
      hint={hintOf(ctx)}
      class={['ds-form__field', 'ds-form__field--boolean', extra().extraClass]}
      data-field={ctx.name}
      {...extra().attrs}
    >
      <Checkbox
        name={ctx.name}
        label={labelOf(ctx)}
        checked={ctx.value === true || ctx.value === 'true'}
        onChange={(checked) => {
          if (!isReadOnly(ctx)) ctx.setValue(checked);
        }}
        required={showRequired() || undefined}
        aria-required={showRequired() ? 'true' : undefined}
        aria-invalid={isInvalid(ctx) ? 'true' : undefined}
        disabled={isDisabled(ctx) || undefined}
        aria-readonly={isReadOnly(ctx) ? 'true' : undefined}
        data-readonly={isReadOnly(ctx) || undefined}
      />
    </FieldShell>
  );
};

// A choice list can hold a real, empty-valued choice ("-- None --"), which a
// listbox can't key on. It travels as a space.
const EMPTY_KEY = ' ';
const toKey = (value: string) => (value === '' ? EMPTY_KEY : value);
const fromKey = (key: string) => (key === EMPTY_KEY ? '' : key);

/** The schema's own value for a choice, so a numeric choice is saved as a number. */
function schemaValueOf(schema: JSONSchema, value: string): unknown {
  const values = Array.isArray(schema.oneOf)
    ? schema.oneOf.map((entry) => (typeof entry === 'object' && entry !== null ? entry.const : undefined))
    : (schema.enum ?? []);
  const match = values.find((candidate) => candidate != null && String(candidate) === value);
  return match === undefined ? value : match;
}

/**
 * Whether to draw the field as read-only text. A save makes every field
 * read-only while it runs; a control that would be swapped for text and back
 * (a select, radios, a reference) would lose the focus it had, so it stays as
 * it was and only stops taking changes.
 */
function createSwap(ctx: WidgetContext): { readOnly: () => boolean; busy: () => boolean } {
  const form = useContext(FormContext);
  const busy = () => !!form?.busy();
  const readOnly = createMemo<boolean>((before) => (busy() && before !== undefined ? before : isReadOnly(ctx)));
  return { readOnly, busy };
}

const selectWidget: Widget = (ctx) => {
  const current = createMemo(() => (ctx.value == null ? '' : String(ctx.value)));
  const choices = createMemo(() => optionsOf(ctx.schema));
  const matched = createMemo(() => choices().some((choice) => choice.value === current()));
  // Rebuilt only when the choices or an unlisted value change: the listbox
  // takes a new list as a reason to announce its selection again.
  const options = createMemo(() => [
    // A stored value the list no longer has still shows, marked, not as a blank.
    ...(!matched() && current() ? [{ value: current(), label: `${current()} (unmapped)` }] : []),
    ...choices().map((choice) => ({ value: toKey(choice.value), label: choice.label })),
  ]);
  const swap = createSwap(ctx);
  const showRequired = () => !!ctx.required && !swap.readOnly() && !isDisabled(ctx);
  return (
    <FieldWrapper ctx={ctx}>
      <Show
        when={!swap.readOnly()}
        fallback={
          <ReadOnlyValue
            name={ctx.name}
            value={choices().find((choice) => choice.value === current())?.label ?? ctx.displayValue ?? current()}
          />
        }
      >
        <Select
          name={ctx.name}
          options={options()}
          value={matched() ? toKey(current()) : current() || null}
          onChange={(key) => {
            if (swap.busy()) return;
            // An empty key is the listbox letting go of its choice, not a choice:
            // the empty choice itself travels as a space.
            if (key != null && key !== '') ctx.setValue(schemaValueOf(ctx.schema, fromKey(key)));
          }}
          placeholder={placeholderOf(ctx)}
          required={ctx.required || undefined}
          disabled={isDisabled(ctx) || undefined}
        >
          <SelectTrigger aria-required={showRequired() ? 'true' : undefined}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent />
        </Select>
      </Show>
    </FieldWrapper>
  );
};

const radioWidget: Widget = (ctx) => {
  const extra = createMemo(() => extraHtmlAttrs(ctx.ui));
  const current = () => (ctx.value == null ? '' : String(ctx.value));
  const choices = createMemo(() => optionsOf(ctx.schema));
  const swap = createSwap(ctx);
  const showRequired = () => !!ctx.required && !swap.readOnly() && !isDisabled(ctx);
  return (
    <FieldShell
      as="fieldset"
      hint={hintOf(ctx)}
      class={['ds-form__field', 'ds-form__field--radio', extra().extraClass]}
      data-field={ctx.name}
      {...extra().attrs}
    >
      <legend class={['ds-form__label', { 'ds-form__label--required': showRequired() }]}>
        {labelOf(ctx)}
        <Show when={showRequired()}>
          <span class="ds-form__required-marker" aria-hidden="true">
            {' *'}
          </span>
        </Show>
      </legend>
      <Show
        when={!swap.readOnly()}
        fallback={
          <ReadOnlyValue
            name={ctx.name}
            value={choices().find((choice) => choice.value === current())?.label ?? current()}
          />
        }
      >
        <RadioGroup
          name={ctx.name}
          value={current()}
          onChange={(value) => swap.busy() || ctx.setValue(value)}
          required={ctx.required || undefined}
          aria-required={showRequired() ? 'true' : undefined}
          aria-invalid={isInvalid(ctx) ? 'true' : undefined}
          disabled={isDisabled(ctx) || undefined}
        >
          <For each={choices().filter((choice) => choice.value !== '')} keyed={(choice) => choice.value}>
            {(choice) => <RadioGroupItem value={choice().value} label={choice().label} />}
          </For>
        </RadioGroup>
      </Show>
    </FieldShell>
  );
};

const referenceWidget: Widget = (ctx) => {
  const form = useFormContext();
  const swap = createSwap(ctx);
  type Shown = { value: string; label: string };
  // The form holds the reference's sys_id; the label for a choice just made
  // is only known here. So this follows the form's value, and keeps its own
  // label while the form still holds the value that label is for.
  const [shown, setShown] = createSignal<Shown>((prev) => {
    const value = ctx.value == null ? '' : String(ctx.value);
    const label = ctx.displayValue;
    if (!prev) return getReferenceSelection(ctx.value, label) ?? { value: '', label: '' };
    if (value !== prev.value) return { value, label: label || value };
    // The label arrived after the value (a lookup filled it in).
    if (value !== '' && label && prev.label === prev.value && label !== prev.label) return { value, label };
    return prev;
  });
  const lookup = createReferenceLookup({
    table: form.table,
    field: ctx.name,
    sysId: form.sysId,
    schema: () => ctx.schema,
    formData: form.data,
  });
  return (
    <FieldWrapper ctx={ctx} modifier="reference">
      <Show
        when={form.table() && !swap.readOnly() && !isDisabled(ctx)}
        fallback={<Input value={shown().label} readonly disabled={isDisabled(ctx) || undefined} />}
      >
        <Typeahead<ReferenceOption>
          name={ctx.name}
          valueLabel={shown().label}
          selectedValue={shown().value}
          options={lookup.options()}
          loading={lookup.loading()}
          error={lookup.error()}
          onSearch={lookup.setSearch}
          onSelect={(option) => {
            if (swap.busy()) return;
            setShown({ value: option.value, label: option.label });
            // The form keeps the label too: this widget is rebuilt when its
            // tab is left and returned to, and an action is sent the labels.
            form.setValue(ctx.name, option.value, option.label);
            // The field's own setter hears of it too, for a caller that wraps
            // it. The form already holds the value, so to the form this is no edit.
            ctx.setValue(option.value);
          }}
          onClear={() => {
            if (swap.busy()) return;
            setShown({ value: '', label: '' });
            ctx.setValue('');
          }}
          placeholder={placeholderOf(ctx)}
          required={ctx.required || undefined}
        />
      </Show>
    </FieldWrapper>
  );
};

const imageWidget: Widget = (ctx) => {
  const src = createAttachmentUrl(() => (typeof ctx.value === 'string' ? ctx.value : ''));
  return (
    <FieldWrapper ctx={ctx} modifier="image">
      <Show when={src()} fallback={<div class="ds-form__fallback">—</div>}>
        <img class="ds-form__image" src={src()} alt={labelOf(ctx)} />
      </Show>
    </FieldWrapper>
  );
};

const fallbackWidget: Widget = (ctx) => {
  const text = () => {
    const value = ctx.displayValue ?? ctx.value;
    return value == null || value === '' ? '—' : String(value);
  };
  return (
    <FieldWrapper ctx={ctx} modifier="fallback">
      <div class="ds-form__fallback">{text()}</div>
    </FieldWrapper>
  );
};

const WIDGETS: Record<WidgetKind, Widget> = {
  image: imageWidget,
  reference: referenceWidget,
  password: passwordWidget,
  textarea: textareaWidget,
  radio: radioWidget,
  date: dateWidget,
  datetime: datetimeWidget,
  time: timeWidget,
  email: typedText('email'),
  url: typedText('url'),
  boolean: booleanWidget,
  number: numberWidget,
  select: selectWidget,
  string: stringWidget,
  fallback: fallbackWidget,
};

/** The built-in widget for a field, from its schema and UI options. */
export function resolveWidget(schema: JSONSchema, ui?: UIOptions): Widget {
  return WIDGETS[widgetKindOf(schema, ui)];
}
