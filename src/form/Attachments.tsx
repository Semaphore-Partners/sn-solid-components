import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export type AttachmentsUploadSucceeded<P = any> = NowEventHandler<P>;
export type AttachmentsDeleteSucceeded<P = any> = NowEventHandler<P>;

export interface AttachmentsProps extends BaseComponentProps {
  table?: string;
  sysId?: string;
  isReadOnly?: boolean;
  onUploadSucceeded?: AttachmentsUploadSucceeded;
  onDeleteSucceeded?: AttachmentsDeleteSucceeded;
}

export const Attachments = /* @__PURE__ */ createNowComponent<AttachmentsProps>({
  tagName: 'now-record-common-attachments-connected',
  eventMap: {
    onUploadSucceeded: ServiceNowEvents.ATTACHMENTS.UPLOAD_SUCCEEDED,
    onDeleteSucceeded: ServiceNowEvents.ATTACHMENTS.DELETE_SUCCEEDED,
  },
});
