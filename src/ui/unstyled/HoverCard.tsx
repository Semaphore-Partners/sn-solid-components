import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import * as KHoverCard from '@kobalte/core/hover-card';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';
import { radixOrigin, sideOf } from './popper';

export type HoverCardProps = KHoverCard.HoverCardRootProps;

/** A preview that opens when a link is hovered. For sighted pointer users only. */
export function HoverCard(props: HoverCardProps): JSX.Element {
  return <KHoverCard.Root gutter={6} {...props} />;
}

export const HoverCardTrigger = KHoverCard.Trigger;

export type HoverCardContentProps = PolymorphicProps<
  'div',
  KHoverCard.HoverCardContentProps<'div'> & {
    /** Leave off the arrow that points at the trigger. */
    hideArrow?: boolean;
  }
>;

export function HoverCardContent(props: HoverCardContentProps): JSX.Element {
  const mount = usePortalMount();
  const rest = omit(props, 'class', 'children', 'hideArrow', 'style');
  const state = () => (KHoverCard.useHoverCardContext().isOpen() ? 'open' : 'closed');
  return (
    <KHoverCard.Portal mount={mount()}>
      <KHoverCard.Content
        {...rest}
        class={['ds-panel', 'ds-hovercard-content', props.class]}
        data-state={state()}
        data-side={sideOf()}
        style={radixOrigin('hovercard')}
      >
        {props.children}
        <Show when={!props.hideArrow}>
          <KHoverCard.Arrow class="ds-popper-arrow" size={10} />
        </Show>
      </KHoverCard.Content>
    </KHoverCard.Portal>
  );
}
