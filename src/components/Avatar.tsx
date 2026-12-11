import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type AvatarClicked<P = any> = NowEventHandler<P>;

export interface AvatarProps extends BaseComponentProps {
  size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  userName?: string;
  imageSrc?: string;
  interaction?: 'link' | 'button' | 'none';
  icon?: string;
  presence?: 'available' | 'busy' | 'away' | 'offline';
  hideTooltip?: boolean;
  tooltipContent?: string;
  landmark?: boolean;
  href?: string;
  opensWindow?: boolean;
  onClicked?: AvatarClicked;
  configAria?: { avatar?: NowAriaAttributes; button?: NowAriaAttributes; link?: NowAriaAttributes };
}

export const Avatar = /* @__PURE__ */ createNowComponent<AvatarProps>({
  tagName: 'now-avatar',
  eventMap: { onClicked: ServiceNowEvents.AVATAR.CLICKED },
});
