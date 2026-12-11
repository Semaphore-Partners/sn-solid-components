import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';
import type { InputMessage } from './Input';

export type InputUrlValueSet = NowEventHandler<{ name: string; value: string }>;
export type InputUrlInvalidSet = NowEventHandler<{ name: string; value: boolean }>;
export type InputUrlModeChanged = NowEventHandler<{ value: 'edit' | 'display' }>;

export interface InputUrlProps extends BaseComponentProps {
  value?: string;
  manageValue?: boolean;
  size?: 'sm' | 'md';
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  optional?: boolean;
  invalid?: boolean;
  manageInvalid?: boolean;
  label?: string;
  name?: string;
  placeholder?: string;
  helperContent?: string;
  hideRequiredIndicator?: boolean;
  messages?: InputMessage[];
  mode?: 'edit' | 'display';
  manageMode?: boolean;
  fieldLayout?: { layout: 'horizontal' | 'vertical'; columns: string[] };
  landmark?: boolean;
  wrapLabel?: boolean;
  configAria?: { input?: NowAriaAttributes };
  onValueSet?: InputUrlValueSet;
  onInvalidSet?: InputUrlInvalidSet;
  onModeChanged?: InputUrlModeChanged;
}

export const InputUrl = /* @__PURE__ */ createNowComponent<InputUrlProps>({
  tagName: 'now-input-url',
  eventMap: {
    onValueSet: ServiceNowEvents.INPUT_URL.VALUE_SET,
    onInvalidSet: ServiceNowEvents.INPUT_URL.INVALID_SET,
    onModeChanged: ServiceNowEvents.INPUT_URL.MODE_CHANGED,
  },
});
