import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type CheckboxCheckedSet = NowEventHandler<{ name: string; value: boolean }>;

export interface CheckboxProps extends BaseComponentProps {
  checked?: boolean | 'indeterminate';
  manageChecked?: boolean;
  size?: 'sm' | 'md';
  disabled?: boolean;
  invalid?: boolean;
  manageInvalid?: boolean;
  readonly?: boolean;
  required?: boolean;
  label?: string;
  name?: string;
  value?: 'true' | 'false' | 'indeterminate';
  labelPosition?: 'start' | 'end';
  fullWidth?: boolean;
  onCheckedSet?: CheckboxCheckedSet;
  configAria?: { checkbox: NowAriaAttributes } | NowAriaAttributes;
}

export const Checkbox = /* @__PURE__ */ createNowComponent<CheckboxProps>({
  tagName: 'now-checkbox',
  eventMap: { onCheckedSet: ServiceNowEvents.CHECKBOX.CHECKED_SET },
});
