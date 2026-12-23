import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import * as KTooltip from '@kobalte/core/tooltip';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';
import { radixOrigin, sideOf } from './popper';

export type TooltipProps = KTooltip.TooltipRootProps;

/**
 * A short label that appears on hover or focus. `placement` (default
 * `"top"`) and `gutter` (default 6px) say where; `openDelay` how soon.
 */
export function Tooltip(props: TooltipProps): JSX.Element {
  return <KTooltip.Root placement="top" gutter={6} {...props} />;
}

/** What the tooltip describes. */
export const TooltipTrigger = KTooltip.Trigger;

export type TooltipContentProps = PolymorphicProps<
  'div',
  KTooltip.TooltipContentProps<'div'> & {
    /** Leave off the arrow that points at the trigger. */
    hideArrow?: boolean;
  }
>;

export function TooltipContent(props: TooltipContentProps): JSX.Element {
  const mount = usePortalMount();
  const rest = omit(props, 'class', 'children', 'hideArrow', 'style');
  const state = () => (KTooltip.useTooltipContext().isOpen() ? 'delayed-open' : 'closed');
  return (
    <KTooltip.Portal mount={mount()}>
      <KTooltip.Content
        {...rest}
        class={['ds-panel', 'ds-tooltip-content', props.class]}
        data-state={state()}
        data-side={sideOf()}
        style={radixOrigin('tooltip')}
      >
        {props.children}
        <Show when={!props.hideArrow}>
          <KTooltip.Arrow class="ds-tooltip-arrow" size={10} />
        </Show>
      </KTooltip.Content>
    </KTooltip.Portal>
  );
}
