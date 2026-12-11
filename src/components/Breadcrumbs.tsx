import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export interface BreadcrumbsItem { label: string; href?: string; icon?: string; hideLabel?: boolean; }
export type BreadcrumbsItemClicked = NowEventHandler<BreadcrumbsItem>;

export interface BreadcrumbsProps extends BaseComponentProps {
  items: BreadcrumbsItem[];
  overflow?: 'collapse' | 'truncate-collapse' | 'wrap';
  delimiter?: 'chevron' | 'arrow';
  overflowMenuPosition?: 'start' | 'end';
  onItemClicked?: BreadcrumbsItemClicked;
}

export const Breadcrumbs = /* @__PURE__ */ createNowComponent<BreadcrumbsProps>({
  tagName: 'now-breadcrumbs',
  eventMap: { onItemClicked: ServiceNowEvents.BREADCRUMBS.ITEM_CLICKED },
});
