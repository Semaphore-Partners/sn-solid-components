import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';

export type SeparatorProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** Default `"horizontal"`. */
  orientation?: 'horizontal' | 'vertical';
  /** Purely visual: hidden from assistive technology. */
  decorative?: boolean;
};

/** A rule between two groups of content. */
export function Separator(props: SeparatorProps): JSX.Element {
  const rest = omit(props, 'orientation', 'decorative', 'class');
  const orientation = () => props.orientation ?? 'horizontal';
  return (
    <div
      role={props.decorative ? 'none' : 'separator'}
      // Horizontal is the role's default, so only vertical is announced.
      aria-orientation={!props.decorative && orientation() === 'vertical' ? 'vertical' : undefined}
      data-orientation={orientation()}
      class={['ds-separator', props.class]}
      {...rest}
    />
  );
}
