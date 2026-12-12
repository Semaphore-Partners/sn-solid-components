import { describe, it, expect, vi } from 'vitest';
import { render } from '@solidjs/testing-library';
import { createSignal, flush } from 'solid-js';
import { RecordProvider } from '../src/record/RecordProvider';
import { useRecord } from '../src/record/RecordContext';
import { ServiceNowEvents } from '../src/events';

const bridge = (c: HTMLElement) =>
  c.querySelector('sn-form-data-connected-react') as HTMLElement & Record<string, any>;

// Handlers write into stores, and Solid 2 batches writes on microtasks —
// flush() after dispatch so assertions see the applied state.
const dispatch = (el: HTMLElement, type: string, payload: unknown) => {
  el.dispatchEvent(new CustomEvent(type, { detail: { type, payload } }));
  flush();
};

describe('FormDataConnected via RecordProvider', () => {
  it('renders the bridge element with form inputs set as properties', () => {
    const { container } = render(() => (
      <RecordProvider table="incident" sysId="abc123">
        <div>content</div>
      </RecordProvider>
    ));
    const el = bridge(container);
    expect(el).toBeTruthy();
    expect(el.table).toBe('incident');
    expect(el.sysId).toBe('abc123');
  });

  it('gates children on isLoading and renders them inside the bridge once loaded', () => {
    const { container, queryByText } = render(() => (
      <RecordProvider table="incident" sysId="abc123">
        <div>record-ui</div>
      </RecordProvider>
    ));
    expect(queryByText('record-ui')).toBeNull(); // still loading
    dispatch(bridge(container), ServiceNowEvents.FORM_CSDB.CSDB_STATE_CHANGED, { isLoading: false });
    expect(queryByText('record-ui')).toBeTruthy();
    // children must live INSIDE the bridge element (the SN runtime requires it)
    expect(bridge(container).textContent).toContain('record-ui');
  });

  it('routes CSDB output payloads into the record stores', () => {
    let captured: ReturnType<typeof useRecord> | undefined;
    const Probe = () => { captured = useRecord(); return null; };
    const { container } = render(() => (
      <RecordProvider table="incident" sysId="abc123">
        <Probe />
      </RecordProvider>
    ));
    const el = bridge(container);
    dispatch(el, ServiceNowEvents.FORM_CSDB.CSDB_STATE_CHANGED, { isLoading: false });
    dispatch(el, ServiceNowEvents.FORM_CSDB.CSDB_OUTPUT_PROP_CHANGED, {
      nowRecordFormBlob: { fields: { short_description: { value: 'hi' } } },
      __clientScriptApi: { getValue: () => 'hi' },
    });
    expect(captured!.form.state.formData.fields!.short_description.value).toBe('hi');
    expect(captured!.form.state.gForm).toBeTruthy();
    expect(captured!.isLoading).toBe(false);
  });

  it('updates effective sysId and dirty state from SCREEN_STATUS_CHANGED', () => {
    let captured: ReturnType<typeof useRecord> | undefined;
    const Probe = () => { captured = useRecord(); return null; };
    const { container } = render(() => (
      <RecordProvider table="incident" sysId="-1">
        <Probe />
      </RecordProvider>
    ));
    // Probe is nested inside RecordProvider's isLoading-gated <Show>; load first so it mounts.
    dispatch(bridge(container), ServiceNowEvents.FORM_CSDB.CSDB_STATE_CHANGED, { isLoading: false });
    dispatch(bridge(container), ServiceNowEvents.FORM_CSDB.SCREEN_STATUS_CHANGED, {
      status: 'inserted',
      screenParams: { sysId: 'new123' },
      isDirty: true,
    });
    expect(captured!.sysId).toBe('new123');
    expect(captured!.form.state.isDirty).toBe(true);
  });

  it('passes a changed sysId prop on to the bridge element', () => {
    const [sysId, setSysId] = createSignal('abc123');
    const { container } = render(() => <RecordProvider table="incident" sysId={sysId()} />);
    expect(bridge(container).sysId).toBe('abc123');
    setSysId('def456');
    flush();
    expect(bridge(container).sysId).toBe('def456');
  });

  it('calls the handler prop that is current when the event arrives', () => {
    const first = vi.fn();
    const second = vi.fn();
    const [handler, setHandler] = createSignal<(payload: any) => void>(() => first);
    const { container } = render(() => (
      <RecordProvider table="incident" sysId="abc123" onFetchSuccess={handler()} onOpenRecordRequested={handler()} />
    ));
    setHandler(() => second);
    flush();
    dispatch(bridge(container), ServiceNowEvents.FORM_CSDB.FETCH_SUCCESS, { ok: true });
    dispatch(bridge(container), ServiceNowEvents.FORM_CSDB.PREVIEW_RECORD, { sys_id: 'x1', table: 'incident' });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(2);
    expect(second.mock.calls[0][0]).toEqual({ ok: true });
  });

  it('renders without Solid development warnings', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const [sysId] = createSignal('abc123');
    const { container } = render(() => <RecordProvider table="incident" sysId={sysId()} onFetchSuccess={() => {}} />);
    dispatch(bridge(container), ServiceNowEvents.FORM_CSDB.CSDB_STATE_CHANGED, { isLoading: false });
    const reported = [...warn.mock.calls, ...error.mock.calls].map((c) => String(c[0]));
    warn.mockRestore();
    error.mockRestore();
    expect(reported).toEqual([]);
  });
});
