import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export type RecordListRowClicked<P = any> = NowEventHandler<P>;
export type RecordListQuerySet = NowEventHandler<{ query: string }>;

export interface RecordListConnectedProps extends BaseComponentProps {
  table: string;
  query?: string;
  fields?: string[];
  columns?: Array<{ field: string; label?: string; sortable?: boolean }>;
  limit?: number;
  offset?: number;
  sortField?: string;
  sortDir?: 'asc' | 'desc';
  selectable?: boolean;
  selectedRows?: string[];
  hideHeader?: boolean;
  hidePagination?: boolean;
  onRowClicked?: RecordListRowClicked;
  onQuerySet?: RecordListQuerySet;
}

export const RecordListConnected = /* @__PURE__ */ createNowComponent<RecordListConnectedProps>({
  tagName: 'now-record-list-connected',
  eventMap: {
    onRowClicked: ServiceNowEvents.RECORD_LIST.ROW_CLICKED,
    onQuerySet: ServiceNowEvents.RECORD_LIST.QUERY_SET,
  },
});
