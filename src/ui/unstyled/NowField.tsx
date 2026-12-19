import type { JSX } from '@solidjs/web';
import type { FieldValidateFn, UIOptions } from '@servicenow/ui-sdk';
import type { Widget } from './form/types';

export type NowFieldProps = {
  /** The field's name in the schema. */
  name: string;
  /** A widget by name: a built-in kind, or a key of the form's `widgetMap`. */
  widget?: string;
  label?: string;
  description?: string;
  placeholder?: string;
  readOnly?: boolean;
  disabled?: boolean;
  /** Rows of a textarea. */
  rows?: number;
  /** UI options, under the typed props above. */
  uiOptions?: UIOptions;
  /** Draw the field yourself. Wins over every widget. */
  render?: Widget;
  /** An extra check, run with the form's own on submit. */
  validate?: FieldValidateFn;
};

const MARKER = Symbol.for('sn-solid-components.NowField');

type Marker = { [MARKER]: true; props: NowFieldProps };

/**
 * Says something about one field of the `NowForm` it is a child of: a label,
 * a widget, a check, or how to draw it. With `selective` on the form, the
 * `NowField`s are also which fields show, in this order.
 *
 * It draws nothing itself. It hands its props to the form, live, so a prop
 * that changes changes the field.
 */
export function NowField(props: NowFieldProps): JSX.Element {
  const marker: Marker = { [MARKER]: true, props };
  return marker as unknown as JSX.Element;
}

export function isNowFieldMarker(value: unknown): value is { props: NowFieldProps } {
  return typeof value === 'object' && value !== null && MARKER in value;
}
