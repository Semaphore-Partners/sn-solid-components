import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

export interface RelatedListsProps extends BaseComponentProps {
  table?: string;
  sysId?: string;
}

export const RelatedLists = /* @__PURE__ */ createNowComponent<RelatedListsProps>({
  tagName: 'now-record-related-lists',
});
