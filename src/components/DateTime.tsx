import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';
import type { InputMessage } from './Input';

export type DateTimeValueSet = NowEventHandler<{ name: string; value: string }>;
export type DateTimeInvalidSet = NowEventHandler<{ name: string; value: boolean }>;

export interface DateTimeProps extends BaseComponentProps {
  type?: 'date' | 'time' | 'datetime' | 'week' | 'date-range';
  calendarType?: 'gregorian' | 'islamic-umalqura' | 'hebrew' | 'chinese' | 'ethiopic' | 'coptic' | 'persian' | 'indian' | 'japanese' | 'buddhist';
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
  min?: string;
  max?: string;
  step?: number;
  use24HourClock?: boolean;
  showSeconds?: boolean;
  fieldLayout?: { layout: 'horizontal' | 'vertical'; columns: string[] };
  landmark?: boolean;
  wrapLabel?: boolean;
  configAria?: { input?: NowAriaAttributes };
  onValueSet?: DateTimeValueSet;
  onInvalidSet?: DateTimeInvalidSet;
}

export const DateTime = /* @__PURE__ */ createNowComponent<DateTimeProps>({
  tagName: 'now-datetime',
  eventMap: {
    onValueSet: ServiceNowEvents.DATETIME.VALUE_SET,
    onInvalidSet: ServiceNowEvents.DATETIME.INVALID_SET,
  },
});
