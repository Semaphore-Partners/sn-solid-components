import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export interface DropdownItem {
  id: string | number;
  label: string;
  sublabel?: string;
  icon?: string;
  count?: number;
  disabled?: boolean;
  checked?: boolean;
  presence?: 'available' | 'busy' | 'away' | 'offline';
  variant?: string;
}

export interface DropdownSection {
  id?: string;
  label?: string;
  items: DropdownItem[];
}

export type DropdownItemClicked = NowEventHandler<{ item: DropdownItem }>;
export type DropdownOpenedSet = NowEventHandler<{ value: boolean }>;
export type DropdownSearchTermSet = NowEventHandler<{ value: string }>;

export interface DropdownProps extends BaseComponentProps {
  items: Array<DropdownItem | DropdownSection>;
  selectedItems?: Array<string | number>;
  select?: 'none' | 'single' | 'multi';
  variant?: 'primary' | 'secondary' | 'tertiary';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  bare?: boolean;
  disabled?: boolean;
  opened?: boolean;
  manageOpened?: boolean;
  search?: 'none' | 'managed' | 'initial' | 'contains';
  placeholder?: string;
  label?: string;
  tooltipContent?: string;
  panelFitProps?: any;
  configAria?: { trigger?: NowAriaAttributes; panel?: NowAriaAttributes };
  onItemClicked?: DropdownItemClicked;
  onOpenedSet?: DropdownOpenedSet;
  onSearchTermSet?: DropdownSearchTermSet;
}

export const Dropdown = /* @__PURE__ */ createNowComponent<DropdownProps>({
  tagName: 'now-dropdown',
  eventMap: {
    onItemClicked: ServiceNowEvents.DROPDOWN.ITEM_CLICKED,
    onOpenedSet: ServiceNowEvents.DROPDOWN.OPENED_SET,
    onSearchTermSet: ServiceNowEvents.DROPDOWN.SEARCH_TERM_SET,
  },
});
