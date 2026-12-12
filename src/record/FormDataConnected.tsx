import { type ParentComponent } from 'solid-js';
import { Dynamic } from 'solid-js/web';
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
 * In React, this used useRef + useCallback + useServiceNowEvent (manual addEventListener).
 * In Solid, we render the web component via <Dynamic> with a spread of `on:`-prefixed
 * event bindings and `prop:`-prefixed property getters — Solid's spread runtime attaches
 * listeners and assigns properties directly, and re-runs the getters reactively as the
 * underlying stores change. `children` renders inside the element, as the SN runtime requires.
 *
 * The component function runs ONCE. Event handlers read from stores reactively.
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
      record.form.setState('formData', blob);
    }

    if (__clientScriptApi) {
      record.form.setState('gForm', __clientScriptApi);
    }

    // Update other stores
    if (nowRecordCommonUiactionbar !== undefined) {
      record.actions.setState(nowRecordCommonUiactionbar);
    }
    if (nowRecordCommonHeader !== undefined) {
      record.header.setState(nowRecordCommonHeader);
    }
    if (nowActivityStreamComposeConnected !== undefined || nowActivityStreamConnected !== undefined) {
      record.activityStream.setState({
        compose: nowActivityStreamComposeConnected,
        activity: nowActivityStreamConnected,
      });
    }
    if (nowRecordCommonAttachmentsConnected !== undefined || nowRecordFormBlob !== undefined) {
      record.attachments.setState({
        isAttachmentUploadDisabled: nowRecordFormBlob?.isAttachmentUploadDisabled,
        isAttachmentEditDisabled: nowRecordFormBlob?.isAttachmentEditDisabled,
        isReadOnly: nowRecordCommonAttachmentsConnected?.isReadOnly,
      });
    }
    if (nowDsDomainId !== undefined || nowDsDomainScope !== undefined) {
      record.domain.setState({
        nowDsDomainScope,
        nowDsDomainId,
        nowDsRecordId: record.sysId,
        nowDsRecordTable: record.table,
      });
    }
  }

  function handleStateChanged(e: Event) {
    e.stopPropagation();
    const payload = (e as CustomEvent).detail?.payload ?? {};
    if (payload.isLoading !== undefined) {
      record.form.setState('isLoading', payload.isLoading);
    }
    if (payload.formMessages) {
      record.form.setState('formData', 'formMessages', payload.formMessages);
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

  const bridgeProps = {
    // event bindings — exact SN event-name strings as on: spread keys;
    // handlers are stable functions, so plain values (no getters) are fine
    [`on:${ServiceNowEvents.FORM_CSDB.CSDB_OUTPUT_PROP_CHANGED}`]: handleOutputChanged,
    [`on:${ServiceNowEvents.FORM_CSDB.CSDB_STATE_CHANGED}`]: handleStateChanged,
    [`on:${ServiceNowEvents.FORM_CSDB.SCREEN_STATUS_CHANGED}`]: handleScreenStatusChanged,
    [`on:${ServiceNowEvents.FORM_CSDB.ADD_NOTIFICATIONS}`]: handleAddNotifications,
    [`on:${ServiceNowEvents.FORM_CSDB.CLEAR_NOTIFICATIONS}`]: handleClearNotifications,
    [`on:${ServiceNowEvents.FORM_CSDB.PREVIEW_RECORD}`]: handlePreviewRecord,
    [`on:${ServiceNowEvents.FORM_CSDB.PREVIEW_RECORD_INTERNAL}`]: handlePreviewRecord,
    [`on:${ServiceNowEvents.FORM_CSDB.ITEM_SELECTED}`]: handlePreviewRecord,
    [`on:${ServiceNowEvents.FORM_CSDB.WRAPPED_ACTION}`]: forwardEvent(() => props.onWrappedAction, ServiceNowEvents.FORM_CONTEXT.WRAPPED_ACTION),
    [`on:${ServiceNowEvents.FORM_CSDB.FETCH_STARTED}`]: forwardEvent(() => props.onFetchStarted, ServiceNowEvents.FORM_CONTEXT.FORM_FETCH_STARTED),
    [`on:${ServiceNowEvents.FORM_CSDB.FETCH_SUCCESS}`]: forwardEvent(() => props.onFetchSuccess, ServiceNowEvents.FORM_CONTEXT.FORM_FETCH_SUCCESS),
    [`on:${ServiceNowEvents.FORM_CSDB.FORM_SUBMIT_COMPLETED}`]: forwardEvent(() => props.onFormSubmitCompleted, ServiceNowEvents.FORM_CONTEXT.FORM_SUBMIT_COMPLETED),
    // input bindings — getters so store updates flow to the element
    get ['prop:table']() { return inputs().table; },
    get ['prop:sysId']() { return inputs().sysId; },
    get ['prop:view']() { return inputs().view; },
    get ['prop:views']() { return inputs().view; },
    get ['prop:parentRecordSysId']() { return inputs().parentRecordSysId; },
    get ['prop:parentTable']() { return inputs().parentTable; },
    get ['prop:query']() { return inputs().query; },
    get ['prop:workspaceConfigId']() { return inputs().workspaceConfigId; },
    get ['prop:readOnlyForm']() { return inputs().isReadOnly; },
    get ['prop:skipRelatedListEval']() { return inputs().skipRelatedListFetch || false; },
    get ['prop:formParams']() {
      return { parentRecordSysId: inputs().parentRecordSysId, parentTable: inputs().parentTable };
    },
  };

  return (
    <Dynamic component="sn-form-data-connected-react" {...bridgeProps}>
      {props.children}
    </Dynamic>
  );
};
