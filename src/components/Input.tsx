import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type InputMessage = { status: 'critical' | 'warning' | 'positive' | 'info' | 'suggestion'; content: string; icon: string };
export type InputValueSet = NowEventHandler<{ name: string; value: string }>;
export type InputInvalidSet = NowEventHandler<{ name: string; value: boolean; fieldValue: string; type: string; fromHandleBlur: boolean }>;
export type InputInput = NowEventHandler<{ name: string; data: string; fieldValue: string; fieldElement: HTMLElement }>;
export type InputEnterKeydown = NowEventHandler<{ name: string; fieldValue: string }>;
export type InputSelectionChanged = NowEventHandler<{ name: string; selection: string; selectionStart: number; selectionEnd: number; fieldValue: string; fieldElement: HTMLElement }>;

export interface InputProps extends BaseComponentProps {
  align?: 'start' | 'center' | 'end';
  autofocus?: boolean;
  color?: 'initial' | 'critical' | 'high' | 'warning' | 'moderate' | 'positive' | 'info' | 'low' | 'blue' | 'brown' | 'gray' | 'green' | 'green-yellow' | 'magenta' | 'orange' | 'pink' | 'purple' | 'teal' | 'yellow';
  disabled?: boolean;
  enableCaretSlot?: boolean;
  helperContent?: string;
  hideRequiredIndicator?: boolean;
  invalid?: boolean;
  manageInvalid?: boolean;
  label?: string;
  max?: number;
  maxlength?: number;
  messages?: InputMessage[];
  min?: number;
  minlength?: number;
  multiple?: boolean;
  name?: string;
  optional?: boolean;
  pattern?: string;
  placeholder?: string;
  readonly?: boolean;
  required?: boolean;
  size?: 'sm' | 'md';
  step?: number | 'any';
  type?: 'email' | 'ip' | 'number' | 'text';
  value?: string;
  manageValue?: boolean;
  fieldLayout?: { layout: 'horizontal' | 'vertical'; columns: string[] };
  messagesMode?: 'auto' | 'visual-only' | 'sr-only';
  landmark?: boolean;
  debounceCaretLength?: number;
  wrapLabel?: boolean;
  maskConfig?: { mask: string; definitions: object; maskPlaceholder: string };
  onInvalidSet?: InputInvalidSet;
  onValueSet?: InputValueSet;
  onInput?: InputInput;
  onEnterKeydown?: InputEnterKeydown;
  onSelectionChanged?: InputSelectionChanged;
  configAria?: { input: NowAriaAttributes };
}

export const Input = /* @__PURE__ */ createNowComponent<InputProps>({
  tagName: 'now-input',
  eventMap: {
    onInvalidSet: ServiceNowEvents.INPUT.INVALID_SET,
    onValueSet: ServiceNowEvents.INPUT.VALUE_SET,
    onInput: ServiceNowEvents.INPUT.INPUT,
    onEnterKeydown: ServiceNowEvents.INPUT.ENTER_KEYDOWN,
    onSelectionChanged: ServiceNowEvents.INPUT.SELECTION_CHANGED,
  },
});
