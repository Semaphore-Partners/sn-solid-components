import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import * as KPopover from '@kobalte/core/popover';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';
import { UNNAMED_CLOSE } from './Dialog';
import { radixOrigin, sideOf } from './popper';

export type PopoverProps = KPopover.PopoverRootProps;

/** A panel anchored to its trigger. `placement` and `gutter` (default 6px) say where. */
export function Popover(props: PopoverProps): JSX.Element {
  return <KPopover.Root gutter={6} translations={UNNAMED_CLOSE} {...props} />;
}

export const PopoverTrigger = KPopover.Trigger;
export const PopoverClose = KPopover.CloseButton;
/** Something other than the trigger for the panel to sit against. */
export const PopoverAnchor = KPopover.Anchor;

export type PopoverContentProps = PolymorphicProps<
  'div',
  KPopover.PopoverContentProps<'div'> & {
    /** Leave off the arrow that points at the trigger. */
    hideArrow?: boolean;
  }
>;

export function PopoverContent(props: PopoverContentProps): JSX.Element {
  const mount = usePortalMount();
  const rest = omit(props, 'class', 'children', 'hideArrow', 'style');
  const state = () => (KPopover.usePopoverContext().isOpen() ? 'open' : 'closed');
  return (
    <KPopover.Portal mount={mount()}>
      <KPopover.Content
        {...rest}
        class={['ds-panel', 'ds-popover-content', props.class]}
        data-state={state()}
        data-side={sideOf()}
        style={{
          ...radixOrigin('popover'),
          '--radix-popover-content-available-height': 'var(--kb-popper-content-available-height)',
        }}
      >
        {props.children}
        <Show when={!props.hideArrow}>
          <KPopover.Arrow class="ds-popper-arrow" size={10} />
        </Show>
      </KPopover.Content>
    </KPopover.Portal>
  );
}

export function PopoverHeader(props: JSX.HTMLAttributes<HTMLDivElement>): JSX.Element {
  return <div {...omit(props, 'class')} class={['ds-popover-header', props.class]} />;
}
