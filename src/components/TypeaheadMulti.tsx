import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';
import type { DropdownItem, DropdownSection } from './Dropdown';
import type { InputMessage } from './Input';

/**
 * A selected chip. The element validates these against the full item schema —
 * a bare id is rejected and the resulting now-pill renders without a label.
 */
export type TypeaheadMultiSelectedItem = DropdownItem & { tooltipContent?: string };

export type TypeaheadMultiSelectedItemsSet = NowEventHandler<{ value: TypeaheadMultiSelectedItem[] }>;
export type TypeaheadMultiInvalidSet = NowEventHandler<{ value: boolean }>;
export type TypeaheadMultiInput = NowEventHandler<{ value: string }>;

export interface TypeaheadMultiProps extends BaseComponentProps {
  items: Array<DropdownItem | DropdownSection>;
  selectedItems?: TypeaheadMultiSelectedItem[];
  manageSelectedItems?: boolean;
  search?: 'managed' | 'initial' | 'contains';
  size?: 'sm' | 'md';
  disabled?: boolean;
  invalid?: boolean;
  manageInvalid?: boolean;
  label?: string;
  name?: string;
  placeholder?: string;
  required?: boolean;
  optional?: boolean;
  readonly?: boolean;
  helperContent?: string;
  hideRequiredIndicator?: boolean;
  messages?: InputMessage[];
  configAria?: { input?: NowAriaAttributes; panel?: NowAriaAttributes };
  fieldLayout?: { layout: 'horizontal' | 'vertical'; columns: string[] };
  landmark?: boolean;
  wrapLabel?: boolean;
  onSelectedItemsSet?: TypeaheadMultiSelectedItemsSet;
  onInvalidSet?: TypeaheadMultiInvalidSet;
  onInput?: TypeaheadMultiInput;
}

export const TypeaheadMulti = /* @__PURE__ */ createNowComponent<TypeaheadMultiProps>({
  tagName: 'now-typeahead-multi',
  eventMap: {
    onSelectedItemsSet: ServiceNowEvents.TYPEAHEAD_MULTI.SELECTED_ITEMS_SET,
    onInvalidSet: ServiceNowEvents.TYPEAHEAD_MULTI.INVALID_SET,
    onInput: ServiceNowEvents.TYPEAHEAD_MULTI.INPUT,
  },
});
