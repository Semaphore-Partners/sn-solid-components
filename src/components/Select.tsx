import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';
import type { DropdownItem, DropdownSection } from './Dropdown';
import type { InputMessage } from './Input';

export type SelectSelectedItemSet = NowEventHandler<{ value: string | number; item: DropdownItem }>;
export type SelectInvalidSet = NowEventHandler<{ value: boolean }>;
export type SelectSearchTermSet = NowEventHandler<{ value: string }>;
export type SelectListVisible = NowEventHandler<{ content: NodeList }>;
export type SelectListHidden<P = any> = NowEventHandler<P>;

export interface SelectProps extends BaseComponentProps {
  size?: 'sm' | 'md';
  autofocus?: boolean;
  search?: 'none' | 'managed' | 'initial' | 'contains';
  disabled?: boolean;
  helperContent?: string;
  hideRequiredIndicator?: boolean;
  invalid?: boolean;
  manageInvalid?: boolean;
  items: Array<DropdownItem | DropdownSection>;
  itemsListConstrain?: { minHeight?: number; minWidth?: number | 'target'; maxWidth?: number | 'target'; maxHeight?: number; height?: number; width?: number | 'target' };
  configAria?: { trigger?: NowAriaAttributes; panel?: NowAriaAttributes };
  label?: string;
  messages?: InputMessage[];
  optional?: boolean;
  required?: boolean;
  readonly?: boolean;
  selectedItem?: string | number;
  manageSelectedItem?: boolean;
  fieldLayout?: { layout: 'horizontal' | 'vertical'; columns: string[] };
  landmark?: boolean;
  wrapLabel?: boolean;
  color?: string;
  onListVisible?: SelectListVisible;
  onListHidden?: SelectListHidden;
  onInvalidSet?: SelectInvalidSet;
  onSelectedItemSet?: SelectSelectedItemSet;
  onSearchTermSet?: SelectSearchTermSet;
}

export const Select = /* @__PURE__ */ createNowComponent<SelectProps>({
  tagName: 'now-select',
  eventMap: {
    onSelectedItemSet: ServiceNowEvents.SELECT.SELECTED_ITEM_SET,
    onInvalidSet: ServiceNowEvents.SELECT.INVALID_SET,
    onListVisible: ServiceNowEvents.SELECT.LIST_VISIBLE,
    onListHidden: ServiceNowEvents.SELECT.LIST_HIDDEN,
    onSearchTermSet: ServiceNowEvents.SELECT.SEARCH_TERM_SET,
  },
});
