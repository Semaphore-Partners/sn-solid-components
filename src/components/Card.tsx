import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps, NowHeadingLevel } from '../utils/types';

export type CardClicked<P = any> = NowEventHandler<P>;
export type CardSelectedSet<P = any> = NowEventHandler<P>;

export interface CardProps extends BaseComponentProps {
  size?: 'sm' | 'md' | 'lg';
  interaction?: 'none' | 'click' | 'select';
  hideShadow?: boolean;
  selected?: boolean;
  manageSelected?: boolean;
  variant?: 'ai' | 'initial';
  sidebar?: { color: string; variant: 'primary' | 'secondary' | 'tertiary' };
  onClicked?: CardClicked;
  onSelectedSet?: CardSelectedSet;
  configAria?: { button?: NowAriaAttributes; article?: NowAriaAttributes };
}

export const Card = /* @__PURE__ */ createNowComponent<CardProps>({
  tagName: 'now-card',
  eventMap: {
    onClicked: ServiceNowEvents.CARD.CLICKED,
    onSelectedSet: ServiceNowEvents.CARD.SELECTED_SET,
  },
});

// CardActions
export interface CardActionsItem { label: string; icon?: string; variant?: string; disabled?: boolean; clickActionType?: string; tooltipContent?: string; configAria?: NowAriaAttributes; }
export type CardActionsActionClicked = NowEventHandler<{ action: CardActionsItem }>;

export interface CardActionsProps extends BaseComponentProps {
  items: CardActionsItem[];
  onActionClicked?: CardActionsActionClicked;
}

export const CardActions = /* @__PURE__ */ createNowComponent<CardActionsProps>({
  tagName: 'now-card-actions',
  eventMap: { onActionClicked: ServiceNowEvents.CARD_ACTIONS.ACTION_CLICKED },
});

// CardHeader
export interface CardHeaderTagline { label?: string; icon?: string; variant?: 'secondary' | 'tertiary'; }
export interface CardHeaderHeading { label?: string; lines?: 1 | 2; level?: NowHeadingLevel; size?: 'sm' | 'md' | 'lg'; variant?: 'primary' | 'secondary' | 'tertiary'; }
export interface CardHeaderCaption { label?: string; lines?: 1 | 2; size?: 'sm' | 'md'; }
export interface CardHeaderAction { icon?: string; label: string; disabled?: boolean; clickActionType?: string; }
export type CardHeaderActionClicked<P = any> = NowEventHandler<P>;

export interface CardHeaderProps extends BaseComponentProps {
  tagline?: CardHeaderTagline;
  heading: CardHeaderHeading;
  caption?: CardHeaderCaption;
  dropdowns?: any[];
  actions?: CardHeaderAction[];
  actionsOverflowLabel?: string;
  onActionClicked?: CardHeaderActionClicked;
}

export const CardHeader = /* @__PURE__ */ createNowComponent<CardHeaderProps>({
  tagName: 'now-card-header',
  eventMap: { onActionClicked: ServiceNowEvents.CARD_HEADER.ACTION_CLICKED },
});

// CardFooter
export interface CardFooterProps extends BaseComponentProps {
  label?: string | { start?: string; end?: string };
  split?: 'equal' | 'unequal';
}

export const CardFooter = /* @__PURE__ */ createNowComponent<CardFooterProps>({ tagName: 'now-card-footer' });

// CardDivider
export interface CardDividerProps extends BaseComponentProps {
  fullWidth?: boolean;
  blockSpacing?: 'sm' | 'md' | 'lg' | 'none';
}

export const CardDivider = /* @__PURE__ */ createNowComponent<CardDividerProps>({ tagName: 'now-card-divider' });
