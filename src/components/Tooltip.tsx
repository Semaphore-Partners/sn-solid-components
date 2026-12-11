import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export type TooltipOpenedSet = NowEventHandler<{ value: boolean }>;

export interface TooltipProps extends BaseComponentProps {
  targetRef?: HTMLElement | null;
  content?: string;
  opened?: boolean;
  delay?: number | { show: number; hide: number };
  container?: HTMLElement;
  position?: string[];
  offset?: number | number[];
  onOpenedSet?: TooltipOpenedSet;
}

export const Tooltip = /* @__PURE__ */ createNowComponent<TooltipProps>({
  tagName: 'now-tooltip',
  eventMap: { onOpenedSet: ServiceNowEvents.TOOLTIP.OPENED_SET },
});
