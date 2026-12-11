import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type ButtonClicked<P = any> = NowEventHandler<P>;

export interface ButtonProps extends BaseComponentProps {
  label?: string | number;
  variant?: 'primary' | 'primary-positive' | 'primary-negative' | 'secondary' | 'secondary-positive' | 'secondary-negative' | 'tertiary';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  animatedIcon?: string;
  active?: boolean;
  disabled?: boolean;
  tooltipContent?: string;
  landmark?: boolean;
  onClicked?: ButtonClicked;
  configAria?: NowAriaAttributes;
}

export const Button = /* @__PURE__ */ createNowComponent<ButtonProps>({
  tagName: 'now-button',
  eventMap: {
    onClicked: ServiceNowEvents.BUTTON.CLICKED,
  },
});
