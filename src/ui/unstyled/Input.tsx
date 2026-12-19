import { children, omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useFieldA11y } from './fieldA11y';
import { Icon } from './icons';
import * as paths from './iconPaths';

export type InputSize = 'xs' | 'sm' | 'md' | 'lg';

export type InputProps = Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  /** Height and text size. Default `"md"`. */
  size?: InputSize;
  /** Mark the value as wrong. Inside a field, the field's own state is the default. */
  invalid?: boolean;
  /** Shown inside the input, before the text. */
  startIcon?: JSX.Element;
  /** Shown inside the input, after the text. */
  endIcon?: JSX.Element;
};

/**
 * A text input. Inside a field it takes its `id`, `aria-describedby` and
 * invalid state from the field unless given its own.
 */
export function Input(props: InputProps): JSX.Element {
  const field = useFieldA11y();
  const rest = omit(props, 'size', 'invalid', 'startIcon', 'endIcon', 'class', 'id', 'aria-describedby');
  // A JSX prop builds its elements each time it is read; these read it once.
  const start = children(() => props.startIcon);
  const end = children(() => props.endIcon);
  const input = () => (
    <input
      id={props.id ?? field()?.id}
      class={['ds-input', `ds-input--${props.size ?? 'md'}`, props.class]}
      aria-invalid={(props.invalid ?? field()?.invalid) ? 'true' : undefined}
      aria-describedby={props['aria-describedby'] ?? field()?.describedBy}
      {...rest}
    />
  );
  return (
    <Show when={start() || end()} fallback={input()}>
      <span
        class={[
          'ds-input-wrap',
          { 'ds-input-wrap--leading': !!start(), 'ds-input-wrap--trailing': !!end() },
        ]}
      >
        <Show when={start()}>
          <span class="ds-input-wrap__affix ds-input-wrap__affix--leading">{start()}</span>
        </Show>
        {input()}
        <Show when={end()}>
          <span class="ds-input-wrap__affix ds-input-wrap__affix--trailing">{end()}</span>
        </Show>
      </span>
    </Show>
  );
}

export type FieldProps = {
  label?: JSX.Element;
  /** Help text under the control. Hidden while there is an error. */
  hint?: JSX.Element;
  error?: JSX.Element;
  /** The id of the control the label is for. */
  for?: string;
  class?: JSX.HTMLAttributes<HTMLDivElement>['class'];
  children?: JSX.Element;
};

/** A label, a control, and a hint or an error under it. */
export function Field(props: FieldProps): JSX.Element {
  const label = children(() => props.label);
  const hint = children(() => props.hint);
  const error = children(() => props.error);
  return (
    <div class={['ds-field', props.class]}>
      <Show when={label()}>
        <label class="ds-field__label" for={props.for}>
          {label()}
        </label>
      </Show>
      {props.children}
      <Show
        when={error()}
        fallback={
          <Show when={hint()}>
            <span class="ds-field__hint">{hint()}</span>
          </Show>
        }
      >
        <span class="ds-field__error">
          <Icon path={paths.exclamationTriangle} />
          {error()}
        </span>
      </Show>
    </div>
  );
}
