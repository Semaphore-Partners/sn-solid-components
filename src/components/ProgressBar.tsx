import { createNowComponent } from '../utils/createNowComponent';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export interface ProgressBarProps extends BaseComponentProps {
  label?: string;
  labelPosition?: 'top' | 'bottom';
  pathType?: 'initial' | 'positive' | 'alert' | 'error' | 'inactive' | 'pink' | 'green' | 'orange' | 'gray';
  max?: number;
  value?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  configAria?: NowAriaAttributes | { progressbar: NowAriaAttributes };
}

export const ProgressBar = /* @__PURE__ */ createNowComponent<ProgressBarProps>({ tagName: 'now-progress-bar' });
