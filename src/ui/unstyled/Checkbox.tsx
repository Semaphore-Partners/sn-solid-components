import { children, createUniqueId, omit, Show, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { BUBBLE_INPUT_STYLE, createControllable, onFormReset } from './controllable';
import { Icon } from './icons';
import * as paths from './iconPaths';

export type CheckedState = boolean | 'indeterminate';

export type CheckboxProps = Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'value'> & {
  /** Checked, unchecked, or `"indeterminate"` for a group that is partly checked. */
  checked?: CheckedState;
  defaultChecked?: CheckedState;
  onChange?: (checked: boolean) => void;
  /** Text beside the box. Clicking it toggles the box. */
  label?: JSX.Element;
  /** With `name`, the box submits with a form, as `value` (default `"on"`). */
  name?: string;
  value?: string;
  required?: boolean;
  /** Shown as it is, and not changed by a click. */
  'data-readonly'?: boolean | '';
};

const stateOf = (checked: CheckedState) =>
  checked === 'indeterminate' ? 'indeterminate' : checked ? 'checked' : 'unchecked';
const flag = (on: unknown) => (on || on === '' ? '' : undefined);

export function Checkbox(props: CheckboxProps): JSX.Element {
  const rest = omit(
    props,
    'checked', 'defaultChecked', 'onChange', 'label', 'name', 'value', 'required', 'class', 'id', 'onClick',
  );
  const generatedId = createUniqueId();
  const id = () => props.id ?? generatedId;
  const [checked, setChecked] = createControllable<CheckedState>(
    () => props.checked,
    () => props.defaultChecked ?? false,
    (next) => props.onChange?.(next === true),
  );
  const label = children(() => props.label);
  let button: HTMLButtonElement | undefined;
  let input: HTMLInputElement | undefined;
  // A form's reset unchecks the hidden input by itself; the box goes back
  // to how it started, and the input with it.
  onFormReset(
    () => button,
    () => {
      // Its owner's to set, when it has one.
      if (untrack(() => props.checked) !== undefined) return;
      const initial = untrack(() => props.defaultChecked ?? false);
      if (untrack(checked) !== initial) setChecked(initial);
    },
    () => input && (input.checked = untrack(checked) === true),
  );

  const box = () => (
    <button
      ref={button}
      type="button"
      role="checkbox"
      id={id()}
      class={['ds-checkbox', props.class]}
      aria-checked={checked() === 'indeterminate' ? 'mixed' : checked() ? 'true' : 'false'}
      aria-required={props.required ? 'true' : undefined}
      data-state={stateOf(checked())}
      data-disabled={flag(props.disabled)}
      {...rest}
      onClick={(event) => {
        (props.onClick as ((event: MouseEvent) => void) | undefined)?.(event);
        if (event.defaultPrevented || flag(props['data-readonly']) === '') return;
        setChecked(checked() === 'indeterminate' ? true : !checked());
      }}
    >
      <Show when={checked()}>
        <span class="ds-checkbox__indicator" data-state={stateOf(checked())}>
          <Icon path={checked() === 'indeterminate' ? paths.dividerHorizontal : paths.check} size={12} />
        </span>
      </Show>
    </button>
  );
  const control = () => (
    <>
      {box()}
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
          checked={checked() === true}
          disabled={props.disabled}
          required={props.required}
        />
      </Show>
    </>
  );
  return (
    <Show when={label()} fallback={control()}>
      <label
        class="ds-checkbox-row"
        for={id()}
        data-disabled={flag(props.disabled)}
        data-readonly={flag(props['data-readonly'])}
      >
        {control()}
        <span>{label()}</span>
      </label>
    </Show>
  );
}
