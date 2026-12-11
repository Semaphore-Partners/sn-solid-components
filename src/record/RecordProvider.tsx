import { type ParentComponent, ErrorBoundary, Show } from 'solid-js';
import { RecordContext } from './RecordContext';
import { createFormState, type FormConfig } from './createFormState';
import {
  createEmailState,
  createActionsState,
  createHeaderState,
  createAttachmentsState,
  createDomainState,
  createActivityStreamState,
  createNotificationsState,
  createOpenRecordState,
} from './createSliceStores';
import { FormDataConnected } from './FormDataConnected';
import { Loader } from '../components/Loader';
import type { RecordContextValue } from './types';
import type { NowEventHandler } from '../events';

export interface RecordProviderProps extends FormConfig {
  /** Called when a record preview/open is requested */
  onOpenRecordRequested?: (payload: any) => void;
  onAddNotifications?: NowEventHandler;
  onClearNotifications?: NowEventHandler;
  onScreenStatusChanged?: NowEventHandler;
  onFetchStarted?: NowEventHandler;
  onFetchSuccess?: NowEventHandler;
  onFormSubmitCompleted?: NowEventHandler;
  onWrappedAction?: NowEventHandler;
}

/**
 * RecordProvider — wraps children in record context with all API slices.
 *
 * This is the Solid equivalent of React's BaseRecordProvider. Key differences:
 *
 * 1. Context value is created ONCE — stores inside are reactive, not the context itself.
 *    No useMemo dance to prevent unnecessary re-renders. There ARE no re-renders.
 *
 * 2. Each API slice is a separate createStore — consumers that access `ctx.form.state.isLoading`
 *    only react when isLoading changes, not when email or attachments change.
 *
 * 3. ErrorBoundary and Suspense are Solid built-ins — no custom implementation needed.
 *
 * Usage:
 * ```tsx
 * <RecordProvider table="incident" sysId="abc123">
 *   <FormColumnLayout />
 *   <ActivityStream />
 * </RecordProvider>
 * ```
 */
export const RecordProvider: ParentComponent<RecordProviderProps> = (props) => {
  // Create all state slices — these run once, stores persist for component lifetime
  const form = createFormState({
    sysId: props.sysId,
    table: props.table,
    view: props.view,
    isReadOnly: props.isReadOnly,
    query: props.query,
    parentRecordSysId: props.parentRecordSysId,
    parentTable: props.parentTable,
    skipRelatedListFetch: props.skipRelatedListFetch,
  });

  const email = createEmailState();
  const actions = createActionsState();
  const header = createHeaderState();
  const attachments = createAttachmentsState();
  const domain = createDomainState();
  const activityStream = createActivityStreamState();
  const notifications = createNotificationsState();
  const openRecord = createOpenRecordState(props.onOpenRecordRequested);

  // Build context value — stable object, reactive internals
  // Using getters so property access tracks the right store paths
  const contextValue: RecordContextValue = {
    get table() { return form.state.inputs.table; },
    get sysId() { return form.state.inputs.sysId; },
    get isLoading() { return form.state.isLoading; },
    form,
    email,
    actions,
    header,
    attachments,
    domain,
    activityStream,
    notifications,
    openRecord,
  };

  return (
    <RecordContext.Provider value={contextValue}>
      <ErrorBoundary fallback={(err) => <div>Record error: {err.message}</div>}>
        <FormDataConnected
          onAddNotifications={props.onAddNotifications}
          onClearNotifications={props.onClearNotifications}
          onPreviewRecord={props.onOpenRecordRequested}
          onScreenStatusChanged={props.onScreenStatusChanged}
          onFetchStarted={props.onFetchStarted}
          onFetchSuccess={props.onFetchSuccess}
          onFormSubmitCompleted={props.onFormSubmitCompleted}
          onWrappedAction={props.onWrappedAction}
        >
          <Show
            when={!form.state.isLoading}
            fallback={<Loader size="lg" label="Loading record" />}
          >
            {props.children}
          </Show>
        </FormDataConnected>
      </ErrorBoundary>
    </RecordContext.Provider>
  );
};
