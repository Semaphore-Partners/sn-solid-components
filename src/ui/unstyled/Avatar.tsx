import { createEffect, createSignal, omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';

export type AvatarSize = 'sm' | 'md' | 'lg';
export type AvatarLoadingStatus = 'loading' | 'loaded' | 'error';

export type AvatarProps = JSX.HTMLAttributes<HTMLSpanElement> & {
  /** The picture. While it loads, or if it fails, `fallback` shows. */
  src?: string;
  alt?: string;
  /** Usually initials. */
  fallback?: JSX.Element;
  /** Default `"md"`. */
  size?: AvatarSize;
  /** Told when the picture has loaded or failed. */
  onLoadingStatusChange?: (status: AvatarLoadingStatus) => void;
};

/** A picture that loads this fast never flashes the fallback first. */
const FALLBACK_DELAY = 200;

/**
 * A person's picture, or their initials where there is none.
 *
 * Written here, not taken from Kobalte's image: that one copies the loading
 * state from signal to signal in effects, which Solid 2 reports in every
 * consumer's console.
 */
export function Avatar(props: AvatarProps): JSX.Element {
  const rest = omit(props, 'src', 'alt', 'fallback', 'size', 'class', 'children', 'onLoadingStatusChange');
  // Both start over when the picture changes.
  const [status, setStatus] = createSignal<AvatarLoadingStatus>(() => (props.src ? 'loading' : 'error'));
  const [waited, setWaited] = createSignal(() => !props.src);

  createEffect(
    () => props.src,
    (src) => {
      if (!src) return;
      // Loaded off the page first, so a broken picture never shows its icon.
      const image = new Image();
      const settle = (next: AvatarLoadingStatus) => () => {
        setStatus(next);
        props.onLoadingStatusChange?.(next);
      };
      image.onload = settle('loaded');
      image.onerror = settle('error');
      image.src = src;
      const timer = setTimeout(() => setWaited(true), FALLBACK_DELAY);
      return () => {
        image.onload = image.onerror = null;
        clearTimeout(timer);
      };
    },
  );

  return (
    <span {...rest} class={['ds-avatar', `ds-avatar--${props.size ?? 'md'}`, props.class]}>
      <Show when={status() === 'loaded'}>
        <img class="ds-avatar__image" src={props.src} alt={props.alt ?? ''} />
      </Show>
      <Show when={status() !== 'loaded' && waited()}>
        <span class="ds-avatar__fallback">{props.fallback}</span>
      </Show>
    </span>
  );
}
