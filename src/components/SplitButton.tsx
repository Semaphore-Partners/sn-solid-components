import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';
import type { DropdownItem, DropdownSection } from './Dropdown';

export type SplitButtonPrimaryClicked<P = any> = NowEventHandler<P>;
export type SplitButtonItemClicked = NowEventHandler<{ item: DropdownItem }>;

export interface SplitButtonProps extends BaseComponentProps {
  label?: string;
  variant?: 'primary' | 'primary-positive' | 'primary-negative' | 'secondary' | 'secondary-positive' | 'secondary-negative' | 'tertiary';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  disabled?: boolean;
  items: Array<DropdownItem | DropdownSection>;
  tooltipContent?: string;
  configAria?: { trigger?: NowAriaAttributes; panel?: NowAriaAttributes };
  onPrimaryClicked?: SplitButtonPrimaryClicked;
  onItemClicked?: SplitButtonItemClicked;
}

export const SplitButton = /* @__PURE__ */ createNowComponent<SplitButtonProps>({
  tagName: 'now-split-button',
  eventMap: {
    onPrimaryClicked: ServiceNowEvents.SPLIT_BUTTON.PRIMARY_CLICKED,
    onItemClicked: ServiceNowEvents.SPLIT_BUTTON.ITEM_CLICKED,
  },
});
