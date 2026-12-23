import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';

export type ScrollAreaProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** A class for the scrolling element inside. */
  viewportClass?: JSX.HTMLAttributes<HTMLDivElement>['class'];
};

/**
 * A box whose content scrolls. Give it a height. It scrolls with the
 * browser's own scrollbars, thinned; ServiceNow's draws its own.
 */
export function ScrollArea(props: ScrollAreaProps): JSX.Element {
  return (
    <div {...omit(props, 'class', 'viewportClass', 'children')} class={['ds-scroll-root', props.class]}>
      <div
        class={['ds-scroll-viewport', props.viewportClass]}
        style={{ overflow: 'auto', height: '100%', 'scrollbar-width': 'thin' }}
        tabindex={0}
      >
        {props.children}
      </div>
    </div>
  );
}
