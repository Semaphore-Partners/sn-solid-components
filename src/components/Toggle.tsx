import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type ToggleCheckedSet = NowEventHandler<{ value: boolean }>;

export interface ToggleProps extends BaseComponentProps {
  label?: string;
  labelPosition?: 'start' | 'end' | 'top' | 'bottom';
  checked?: boolean;
  manageChecked?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  onCheckedSet?: ToggleCheckedSet;
  configAria?: { switch: NowAriaAttributes } | NowAriaAttributes;
}

export const Toggle = /* @__PURE__ */ createNowComponent<ToggleProps>({
  tagName: 'now-toggle',
  eventMap: { onCheckedSet: ServiceNowEvents.TOGGLE.CHECKED_SET },
});
