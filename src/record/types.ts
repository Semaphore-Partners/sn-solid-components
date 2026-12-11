import type { StoreSetter } from 'solid-js';

// ──── Form State ────

export interface FormInputs {
  sysId: string;
  table: string;
  view: string;
  query: string;
  parentRecordSysId?: string;
  parentTable?: string;
  skipRelatedListFetch: boolean;
  workspaceConfigId: string;
  isReadOnly: boolean;
}

export interface FormData {
  canCreate?: boolean;
  canRead?: boolean;
  config?: any;
  encodedRecord?: any;
  fields?: Record<string, any>;
  isEmailClientEnabled?: boolean;
  isNewRecord?: boolean;
  isValidRecord?: boolean;
  relatedLists?: any[];
  sections?: any[];
  serializedChanges?: any;
  sysId?: string;
  table?: string;
  user?: any;
  view?: string;
  formMessages?: any[];
  isAttachmentUploadDisabled?: boolean;
  isAttachmentEditDisabled?: boolean;
}

export interface FormState {
  inputs: FormInputs;
  formData: FormData;
  gForm: any;
  isLoading: boolean;
  isReloading: boolean;
  isDirty: boolean;
}

export interface FormAPI {
  state: FormState;
  setState: StoreSetter<FormState>;
  setIsDirty: (v: boolean) => void;
  setEffectiveSysId: (id: string) => void;
}

// ──── Email State ────

export interface EmailState {
  composeInfo: any;
  hasTypedContent: boolean;
}

export interface EmailAPI {
  state: EmailState;
  setState: StoreSetter<EmailState>;
}

// ──── Actions State ────

export interface ActionsState {
  [key: string]: any;
}

export interface ActionsAPI {
  state: ActionsState;
  setState: StoreSetter<ActionsState>;
}

// ──── Header State ────

export interface HeaderState {
  [key: string]: any;
}

export interface HeaderAPI {
  state: HeaderState;
  setState: StoreSetter<HeaderState>;
}

// ──── Attachments State ────

export interface AttachmentsState {
  isAttachmentUploadDisabled?: boolean;
  isAttachmentEditDisabled?: boolean;
  isReadOnly?: boolean;
}

export interface AttachmentsAPI {
  state: AttachmentsState;
  setState: StoreSetter<AttachmentsState>;
}

// ──── Domain State ────

export interface DomainState {
  nowDsDomainScope?: any;
  nowDsDomainId?: any;
  nowDsRecordId?: string;
  nowDsRecordTable?: string;
}

export interface DomainAPI {
  state: DomainState;
  setState: StoreSetter<DomainState>;
}

// ──── Activity Stream State ────

export interface ActivityStreamState {
  compose?: any;
  activity?: any;
}

export interface ActivityStreamAPI {
  state: ActivityStreamState;
  setState: StoreSetter<ActivityStreamState>;
}

// ──── Notifications ────

export interface NotificationItem {
  status?: string;
  content?: string;
  icon?: string;
  [key: string]: any;
}

export interface NotificationsAPI {
  items: () => NotificationItem[];
  addNotifications: (items: NotificationItem[]) => void;
  clearNotifications: () => void;
}

// ──── Open Record ────

export interface OpenRecordAPI {
  openRecord: (payload: any) => void;
}

// ──── Full Context ────

export interface RecordContextValue {
  table: string;
  sysId: string;
  isLoading: boolean;
  form: FormAPI;
  email: EmailAPI;
  actions: ActionsAPI;
  header: HeaderAPI;
  attachments: AttachmentsAPI;
  domain: DomainAPI;
  activityStream: ActivityStreamAPI;
  notifications: NotificationsAPI;
  openRecord?: OpenRecordAPI;
}
