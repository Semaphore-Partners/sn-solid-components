import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

export interface TemplateMessageProps extends BaseComponentProps {
  illustration?: string;
  heading?: string;
  content?: string;
  actions?: Array<{ label: string; variant?: string; icon?: string }>;
}

export const TemplateMessage = /* @__PURE__ */ createNowComponent<TemplateMessageProps>({ tagName: 'now-template-message' });
