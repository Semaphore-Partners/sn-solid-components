import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export type ActivityStreamComposeFieldValueChanged<P = any> = NowEventHandler<P>;
export type ActivityStreamComposePostSucceeded<P = any> = NowEventHandler<P>;
export type ActivityStreamComposePostFailed<P = any> = NowEventHandler<P>;
export type ActivityStreamComposeDirtyStateChanged = NowEventHandler<{ value: boolean }>;

export interface ActivityStreamComposeProps extends BaseComponentProps {
  table?: string;
  sysId?: string;
  onFieldValueChanged?: ActivityStreamComposeFieldValueChanged;
  onJournalEntryPostSucceeded?: ActivityStreamComposePostSucceeded;
  onJournalEntryPostFailed?: ActivityStreamComposePostFailed;
  onDirtyStateChanged?: ActivityStreamComposeDirtyStateChanged;
}

export const ActivityStreamCompose = /* @__PURE__ */ createNowComponent<ActivityStreamComposeProps>({
  tagName: 'now-activity-stream-compose-connected',
  eventMap: {
    onFieldValueChanged: ServiceNowEvents.ACTIVITY_STREAM_COMPOSE.FIELD_VALUE_CHANGED,
    onJournalEntryPostSucceeded: ServiceNowEvents.ACTIVITY_STREAM_COMPOSE.JOURNAL_ENTRY_POST_SUCCEEDED,
    onJournalEntryPostFailed: ServiceNowEvents.ACTIVITY_STREAM_COMPOSE.JOURNAL_ENTRY_POST_FAILED,
    onDirtyStateChanged: ServiceNowEvents.ACTIVITY_STREAM_COMPOSE.DIRTY_STATE_CHANGED,
  },
});
