import { children, createUniqueId, omit, Show, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { BUBBLE_INPUT_STYLE, createControllable, onFormReset } from './controllable';

export type SwitchProps = Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'value'> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  /** Text beside the switch. Clicking it flips the switch. */
  label?: JSX.Element;
  /** With `name`, the switch submits with a form, as `value` (default `"on"`). */
  name?: string;
  value?: string;
  required?: boolean;
};

const stateOf = (checked: boolean) => (checked ? 'checked' : 'unchecked');

export function Switch(props: SwitchProps): JSX.Element {
  const rest = omit(
    props,
    'checked', 'defaultChecked', 'onChange', 'label', 'name', 'value', 'required', 'class', 'id', 'onClick',
  );
  const generatedId = createUniqueId();
  const id = () => props.id ?? generatedId;
  const [checked, setChecked] = createControllable<boolean>(
    () => props.checked,
    () => props.defaultChecked ?? false,
    (next) => props.onChange?.(next),
  );
  const label = children(() => props.label);
  let button: HTMLButtonElement | undefined;
  let input: HTMLInputElement | undefined;
  // A form's reset unchecks the hidden input by itself; the switch goes
  // back to how it started, and the input with it.
  onFormReset(
    () => button,
    () => {
      // Its owner's to set, when it has one.
      if (untrack(() => props.checked) !== undefined) return;
      const initial = untrack(() => props.defaultChecked ?? false);
      if (untrack(checked) !== initial) setChecked(initial);
    },
    () => input && (input.checked = untrack(checked)),
  );

  const control = () => (
    <>
      <button
        ref={button}
        type="button"
        role="switch"
        id={id()}
        class={['ds-switch', props.class]}
        aria-checked={checked() ? 'true' : 'false'}
        aria-required={props.required ? 'true' : undefined}
        data-state={stateOf(checked())}
        data-disabled={props.disabled ? '' : undefined}
        {...rest}
        onClick={(event) => {
          (props.onClick as ((event: MouseEvent) => void) | undefined)?.(event);
          if (!event.defaultPrevented) setChecked(!checked());
        }}
      >
        <span class="ds-switch__thumb" data-state={stateOf(checked())} />
      </button>
      <Show when={props.name}>
        <input
          ref={input}
          type="checkbox"
          style={BUBBLE_INPUT_STYLE}
          // The browser focuses it to say it is required: the control takes that.
          onFocus={() => button?.focus()}
          tabindex={-1}
          aria-hidden="true"
          name={props.name}
          value={props.value ?? 'on'}
          checked={checked()}
          disabled={props.disabled}
          required={props.required}
        />
      </Show>
    </>
  );
  return (
    <Show when={label()} fallback={control()}>
      <label class="ds-switch-row" for={id()} data-disabled={props.disabled ? '' : undefined}>
        {control()}
        <span>{label()}</span>
      </label>
    </Show>
  );
}
