import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';
import type { DropdownItem, DropdownSection } from './Dropdown';
import type { InputMessage } from './Input';

export type TypeaheadSelectedItemSet = NowEventHandler<{ value: string | number; item: DropdownItem }>;
export type TypeaheadInvalidSet = NowEventHandler<{ value: boolean }>;
export type TypeaheadInput = NowEventHandler<{ value: string }>;
export type TypeaheadValueSet = NowEventHandler<{ value: string }>;

export interface TypeaheadProps extends BaseComponentProps {
  items: Array<DropdownItem | DropdownSection>;
  selectedItem?: string | number;
  manageSelectedItem?: boolean;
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
  value?: string;
  manageValue?: boolean;
  configAria?: { input?: NowAriaAttributes; panel?: NowAriaAttributes };
  fieldLayout?: { layout: 'horizontal' | 'vertical'; columns: string[] };
  landmark?: boolean;
  wrapLabel?: boolean;
  onSelectedItemSet?: TypeaheadSelectedItemSet;
  onInvalidSet?: TypeaheadInvalidSet;
  onInput?: TypeaheadInput;
  onValueSet?: TypeaheadValueSet;
}

export const Typeahead = /* @__PURE__ */ createNowComponent<TypeaheadProps>({
  tagName: 'now-typeahead',
  eventMap: {
    onSelectedItemSet: ServiceNowEvents.TYPEAHEAD.SELECTED_ITEM_SET,
    onInvalidSet: ServiceNowEvents.TYPEAHEAD.INVALID_SET,
    onInput: ServiceNowEvents.TYPEAHEAD.INPUT,
    onValueSet: ServiceNowEvents.TYPEAHEAD.VALUE_SET,
  },
});
