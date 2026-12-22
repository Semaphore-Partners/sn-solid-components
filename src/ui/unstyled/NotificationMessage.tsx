import { children, createEffect, createSignal, omit, Show } from 'solid-js';
import { Portal } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import { Icon } from './icons';
import * as paths from './iconPaths';

export type NotificationLevel = 'neutral' | 'caution' | 'negative';

export type NotificationMessageProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** Default `"neutral"`. `"negative"` is announced at once, as an alert. */
  level?: NotificationLevel;
  heading?: JSX.Element;
  /** Given, the message gets a dismiss button. */
  onDismiss?: () => void;
  /** The dismiss button's name. Default "Dismiss message". */
  dismissLabel?: string;
  /** A second, quieter line. */
  detail?: string;
  /** Dismiss after this many milliseconds. The clock stops while hovered or focused. */
  autoDismiss?: number;
};

const LEVEL_ICON = {
  neutral: paths.infoCircled,
  caution: paths.exclamationTriangle,
  negative: paths.crossCircled,
} as const;

type Handler<E extends Event> = ((event: E) => void) | undefined;

/** A message about what just happened: inline, or in a toast `NotificationStack`. */
export function NotificationMessage(props: NotificationMessageProps): JSX.Element {
  const rest = omit(
    props,
    'level', 'heading', 'onDismiss', 'dismissLabel', 'detail', 'autoDismiss', 'class', 'children',
    'onMouseEnter', 'onMouseLeave', 'onFocusIn', 'onFocusOut',
  );
  const level = () => props.level ?? 'neutral';
  const heading = children(() => props.heading);
  const [hovered, setHovered] = createSignal(false);
  const [focused, setFocused] = createSignal(false);
  const timed = () => !!props.autoDismiss && !!props.onDismiss;
  const paused = () => hovered() || focused();

  // The time left survives a pause: each run of the clock takes off what it used.
  let remaining = 0;
  createEffect(
    () => props.autoDismiss,
    (ms) => {
      remaining = ms ?? 0;
    },
  );
  createEffect(
    () => timed() && !paused(),
    (running) => {
      if (!running) return;
      const started = Date.now();
      const timer = setTimeout(() => props.onDismiss?.(), remaining);
      return () => {
        clearTimeout(timer);
        remaining -= Date.now() - started;
      };
    },
  );

  return (
    <div
      {...rest}
      class={['ds-notification', `ds-notification--${level()}`, props.class]}
      role={level() === 'negative' ? 'alert' : 'status'}
      data-paused={timed() && paused() ? '' : undefined}
      onMouseEnter={(event) => {
        setHovered(true);
        (props.onMouseEnter as Handler<MouseEvent>)?.(event);
      }}
      onMouseLeave={(event) => {
        setHovered(false);
        (props.onMouseLeave as Handler<MouseEvent>)?.(event);
      }}
      onFocusIn={(event) => {
        setFocused(true);
        (props.onFocusIn as Handler<FocusEvent>)?.(event);
      }}
      onFocusOut={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        (props.onFocusOut as Handler<FocusEvent>)?.(event);
      }}
    >
      <Icon path={LEVEL_ICON[level()]} class="ds-notification__icon" />
      <div class="ds-notification__text">
        <Show when={heading()}>
          <span class="ds-notification__heading">{heading()}</span>
        </Show>
        {props.children}
        <Show when={props.detail}>
          <span class="ds-notification__detail">{props.detail}</span>
        </Show>
      </div>
      <Show when={props.onDismiss}>
        <button
          type="button"
          class="ds-notification__dismiss"
          aria-label={props.dismissLabel ?? 'Dismiss message'}
          onClick={() => props.onDismiss?.()}
        >
          <Icon path={paths.cross} />
        </button>
      </Show>
      {/* Keyed on the time: a new element is how its CSS animation starts over. */}
      <Show when={timed() && props.autoDismiss} keyed>
        {(duration) => (
          <span class="ds-notification__timer" style={{ '--_duration': `${duration}ms` }} aria-hidden="true" />
        )}
      </Show>
    </div>
  );
}

export type NotificationPlacement = 'inline' | 'toast';

export type NotificationStackProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** `"inline"` (default) stays in the page; `"toast"` floats at the top of the window. */
  placement?: NotificationPlacement;
};

/** Holds messages. The last child is the front of a toast stack. */
export function NotificationStack(props: NotificationStackProps): JSX.Element {
  const mount = usePortalMount();
  const placement = () => props.placement ?? 'inline';
  const stack = () => (
    <div
      {...omit(props, 'placement', 'class')}
      class={['ds-notification-stack', `ds-notification-stack--${placement()}`, props.class]}
    />
  );
  return (
    <Show when={placement() === 'toast'} fallback={stack()}>
      <Portal mount={mount()}>{stack()}</Portal>
    </Show>
  );
}
