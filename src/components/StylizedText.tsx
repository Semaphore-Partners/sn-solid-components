import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

export interface StylizedTextProps extends BaseComponentProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'tertiary';
  size?: 'sm' | 'md' | 'lg';
  weight?: 'normal' | 'bold';
  align?: 'start' | 'center' | 'end';
  wontWrap?: boolean;
}

export const StylizedText = /* @__PURE__ */ createNowComponent<StylizedTextProps>({ tagName: 'now-stylized-text' });
