import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import * as KToggleGroup from '@kobalte/core/toggle-group';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';
import { createControllable } from './controllable';

export type ToggleProps = Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> & {
  pressed?: boolean;
  defaultPressed?: boolean;
  onChange?: (pressed: boolean) => void;
};

/** A button that stays pressed. */
export function Toggle(props: ToggleProps): JSX.Element {
  const rest = omit(props, 'pressed', 'defaultPressed', 'onChange', 'class', 'onClick');
  const [pressed, setPressed] = createControllable<boolean>(
    () => props.pressed,
    () => props.defaultPressed ?? false,
    (next) => props.onChange?.(next),
  );
  return (
    <button
      type="button"
      class={['ds-toggle', props.class]}
      aria-pressed={pressed() ? 'true' : 'false'}
      data-state={pressed() ? 'on' : 'off'}
      data-disabled={props.disabled ? '' : undefined}
      {...rest}
      onClick={(event) => {
        (props.onClick as ((event: MouseEvent) => void) | undefined)?.(event);
        if (!event.defaultPrevented) setPressed(!pressed());
      }}
    />
  );
}

export type ToggleGroupProps = PolymorphicProps<'div', KToggleGroup.ToggleGroupRootProps<'div'>>;

/** Toggles that share one value: one pressed at a time, or several with `multiple`. */
export function ToggleGroup(props: ToggleGroupProps): JSX.Element {
  return (
    <KToggleGroup.Root
      {...(omit(props, 'class') as KToggleGroup.ToggleGroupRootProps<'div'>)}
      class={['ds-toggle-group', props.class]}
    />
  );
}

export type ToggleGroupItemProps = PolymorphicProps<'button', KToggleGroup.ToggleGroupItemProps<'button'>>;

export function ToggleGroupItem(props: ToggleGroupItemProps): JSX.Element {
  // ServiceNow's styles select the pressed item on Radix's `data-state="on"`.
  const context = KToggleGroup.useToggleGroupContext();
  const state = () => (context.listState().selectionManager().isSelected(props.value) ? 'on' : 'off');
  return <KToggleGroup.Item {...omit(props, 'class')} class={['ds-toggle', props.class]} data-state={state()} />;
}
