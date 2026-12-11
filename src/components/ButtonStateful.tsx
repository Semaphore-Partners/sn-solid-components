import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, WithRequired, BaseComponentProps } from '../utils/types';

export type ButtonStatefulSelectedSet = NowEventHandler<{ value: boolean }>;

export interface ButtonStatefulProps extends BaseComponentProps {
  variant?: 'primary' | 'primary-selection' | 'secondary' | 'secondary-selection' | 'tertiary' | 'tertiary-selection';
  selected?: boolean;
  manageSelected?: boolean;
  size?: 'sm' | 'md' | 'lg';
  icon: string;
  highlighted?: boolean;
  highContrast?: boolean;
  hidePadding?: boolean;
  disabled?: boolean;
  active?: boolean;
  configAria?: { button: WithRequired<NowAriaAttributes, 'aria-label'> } | WithRequired<NowAriaAttributes, 'aria-label'>;
  tooltipContent?: string;
  landmark?: boolean;
  onSelectedSet?: ButtonStatefulSelectedSet;
}

export const ButtonStateful = /* @__PURE__ */ createNowComponent<ButtonStatefulProps>({
  tagName: 'now-button-stateful',
  eventMap: { onSelectedSet: ServiceNowEvents.BUTTON_STATEFUL.SELECTED_SET },
});
