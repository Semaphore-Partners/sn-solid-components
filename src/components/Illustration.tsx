import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

export interface IllustrationProps extends BaseComponentProps {
  name: string;
  size?: 'auto' | 'sm' | 'md' | 'lg' | 'xl';
  alt?: string;
}

export const Illustration = /* @__PURE__ */ createNowComponent<IllustrationProps>({ tagName: 'now-illustration' });
