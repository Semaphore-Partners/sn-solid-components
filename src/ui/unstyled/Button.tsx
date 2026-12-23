import { omit, Show, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';

/**
 * Visual emphasis of a button. One `primary` per view; `negative` for
 * destructive actions; `bare` for chrome that shouldn't compete with content.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'negative' | 'bare';
/** Button height and padding scale. */
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** Props accepted by every button. */
export interface ButtonCommonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual emphasis. Default `"primary"`. */
  variant?: ButtonVariant;
  /** Height and padding scale. Default `"md"`. */
  size?: ButtonSize;
}

/** A button with a text label, and optionally an icon on either side. */
export type ButtonLabelProps = ButtonCommonProps & {
  /** Set `true` for a square icon button; see `ButtonIconOnlyProps`. */
  iconOnly?: false;
  /** Icon rendered before the label. */
  startIcon?: JSX.Element;
  /** Icon rendered after the label. */
  endIcon?: JSX.Element;
};

/**
 * A square button with an icon as `children` and no visible label, so
 * `aria-label` is required. It has no `startIcon` or `endIcon`.
 */
export type ButtonIconOnlyProps = ButtonCommonProps & {
  iconOnly: true;
  'aria-label': string;
  startIcon?: never;
  endIcon?: never;
};

/**
 * A labelled button, or with `iconOnly` a square icon button that needs an
 * `aria-label`. The two can't mix.
 */
export type ButtonProps = ButtonLabelProps | ButtonIconOnlyProps;

/**
 * A native `<button>` carrying ServiceNow's `ds-button` classes. `type`
 * defaults to `"button"`, so a button inside a form doesn't submit it by
 * accident.
 */
export function Button(props: ButtonProps): JSX.Element {
  const rest = omit(
    props as ButtonLabelProps,
    'variant',
    'size',
    'iconOnly',
    'startIcon',
    'endIcon',
    'class',
    'children',
    'type',
  );
  const classes = () => [
    'ds-button',
    `ds-button--${props.variant ?? 'primary'}`,
    `ds-button--${props.size ?? 'md'}`,
    { 'ds-button--icon': props.iconOnly },
    props.class,
  ];
  // Most buttons are given no icon prop at all. They skip the two <Show>s,
  // which cost about 2.8 kB a button: more than the rest of the button holds.
  // Whether the prop was written is read once: a prop cannot be added later.
  if (!untrack(() => 'startIcon' in props || 'endIcon' in props)) {
    return (
      <button type={props.type ?? 'button'} class={classes()} {...rest}>
        {props.children}
      </button>
    );
  }
  return (
    <button type={props.type ?? 'button'} class={classes()} {...rest}>
      {/* A JSX prop makes its elements each time it is read, so each icon is read once. */}
      <Show when={props.startIcon}>{(icon) => <span class="ds-button__icon">{icon()}</span>}</Show>
      {props.children}
      <Show when={props.endIcon}>{(icon) => <span class="ds-button__icon">{icon()}</span>}</Show>
    </button>
  );
}
