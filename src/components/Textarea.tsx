import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';
import type { InputMessage } from './Input';

export type TextareaValueSet = NowEventHandler<{ name: string; value: string }>;
export type TextareaInvalidSet = NowEventHandler<{ name: string; value: boolean }>;
export type TextareaInput = NowEventHandler<{ name: string; data: string; fieldValue: string; fieldElement: HTMLElement }>;

export interface TextareaProps extends BaseComponentProps {
  autofocus?: boolean;
  disabled?: boolean;
  helperContent?: string;
  hideRequiredIndicator?: boolean;
  invalid?: boolean;
  manageInvalid?: boolean;
  label?: string;
  maxlength?: number;
  messages?: InputMessage[];
  minlength?: number;
  name?: string;
  optional?: boolean;
  placeholder?: string;
  readonly?: boolean;
  required?: boolean;
  resize?: 'both' | 'none' | 'vertical' | 'horizontal';
  rows?: number;
  autoResize?: boolean;
  size?: 'sm' | 'md';
  value?: string;
  manageValue?: boolean;
  showCounter?: boolean;
  fieldLayout?: { layout: 'horizontal' | 'vertical'; columns: string[] };
  landmark?: boolean;
  wrapLabel?: boolean;
  onValueSet?: TextareaValueSet;
  onInvalidSet?: TextareaInvalidSet;
  onInput?: TextareaInput;
  configAria?: { textarea: NowAriaAttributes };
}

export const Textarea = /* @__PURE__ */ createNowComponent<TextareaProps>({
  tagName: 'now-textarea',
  eventMap: {
    onValueSet: ServiceNowEvents.TEXTAREA.VALUE_SET,
    onInvalidSet: ServiceNowEvents.TEXTAREA.INVALID_SET,
    onInput: ServiceNowEvents.TEXTAREA.INPUT,
  },
});
