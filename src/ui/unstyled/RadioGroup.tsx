import { children, createContext, createEffect, createUniqueId, omit, Show, untrack, useContext } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { BUBBLE_INPUT_STYLE, createControllable, focusedIn, onFormReset } from './controllable';

type GroupContext = {
  value: () => string | undefined;
  select: (value: string) => void;
  disabled: () => boolean;
  /** Bring the one tab stop back in line after an item arrives. */
  sync: () => void;
};
const RadioGroupContext = createContext<GroupContext | null>(null);

export type RadioGroupProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, 'onChange'> & {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Default `"vertical"`. */
  orientation?: 'horizontal' | 'vertical';
  disabled?: boolean;
  required?: boolean;
  /** With `name`, the chosen value submits with a form. */
  name?: string;
};

const NEXT = ['ArrowDown', 'ArrowRight'];
const PREVIOUS = ['ArrowUp', 'ArrowLeft'];

/**
 * A set of options of which one is chosen. The group is one tab stop; the
 * arrow keys move through the options and choose as they go.
 */
export function RadioGroup(props: RadioGroupProps): JSX.Element {
  const rest = omit(
    props,
    'value', 'defaultValue', 'onChange', 'orientation', 'disabled', 'required', 'name', 'class', 'children',
    'onKeyDown',
  );
  const [value, select] = createControllable<string | undefined>(
    () => props.value,
    () => props.defaultValue,
    (next) => next !== undefined && props.onChange?.(next),
  );
  let group!: HTMLDivElement;
  let input: HTMLInputElement | undefined;
  // A form's reset unchecks the native radio by itself; the group goes back
  // to how it started, and the radio with it.
  onFormReset(
    () => group,
    () => {
      if (untrack(() => props.value) !== undefined) return;
      const initial = untrack(() => props.defaultValue);
      if (untrack(value) !== initial) select(initial);
    },
    () => input && (input.checked = !!untrack(value)),
  );
  const radios = () => [...group.querySelectorAll<HTMLButtonElement>('[role=radio]')];

  // One tab stop: the chosen option, or the first that can be chosen.
  const sync = () => {
    if (!group) return;
    const enabled = radios().filter((radio) => !radio.disabled);
    const stop = enabled.find((radio) => radio.getAttribute('aria-checked') === 'true') ?? enabled[0];
    for (const radio of radios()) radio.tabIndex = radio === stop ? 0 : -1;
  };
  // Which option that is changes with the choice, and with what is disabled.
  createEffect(
    () => [value(), props.disabled],
    () => queueMicrotask(sync),
  );

  const onKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (event) => {
    (props.onKeyDown as ((event: KeyboardEvent) => void) | undefined)?.(event);
    const step = NEXT.includes(event.key) ? 1 : PREVIOUS.includes(event.key) ? -1 : 0;
    if (!step || event.defaultPrevented) return;
    const enabled = radios().filter((radio) => !radio.disabled);
    const from = enabled.indexOf(focusedIn(event.currentTarget) as HTMLButtonElement);
    if (from === -1) return;
    event.preventDefault();
    const to = enabled[(from + step + enabled.length) % enabled.length];
    to.focus();
    to.click();
  };

  return (
    <RadioGroupContext
      value={{ value, select, disabled: () => !!props.disabled, sync: () => queueMicrotask(sync) }}
    >
      <div
        ref={group}
        role="radiogroup"
        aria-orientation={props.orientation ?? 'vertical'}
        aria-required={props.required ? 'true' : undefined}
        data-disabled={props.disabled ? '' : undefined}
        class={[
          'ds-radio-group',
          { 'ds-radio-group--horizontal': props.orientation === 'horizontal' },
          props.class,
        ]}
        {...rest}
        onKeyDown={onKeyDown}
      >
        {props.children}
        <Show when={props.name}>
          {/* A radio, so `required` holds the form until one is chosen. */}
          <input
            ref={input}
            type="radio"
            style={BUBBLE_INPUT_STYLE}
            tabindex={-1}
            aria-hidden="true"
            name={props.name}
            value={value() ?? ''}
            // An empty value is no choice.
            checked={!!value()}
            required={props.required}
            disabled={props.disabled}
            onFocus={() => radios().find((radio) => radio.tabIndex === 0)?.focus()}
          />
        </Show>
      </div>
    </RadioGroupContext>
  );
}

export type RadioGroupItemProps = Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'value'> & {
  /** Not empty: an empty value is the group's "nothing chosen". */
  value: string;
  /** Text beside the radio. Clicking it chooses the option. */
  label?: JSX.Element;
};

export function RadioGroupItem(props: RadioGroupItemProps): JSX.Element {
  const group = useContext(RadioGroupContext);
  if (!group) throw new Error('RadioGroupItem must be inside a RadioGroup');
  const rest = omit(props, 'value', 'label', 'class', 'id', 'disabled', 'onClick');
  const generatedId = createUniqueId();
  const id = () => props.id ?? generatedId;
  const checked = () => !!props.value && group.value() === props.value;
  const disabled = () => group.disabled() || !!props.disabled;
  const state = () => (checked() ? 'checked' : 'unchecked');
  const label = children(() => props.label);
  // An option disabled or enabled by itself can move the tab stop.
  createEffect(disabled, () => group.sync());

  const control = () => (
    <button
      ref={() => group.sync()}
      type="button"
      role="radio"
      id={id()}
      class={['ds-radio', props.class]}
      aria-checked={checked() ? 'true' : 'false'}
      disabled={disabled()}
      data-state={state()}
      data-disabled={disabled() ? '' : undefined}
      {...rest}
      onClick={(event) => {
        (props.onClick as ((event: MouseEvent) => void) | undefined)?.(event);
        if (!event.defaultPrevented) group.select(props.value);
      }}
    >
      <Show when={checked()}>
        <span class="ds-radio__indicator" data-state={state()} />
      </Show>
    </button>
  );
  return (
    <Show when={label()} fallback={control()}>
      <label class="ds-radio-row" for={id()} data-disabled={disabled() ? '' : undefined}>
        {control()}
        <span>{label()}</span>
      </label>
    </Show>
  );
}
