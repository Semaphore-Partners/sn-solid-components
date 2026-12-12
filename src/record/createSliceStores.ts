import { createStore } from 'solid-js/store';
import { createSignal } from 'solid-js';
import type {
  EmailAPI, EmailState,
  ActionsAPI, ActionsState,
  HeaderAPI, HeaderState,
  AttachmentsAPI, AttachmentsState,
  DomainAPI, DomainState,
  ActivityStreamAPI, ActivityStreamState,
  NotificationsAPI, NotificationItem,
  OpenRecordAPI,
} from './types';

/**
 * Each of these factory functions creates a reactive store slice.
 *
 * In React, these were all built on useBaseAPI (which was useState + event emitter).
 * In Solid, they're just createStore — the store itself IS the reactive primitive.
 * No memoization, no event emitter plumbing needed.
 */

export function createEmailState(): EmailAPI {
  const [state, setState] = createStore<EmailState>({
    composeInfo: null,
    hasTypedContent: false,
  });
  return { state, setState };
}

export function createActionsState(): ActionsAPI {
  const [state, setState] = createStore<ActionsState>({});
  return { state, setState };
}

export function createHeaderState(): HeaderAPI {
  const [state, setState] = createStore<HeaderState>({});
  return { state, setState };
}

export function createAttachmentsState(): AttachmentsAPI {
  const [state, setState] = createStore<AttachmentsState>({});
  return { state, setState };
}

export function createDomainState(): DomainAPI {
  const [state, setState] = createStore<DomainState>({});
  return { state, setState };
}

export function createActivityStreamState(): ActivityStreamAPI {
  const [state, setState] = createStore<ActivityStreamState>({});
  return { state, setState };
}

export function createNotificationsState(): NotificationsAPI {
  const [items, setItems] = createSignal<NotificationItem[]>([]);

  return {
    items,
    addNotifications: (newItems: NotificationItem[]) => {
      setItems((prev) => [...prev, ...newItems]);
    },
    clearNotifications: () => setItems([]),
  };
}

/** `onOpenRecord` is an accessor so the current handler prop is read when a record is opened. */
export function createOpenRecordState(onOpenRecord: () => ((payload: any) => void) | undefined): OpenRecordAPI {
  return {
    openRecord: (payload: any) => {
      onOpenRecord()?.(payload);
    },
  };
}
