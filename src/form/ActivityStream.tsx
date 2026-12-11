import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export type ActivityStreamEmailActionRequested<P = any> = NowEventHandler<P>;
export type ActivityStreamPreviewRecordRequested<P = any> = NowEventHandler<P>;

export interface ActivityStreamProps extends BaseComponentProps {
  table?: string;
  sysId?: string;
  isReadOnly?: boolean;
  onEmailActionRequested?: ActivityStreamEmailActionRequested;
  onPreviewRecordRequested?: ActivityStreamPreviewRecordRequested;
}

export const ActivityStream = /* @__PURE__ */ createNowComponent<ActivityStreamProps>({
  tagName: 'now-activity-stream-connected',
  eventMap: {
    onEmailActionRequested: ServiceNowEvents.ACTIVITY_STREAM.EMAIL_ACTION_REQUESTED,
    onPreviewRecordRequested: ServiceNowEvents.ACTIVITY_STREAM.PREVIEW_RECORD_REQUESTED,
  },
});
