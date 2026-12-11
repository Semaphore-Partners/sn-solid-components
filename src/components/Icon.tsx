import { createNowComponent } from '../utils/createNowComponent';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export interface IconProps extends BaseComponentProps {
  icon: string;
  supportRtl?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  spin?: boolean;
  configAria?: { icon?: NowAriaAttributes };
}

export const Icon = /* @__PURE__ */ createNowComponent<IconProps>({ tagName: 'now-icon' });
