import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useFieldA11y } from './fieldA11y';

export type TextareaProps = JSX.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  /** Mark the value as wrong. Inside a field, the field's own state is the default. */
  invalid?: boolean;
};

export function Textarea(props: TextareaProps): JSX.Element {
  const field = useFieldA11y();
  const rest = omit(props, 'invalid', 'class', 'id', 'aria-describedby');
  return (
    <textarea
      id={props.id ?? field()?.id}
      class={['ds-textarea', props.class]}
      aria-invalid={(props.invalid ?? field()?.invalid) ? 'true' : undefined}
      aria-describedby={props['aria-describedby'] ?? field()?.describedBy}
      {...rest}
    />
  );
}
