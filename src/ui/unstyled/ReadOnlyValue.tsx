import type { JSX } from '@solidjs/web';
import { Input } from './Input';

export type ReadOnlyValueProps = {
  value?: string | null;
  /** The field's name. */
  name?: string;
  class?: JSX.HTMLAttributes<HTMLInputElement>['class'];
  /** Its name to a screen reader, when no field label is tied to it. */
  'aria-label'?: string;
  'aria-labelledby'?: string;
};

/** A field's value shown but not editable. An empty value shows as a dash. */
export function ReadOnlyValue(props: ReadOnlyValueProps): JSX.Element {
  return (
    <Input
      class={['ds-form__readonly-value', props.class]}
      data-field-value={props.name}
      data-readonly="true"
      name={props.name}
      aria-label={props['aria-label']}
      aria-labelledby={props['aria-labelledby']}
      value={props.value?.trim() ? props.value : '\u2014'}
      readonly
    />
  );
}
