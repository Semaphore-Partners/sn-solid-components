import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type HighlightedValueActionClicked<P = any> = NowEventHandler<P>;

export interface HighlightedValueProps extends BaseComponentProps {
  label?: string;
  color?: string;
  variant?: 'primary' | 'secondary';
  icon?: string;
  tooltipContent?: string;
  helperContent?: string;
  interaction?: 'none' | 'click';
  configAria?: NowAriaAttributes;
  onActionClicked?: HighlightedValueActionClicked;
}

export const HighlightedValue = /* @__PURE__ */ createNowComponent<HighlightedValueProps>({
  tagName: 'now-highlighted-value',
  eventMap: { onActionClicked: ServiceNowEvents.HIGHLIGHTED_VALUE.ACTION_CLICKED },
});
