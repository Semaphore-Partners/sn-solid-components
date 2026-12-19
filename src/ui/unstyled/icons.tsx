import type { JSX } from '@solidjs/web';

/**
 * A 15px icon in the current text colour, hidden from assistive technology.
 * `path` is one of `iconPaths`: a component names the icons it draws, so a
 * page that draws a checkbox does not carry the list's.
 */
export function Icon(props: { path: string; size?: number; class?: string }): JSX.Element {
  return (
    <svg
      class={props.class}
      width={props.size ?? 15}
      height={props.size ?? 15}
      viewBox="0 0 15 15"
      fill="none"
      aria-hidden="true"
    >
      <path d={props.path} fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" />
    </svg>
  );
}
