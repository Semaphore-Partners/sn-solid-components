import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps, NowHeadingLevel } from '../utils/types';
import type { IllustrationName } from './Illustration';

export interface TemplateMessageHeading {
  label?: string;
  level?: NowHeadingLevel;
}

export interface TemplateMessageAction {
  label: string;
  icon?: string;
  variant?: string;
  disabled?: boolean;
  tooltipContent?: string;
  clickActionType?: string;
}

export interface TemplateMessageProps extends BaseComponentProps {
  /** Required by the element, and must be an object — not a bare string. */
  heading: TemplateMessageHeading;
  content?: string;
  illustration?: IllustrationName;
  alignment?: 'vertical-centered' | 'horizontal';
  actions?: TemplateMessageAction[];
}

// The registered element is the empty-state variant; there is no bare
// `now-template-message`.
export const TemplateMessage = /* @__PURE__ */ createNowComponent<TemplateMessageProps>({
  tagName: 'now-template-message-empty-state',
});
