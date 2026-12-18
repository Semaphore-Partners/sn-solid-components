import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';

export type BadgeTone = 'neutral' | 'accent' | 'positive' | 'negative' | 'caution' | 'outline';
export type BadgeSize = 'xs' | 'sm' | 'md' | 'lg';

export type BadgeProps = JSX.HTMLAttributes<HTMLSpanElement> & {
  /** Colour by meaning. Default `"neutral"`. */
  tone?: BadgeTone;
  /** Default `"sm"`. */
  size?: BadgeSize;
  /** Show a dot before the content. */
  dot?: boolean;
};

const visuallyHidden: JSX.CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: 0,
  overflow: 'hidden',
  'clip-path': 'inset(50%)',
  'white-space': 'nowrap',
  border: 0,
};

/**
 * A short status label. `aria-label` on a span with no role is ignored by
 * screen readers, so when one is given without a `role` it is rendered as
 * hidden text and the visible content is hidden from them.
 */
export function Badge(props: BadgeProps): JSX.Element {
  const rest = omit(props, 'tone', 'size', 'dot', 'class', 'children', 'aria-label');
  const hiddenLabel = () => (props['aria-label'] && !props.role ? props['aria-label'] : undefined);
  return (
    <span
      class={['ds-badge', `ds-badge--${props.tone ?? 'neutral'}`, `ds-badge--${props.size ?? 'sm'}`, props.class]}
      aria-label={hiddenLabel() ? undefined : props['aria-label']}
      {...rest}
    >
      <Show when={props.dot}>
        <span class="ds-badge__dot" aria-hidden="true" />
      </Show>
      <Show when={hiddenLabel()} fallback={props.children}>
        {(label) => (
          <>
            <span aria-hidden="true">{props.children}</span>
            <span class="ds-badge__sr-label" style={visuallyHidden}>
              {label()}
            </span>
          </>
        )}
      </Show>
    </span>
  );
}
