import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

export interface BadgeProps extends BaseComponentProps {
  variant?: 'primary' | 'secondary';
  color?: 'critical' | 'high' | 'warning' | 'moderate' | 'positive' | 'info' | 'low' | 'magenta' | 'pink' | 'orange' | 'yellow' | 'brown' | 'green' | 'green-yellow' | 'blue' | 'gray' | 'teal' | 'purple';
  size?: 'sm' | 'md' | 'lg';
  value: number;
  character?: string;
  round?: boolean;
}

export const Badge = /* @__PURE__ */ createNowComponent<BadgeProps>({ tagName: 'now-badge' });
