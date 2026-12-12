import { type ParentComponent, createEffect, onSettled } from 'solid-js';
import { Dynamic } from '@solidjs/web';
import { ServiceNowEvents } from '../events';
import { useRecord } from './RecordContext';
import type { NowEventHandler } from '../events';

export interface FormDataConnectedProps {
  onFetchStarted?: NowEventHandler;
  onFetchSuccess?: NowEventHandler;
  onFormSubmitCompleted?: NowEventHandler;
  onAddNotifications?: NowEventHandler;
  onClearNotifications?: NowEventHandler;
  onPreviewRecord?: NowEventHandler;
  onScreenStatusChanged?: NowEventHandler;
  onWrappedAction?: NowEventHandler;
}

/**
 * Bridge between the <sn-form-data-connected-react> web component and Solid stores.
 *
 * This is the core event bridge — it listens to SN custom events on the web component
 * and dispatches updates into the appropriate reactive stores.
 *
 * Solid 2 removed the `prop:`/`on:` spread namespaces, so the bridge works
 * imperatively: listeners are attached in onSettled (owned scope, with cleanup)
 * using exact SN event-name strings, and input properties are assigned via a
 * split createEffect that re-applies whenever the form inputs store changes.
 * `children` render inside the element, as the SN runtime requires.
 *
 * The component function runs ONCE. Event handlers read from stores at dispatch time.
 */
export const FormDataConnected: ParentComponent<FormDataConnectedProps> = (props) => {
  const record = useRecord();

  function makeEvent(type: string, payload: any): CustomEvent {
    return new CustomEvent(type, { detail: { type, payload } });
  }

  /**
   * Handle the main output property changed event from the CSDB.
   * This is where form data, actions, header, activity stream, etc. all come through.
   */
  function handleOutputChanged(e: Event) {
    e.stopPropagation();
    const payload = (e as CustomEvent).detail?.payload ?? {};

    const {
      nowRecordFormBlob,
      nowRecordCommonUiactionbar,
      nowRecordCommonHeader,
      nowActivityStreamComposeConnected,
      nowActivityStreamConnected,
      nowRecordCommonAttachmentsConnected,
      nowDsDomainScope,
      nowDsDomainId,
      __clientScriptApi,
    } = payload;

    // Update form data store
    if (nowRecordFormBlob) {
      const blob = record.form.state.inputs.isReadOnly
        ? {
            ...nowRecordFormBlob,
            fields: nowRecordFormBlob.fields
              ? Object.fromEntries(
                  Object.entries(nowRecordFormBlob.fields).map(([key, field]: [string, any]) => [
                    key,
                    { ...field, declarativeUiActions: undefined },
                  ])
                )
              : undefined,
          }
        : nowRecordFormBlob;
      record.form.setState((s) => {
        s.formData = blob;
      });
    }

    if (__clientScriptApi) {
      record.form.setState((s) => {
        s.gForm = __clientScriptApi;
      });
    }

    // Update other stores
    if (nowRecordCommonUiactionbar !== undefined) {
      record.actions.setState((s) => {
        Object.assign(s, nowRecordCommonUiactionbar);
      });
    }
    if (nowRecordCommonHeader !== undefined) {
      record.header.setState((s) => {
        Object.assign(s, nowRecordCommonHeader);
      });
    }
    if (nowActivityStreamComposeConnected !== undefined || nowActivityStreamConnected !== undefined) {
      record.activityStream.setState((s) => {
        s.compose = nowActivityStreamComposeConnected;
        s.activity = nowActivityStreamConnected;
      });
    }
    if (nowRecordCommonAttachmentsConnected !== undefined || nowRecordFormBlob !== undefined) {
      record.attachments.setState((s) => {
        s.isAttachmentUploadDisabled = nowRecordFormBlob?.isAttachmentUploadDisabled;
        s.isAttachmentEditDisabled = nowRecordFormBlob?.isAttachmentEditDisabled;
        s.isReadOnly = nowRecordCommonAttachmentsConnected?.isReadOnly;
      });
    }
    if (nowDsDomainId !== undefined || nowDsDomainScope !== undefined) {
      const nowDsRecordId = record.sysId;
      const nowDsRecordTable = record.table;
      record.domain.setState((s) => {
        s.nowDsDomainScope = nowDsDomainScope;
        s.nowDsDomainId = nowDsDomainId;
        s.nowDsRecordId = nowDsRecordId;
        s.nowDsRecordTable = nowDsRecordTable;
      });
    }
  }

  function handleStateChanged(e: Event) {
    e.stopPropagation();
    const payload = (e as CustomEvent).detail?.payload ?? {};
    if (payload.isLoading !== undefined) {
      record.form.setState((s) => {
        s.isLoading = payload.isLoading;
      });
    }
    if (payload.formMessages) {
      record.form.setState((s) => {
        s.formData.formMessages = payload.formMessages;
      });
    }
  }

  function handleScreenStatusChanged(e: Event) {
    e.stopPropagation();
    const payload = (e as CustomEvent).detail?.payload ?? {};
    if (payload.status === 'inserted') {
      record.form.setEffectiveSysId(payload.screenParams?.sysId);
    }
    record.form.setIsDirty(payload.isDirty);
    props.onScreenStatusChanged?.(payload, makeEvent(ServiceNowEvents.FORM_CONTEXT.SCREEN_STATUS_CHANGED, payload));
  }

  function handleAddNotifications(e: Event) {
    e.stopPropagation();
    const payload = (e as CustomEvent).detail?.payload ?? {};
    if (props.onAddNotifications) {
      props.onAddNotifications(payload, makeEvent(ServiceNowEvents.FORM_CONTEXT.ADD_NOTIFICATIONS, payload));
    } else {
      const newItems = payload.items || payload.notifications || [];
      if (newItems.length) record.notifications.addNotifications(newItems);
    }
  }

  function handleClearNotifications(e: Event) {
    e.stopPropagation();
    if (props.onClearNotifications) {
      const payload = (e as CustomEvent).detail?.payload ?? {};
      props.onClearNotifications(payload, makeEvent(ServiceNowEvents.FORM_CONTEXT.CLEAR_NOTIFICATIONS, payload));
    } else {
      record.notifications.clearNotifications();
    }
  }

  function handlePreviewRecord(e: Event) {
    e.stopPropagation();
    const payload = (e as CustomEvent).detail?.payload ?? {};
    const { sys_id, sysId, table } = payload;
    const targetSysId = sys_id !== undefined ? sys_id : sysId;
    const isNewRecord = targetSysId === '-1';
    const newPayload = {
      ...payload,
      fields: { sysId: targetSysId, table },
      params: {
        ...(payload.params || {}),
        ...(isNewRecord ? { parentTable: payload.parent_table || record.form.state.inputs.table, parentSysId: payload.parent_sys_id || record.form.state.inputs.sysId } : {}),
        isNewRecord,
      },
      sysId: targetSysId,
      table,
    };
    if (props.onPreviewRecord) {
      props.onPreviewRecord(newPayload, makeEvent(ServiceNowEvents.FORM_CONTEXT.OPEN_RECORD, newPayload));
    } else {
      record.openRecord?.openRecord(newPayload);
    }
  }

  // `handler` is an accessor: the prop is read when the event arrives, so a
  // handler passed or swapped after mount is the one that gets called.
  function forwardEvent(handler: () => NowEventHandler | undefined, contextEventName: string) {
    return (e: Event) => {
      e.stopPropagation();
      const fn = handler();
      if (fn) {
        const payload = (e as CustomEvent).detail?.payload ?? {};
        fn(payload, makeEvent(contextEventName, payload));
      }
    };
  }

  const inputs = () => record.form.state.inputs;

  // Exact SN event-name strings → stable handler functions. Handlers read
  // props/stores at dispatch time, so nothing here ever needs rebinding.
  const eventBindings: Array<[string, (e: Event) => void]> = [
    [ServiceNowEvents.FORM_CSDB.CSDB_OUTPUT_PROP_CHANGED, handleOutputChanged],
    [ServiceNowEvents.FORM_CSDB.CSDB_STATE_CHANGED, handleStateChanged],
    [ServiceNowEvents.FORM_CSDB.SCREEN_STATUS_CHANGED, handleScreenStatusChanged],
    [ServiceNowEvents.FORM_CSDB.ADD_NOTIFICATIONS, handleAddNotifications],
    [ServiceNowEvents.FORM_CSDB.CLEAR_NOTIFICATIONS, handleClearNotifications],
    [ServiceNowEvents.FORM_CSDB.PREVIEW_RECORD, handlePreviewRecord],
    [ServiceNowEvents.FORM_CSDB.PREVIEW_RECORD_INTERNAL, handlePreviewRecord],
    [ServiceNowEvents.FORM_CSDB.ITEM_SELECTED, handlePreviewRecord],
    [ServiceNowEvents.FORM_CSDB.WRAPPED_ACTION, forwardEvent(() => props.onWrappedAction, ServiceNowEvents.FORM_CONTEXT.WRAPPED_ACTION)],
    [ServiceNowEvents.FORM_CSDB.FETCH_STARTED, forwardEvent(() => props.onFetchStarted, ServiceNowEvents.FORM_CONTEXT.FORM_FETCH_STARTED)],
    [ServiceNowEvents.FORM_CSDB.FETCH_SUCCESS, forwardEvent(() => props.onFetchSuccess, ServiceNowEvents.FORM_CONTEXT.FORM_FETCH_SUCCESS)],
    [ServiceNowEvents.FORM_CSDB.FORM_SUBMIT_COMPLETED, forwardEvent(() => props.onFormSubmitCompleted, ServiceNowEvents.FORM_CONTEXT.FORM_SUBMIT_COMPLETED)],
  ];

  // Input bindings — the properties the CSDB element consumes, derived from
  // the form inputs store.
  const readInputProps = (): Record<string, unknown> => ({
    table: inputs().table,
    sysId: inputs().sysId,
    view: inputs().view,
    views: inputs().view,
    parentRecordSysId: inputs().parentRecordSysId,
    parentTable: inputs().parentTable,
    query: inputs().query,
    workspaceConfigId: inputs().workspaceConfigId,
    readOnlyForm: inputs().isReadOnly,
    skipRelatedListEval: inputs().skipRelatedListFetch || false,
    formParams: { parentRecordSysId: inputs().parentRecordSysId, parentTable: inputs().parentTable },
  });

  let el: (HTMLElement & Record<string, any>) | undefined;

  const assignProps = (
    target: HTMLElement & Record<string, any>,
    values: Record<string, unknown>,
    prev?: Record<string, unknown>
  ) => {
    for (const [key, value] of Object.entries(values)) {
      if (!prev || prev[key] !== value) target[key] = value;
    }
  };

  createEffect(readInputProps, (values, prev) => {
    if (el) assignProps(el, values, prev);
  });

  onSettled(() => {
    const target = el;
    if (!target) return;
    for (const [eventName, listener] of eventBindings) target.addEventListener(eventName, listener);
    return () => {
      for (const [eventName, listener] of eventBindings) target.removeEventListener(eventName, listener);
    };
  });

  const setRef = (nextEl: HTMLElement) => {
    el = nextEl as HTMLElement & Record<string, any>;
    // The ref's apply phase is unowned and untracked; the effect above owns
    // the subscription.
    assignProps(el, readInputProps());
  };

  return (
    <Dynamic component="sn-form-data-connected-react" ref={setRef}>
      {props.children}
    </Dynamic>
  );
};
