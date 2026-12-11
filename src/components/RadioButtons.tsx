import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';
import type { InputMessage } from './Input';

export interface RadioButtonOption { id: string | number; label?: string; checked?: boolean; readonly?: boolean; disabled?: boolean; }
export type RadioButtonValueSet = NowEventHandler<{ name: string; value: string | number }>;

export interface RadioButtonsProps extends BaseComponentProps {
  disabled?: boolean;
  helperContent?: string;
  hideRequiredIndicator?: boolean;
  invalid?: boolean;
  manageInvalid?: boolean;
  label?: string;
  layout?: 'vertical' | 'horizontal';
  messages?: InputMessage[];
  optional?: boolean;
  options?: RadioButtonOption[];
  name: string;
  readonly?: boolean;
  required?: boolean;
  size?: 'sm' | 'md';
  value?: string | number;
  manageValue?: boolean;
  fieldLayout?: { layout: 'horizontal' | 'vertical'; columns: string[] };
  wrapLabel?: boolean;
  onValueSet?: RadioButtonValueSet;
}

export const RadioButtons = /* @__PURE__ */ createNowComponent<RadioButtonsProps>({
  tagName: 'now-radio-buttons',
  eventMap: { onValueSet: ServiceNowEvents.RADIO_BUTTONS.VALUE_SET },
});
