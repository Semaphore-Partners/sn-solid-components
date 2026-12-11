import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type TextLinkClicked<P = any> = NowEventHandler<P>;

export interface TextLinkProps extends BaseComponentProps {
  label: string;
  href?: string;
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  underlined?: boolean;
  opensWindow?: boolean;
  download?: string | boolean;
  iconStart?: string;
  iconEnd?: string;
  disabled?: boolean;
  configAria?: NowAriaAttributes;
  onClicked?: TextLinkClicked;
}

export const TextLink = /* @__PURE__ */ createNowComponent<TextLinkProps>({
  tagName: 'now-text-link',
  eventMap: { onClicked: ServiceNowEvents.TEXT_LINK.CLICKED },
});
