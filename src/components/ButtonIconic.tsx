import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type ButtonIconicClicked<P = any> = NowEventHandler<P>;

export interface ButtonIconicProps extends BaseComponentProps {
  icon?: string;
  variant?: 'primary' | 'secondary' | 'tertiary';
  bare?: boolean;
  size?: 'sm' | 'md' | 'lg';
  highContrast?: boolean;
  disabled?: boolean;
  active?: boolean;
  hidePadding?: boolean;
  configAria?: NowAriaAttributes;
  tooltipContent?: string;
  landmark?: boolean;
  animatedIcon?: string;
  onClicked?: ButtonIconicClicked;
}

export const ButtonIconic = /* @__PURE__ */ createNowComponent<ButtonIconicProps>({
  tagName: 'now-button-iconic',
  eventMap: { onClicked: ServiceNowEvents.BUTTON_ICONIC.CLICKED },
});
