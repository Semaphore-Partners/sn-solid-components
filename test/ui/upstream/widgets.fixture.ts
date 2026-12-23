/*
 * What the ported widget tests share. Upstream has one file and one exported
 * function per widget (`stringWidget`, `dateWidget`, …); ours are private to
 * `form/widgets.tsx` and reached through `resolveWidget`. `widgetOf` asks
 * `resolveWidget` for a kind by the plainest schema that resolves to it, so a
 * test can then hand that widget whatever field upstream's test built.
 */
import { createSignal, flush } from 'solid-js';
import type { UIOptions, WidgetContext, WidgetKind } from '@servicenow/ui-sdk';
import { resolveWidget } from '../../../src/ui/unstyled/form/widgets';
import type { JSONSchema, Widget } from '../../../src/ui/unstyled/form/types';

const CANONICAL: Record<WidgetKind, [schema: JSONSchema, ui?: UIOptions]> = {
  string: [{ type: 'string' }],
  password: [{ type: 'string' }, { 'ui:widget': 'password' }],
  textarea: [{ type: 'string' }, { 'ui:widget': 'textarea' }],
  radio: [{ type: 'string', enum: ['a'] }, { 'ui:widget': 'radio' }],
  date: [{ type: 'string', format: 'date' }],
  datetime: [{ type: 'string', format: 'date-time' }],
  time: [{ type: 'string', format: 'time' }],
  email: [{ type: 'string', format: 'email' }],
  url: [{ type: 'string', format: 'uri' }],
  boolean: [{ type: 'boolean' }],
  number: [{ type: 'number' }],
  select: [{ type: 'string', enum: ['a'] }],
  reference: [{ type: 'string', 'x-snc-reference': {} } as JSONSchema],
  image: [{ type: 'string', 'x-snc-internal-type': 'user_image' } as JSONSchema],
  fallback: [{ type: 'object' }],
};

/** The built-in widget of one kind: upstream's `<kind>Widget` export. */
export function widgetOf(kind: WidgetKind): Widget {
  const [schema, ui] = CANONICAL[kind];
  return resolveWidget(schema, ui);
}

/**
 * A field whose members can change after the widget is drawn: what upstream
 * gets from `rerender` or a `useState` harness. `ctx` reads through to the
 * current field; `replace` swaps the whole field, `patch` some of it.
 */
export function liveCtx(initial: WidgetContext): {
  ctx: WidgetContext;
  current: () => WidgetContext;
  replace: (next: WidgetContext) => void;
  patch: (next: Partial<WidgetContext>) => void;
} {
  const [current, setCurrent] = createSignal(initial);
  const ctx = {
    get name() {
      return current().name;
    },
    get schema() {
      return current().schema;
    },
    get ui() {
      return current().ui;
    },
    get value() {
      return current().value;
    },
    get displayValue() {
      return current().displayValue;
    },
    get required() {
      return current().required;
    },
    get errors() {
      return current().errors;
    },
    setValue: (value: unknown) => current().setValue(value),
  } as WidgetContext;
  const replace = (next: WidgetContext) => {
    setCurrent(() => next);
    flush();
  };
  return { ctx, current, replace, patch: (next) => replace({ ...current(), ...next }) };
}
