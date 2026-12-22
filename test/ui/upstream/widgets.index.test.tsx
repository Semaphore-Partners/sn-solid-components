/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/index.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: upstream compares what `resolveWidget` returns with each
 * widget's own export (`stringWidget`, `booleanWidget`, …). Ours exports only
 * `resolveWidget`, so there is nothing to compare with: each resolved widget
 * is drawn instead, and told apart by the control it draws. That makes this
 * file a `.tsx` where upstream's is a `.ts`.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import type { UIOptions, WidgetContext } from '@servicenow/ui-sdk';
import { render } from './harness';
import { FormContext } from '../../../src/ui/unstyled/form/context';
import type { FormContextValue } from '../../../src/ui/unstyled/form/context';
import type { JSONSchema } from '../../../src/ui/unstyled/form/types';
import { resolveWidget } from '../../../src/ui/unstyled/form/widgets';

// A reference widget asks for the form it is in.
const form: FormContextValue = {
  schema: () => ({ type: 'object' }),
  ui: () => ({}),
  data: () => ({}),
  displayValues: () => ({}),
  setValue: () => {},
  table: () => undefined,
  sysId: () => undefined,
  mode: () => 'edit',
  busy: () => false,
};

/** Draws the widget `resolveWidget` picks, and returns its field wrapper. */
function drawn(schema: JSONSchema, ui?: UIOptions): Element {
  const ctx: WidgetContext = { name: 'field', schema, ui, value: undefined, setValue: () => {} };
  const { container } = render(() => <FormContext value={form}>{resolveWidget(schema, ui)(ctx)}</FormContext>);
  return container.querySelector('.ds-form__field')!;
}

describe('resolveWidget', () => {
  it('maps each schema to its built-in widget', () => {
    expect(drawn({ type: 'string' }).querySelector('input[type="text"], input:not([type])')).not.toBeNull();
    expect(drawn({ type: 'boolean' })).toHaveClass('ds-form__field--boolean');
    expect(drawn({ type: 'string', format: 'email' }).querySelector('input[type="email"]')).not.toBeNull();
    expect(drawn({ type: 'string', format: 'time' }).querySelector('input[type="time"]')).not.toBeNull();
    expect(drawn({ type: 'string' }, { 'ui:widget': 'textarea' }).querySelector('textarea')).not.toBeNull();
    expect(drawn({ type: 'string', 'x-snc-reference': {} } as never)).toHaveClass('ds-form__field--reference');
  });

  it('falls back for schemas no built-in covers', () => {
    expect(drawn({ type: 'object' })).toHaveClass('ds-form__field--fallback');
  });
});
