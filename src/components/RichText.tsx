import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

export interface RichTextProps extends BaseComponentProps {
  html: string;
}

export const RichText = /* @__PURE__ */ createNowComponent<RichTextProps>({ tagName: 'now-rich-text' });
