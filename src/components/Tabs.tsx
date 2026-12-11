import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export interface TabItem { id: string | number; label: string; icon?: string; count?: number; presence?: 'available' | 'away' | 'busy' | 'offline'; disabled?: boolean; ariaLabel?: string; tooltipContent?: string; }
export type TabsSelectedItemSet = NowEventHandler<{ value: string; item: TabItem }>;

export interface TabsProps extends BaseComponentProps {
  items: TabItem[];
  selectedItem?: string | number;
  hideLabel?: boolean;
  fixedWidth?: boolean;
  maxWidth?: number;
  hidePadding?: boolean;
  hideDivider?: boolean;
  configAria?: { tablist?: NowAriaAttributes };
  onSelectedItemSet?: TabsSelectedItemSet;
}

export const Tabs = /* @__PURE__ */ createNowComponent<TabsProps>({
  tagName: 'now-tabs',
  eventMap: { onSelectedItemSet: ServiceNowEvents.TABS.SELECTED_ITEM_SET },
});
