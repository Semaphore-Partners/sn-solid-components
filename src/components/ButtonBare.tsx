import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type ButtonBareClicked<P = any> = NowEventHandler<P>;

export interface ButtonBareProps extends BaseComponentProps {
  label?: string;
  variant?: 'primary' | 'secondary' | 'tertiary';
  size?: 'sm' | 'md' | 'lg';
  highContrast?: boolean;
  iconStart?: string;
  animatedIconStart?: string;
  iconEnd?: string;
  animatedIconEnd?: string;
  hideBlockPadding?: boolean;
  showInlinePadding?: boolean;
  disabled?: boolean;
  active?: boolean;
  configAria?: NowAriaAttributes;
  landmark?: boolean;
  onClicked?: ButtonBareClicked;
}

export const ButtonBare = /* @__PURE__ */ createNowComponent<ButtonBareProps>({
  tagName: 'now-button-bare',
  eventMap: { onClicked: ServiceNowEvents.BUTTON_BARE.CLICKED },
});
