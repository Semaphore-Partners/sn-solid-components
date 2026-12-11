import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export interface AccordionTriggerIcon {
  type?: 'chevron' | 'plus-minus';
  position?: 'start' | 'end';
  size?: 'sm' | 'md';
}

export interface AccordionProps extends BaseComponentProps {
  expandSingle?: boolean;
  headingLevel: 1 | 2 | 3 | 4 | 5 | 6;
  triggerIcon?: AccordionTriggerIcon;
  hideDividers?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const Accordion = /* @__PURE__ */ createNowComponent<AccordionProps>({
  tagName: 'now-accordion',
});

// AccordionItem
export interface AccordionItemHeader { label: string; variant?: 'primary' | 'secondary'; size?: 'sm' | 'md' | 'lg'; weight?: 'normal' | 'bold'; }
export interface AccordionItemCaption { label: string; variant?: 'primary' | 'secondary'; style?: 'normal' | 'italic'; }
export type AccordionItemExpandedSet = NowEventHandler<{ value: boolean; componentId: string }>;

export interface AccordionItemProps extends BaseComponentProps {
  header: string | AccordionItemHeader;
  caption?: string | AccordionItemCaption;
  disabled?: boolean;
  expanded?: boolean;
  configAria?: { button?: NowAriaAttributes };
  onExpandedSet?: AccordionItemExpandedSet;
}

export const AccordionItem = /* @__PURE__ */ createNowComponent<AccordionItemProps>({
  tagName: 'now-accordion-item',
  eventMap: { onExpandedSet: ServiceNowEvents.ACCORDION_ITEM.EXPANDED_SET },
});
