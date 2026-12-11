import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export interface ContentTreeItem {
  id: string | number;
  label: string;
  icon?: string;
  open?: boolean;
  disabled?: boolean;
  children?: ContentTreeItem[];
  [key: string]: any;
}

export type ContentTreeItemToggled = NowEventHandler<{ item: ContentTreeItem }>;
export type ContentTreeSelectedItemsSet = NowEventHandler<{ value: Array<string | number> }>;
export type ContentTreeActionClicked = NowEventHandler<{ action: any; item: ContentTreeItem }>;

export interface ContentTreeProps extends BaseComponentProps {
  items: ContentTreeItem[];
  selectedItems?: Array<string | number>;
  manageSelectedItems?: boolean;
  select?: 'none' | 'single' | 'multi';
  actions?: any[];
  enableDragDrop?: boolean;
  configAria?: { tree?: NowAriaAttributes };
  onItemToggled?: ContentTreeItemToggled;
  onSelectedItemsSet?: ContentTreeSelectedItemsSet;
  onActionClicked?: ContentTreeActionClicked;
}

export const ContentTree = /* @__PURE__ */ createNowComponent<ContentTreeProps>({
  tagName: 'now-content-tree',
  eventMap: {
    onItemToggled: ServiceNowEvents.CONTENT_TREE.ITEM_TOGGLED,
    onSelectedItemsSet: ServiceNowEvents.CONTENT_TREE.SELECTED_ITEMS_SET,
    onActionClicked: ServiceNowEvents.CONTENT_TREE.ACTION_CLICKED,
  },
});
