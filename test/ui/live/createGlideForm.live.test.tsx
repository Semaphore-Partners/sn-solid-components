import { describe, it, expect, afterEach } from 'vitest';
import { Errored, flush, Loading } from 'solid-js';
import { render } from '@solidjs/web';
import type { InstanceOptions } from '@servicenow/ui-sdk';
import { createGlideForm } from '../../../src/ui/createGlideForm';
import { NowInstanceProvider } from '../../../src/ui/unstyled/NowInstanceProvider';

/**
 * Against a real instance. Skipped unless these are set:
 *
 *   SN_LIVE_URL    https://<instance>.service-now.com
 *   SN_LIVE_TOKEN  an OAuth access token for it
 *   SN_LIVE_SYS_ID an incident's sys_id
 *
 * It only reads.
 */
// The repo has no Node types; this is the one place that reads the environment.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const { SN_LIVE_URL, SN_LIVE_TOKEN, SN_LIVE_SYS_ID } = env;
const live = SN_LIVE_URL && SN_LIVE_TOKEN && SN_LIVE_SYS_ID ? describe : describe.skip;

// jsdom's own request layer enforces the browser's cross-origin rules, so the
// requests go through Node's fetch, as an app outside an instance would send
// them through its own client.
const instance: InstanceOptions = {
  baseUrl: SN_LIVE_URL,
  getAuthHeaders: () => ({ Authorization: `Bearer ${SN_LIVE_TOKEN}` }),
  httpClient: {
    async request(url, method, options) {
      const query = new URLSearchParams(
        Object.entries(options.params ?? {}).map(([key, value]) => [key, String(value)]),
      ).toString();
      const response = await fetch(query ? `${url}?${query}` : url, {
        method,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(options.headers as Record<string, string>),
        },
        body: options.data === undefined ? undefined : JSON.stringify(options.data),
      });
      if (!response.ok) throw new Error(`${method} ${new URL(url).pathname}: ${response.status}`);
      return { data: await response.json(), status: response.status };
    },
  },
};

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});

async function until(done: () => boolean, ms = 20_000): Promise<void> {
  const end = Date.now() + ms;
  while (!done() && Date.now() < end) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  flush();
}

function mount(sysId: string): HTMLElement {
  function Record() {
    const form = createGlideForm(() => ({ table: 'incident', sysId }));
    return (
      <dl>
        <dt>number</dt>
        <dd data-field="number">{String(form().data.number)}</dd>
        <dt>fields</dt>
        <dd data-field="count">{Object.keys(form().schema.properties ?? {}).length}</dd>
        <dt>sections</dt>
        <dd data-field="sections">{form().ui.layout?.sections.length ?? 0}</dd>
        <dt>sysId</dt>
        <dd data-field="sysId">{form().meta.sysId}</dd>
      </dl>
    );
  }
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(
    () => (
      <NowInstanceProvider instance={instance}>
        <Errored fallback={(error) => <p role="alert">{String((error() as Error).message ?? error())}</p>}>
          <Loading fallback={<p data-loading>Loading…</p>}>
            <Record />
          </Loading>
        </Errored>
      </NowInstanceProvider>
    ),
    host,
  );
  return host;
}

live('createGlideForm, against a real instance', () => {
  it('loads an incident: schema, layout and values', async () => {
    const host = mount(SN_LIVE_SYS_ID!);
    expect(host.querySelector('[data-loading]')).not.toBeNull();
    await until(() => !host.querySelector('[data-loading]'));

    expect(host.querySelector('[role=alert]')?.textContent).toBeUndefined();
    const read = (field: string) => host.querySelector(`[data-field=${field}]`)!.textContent!;
    expect(read('number')).toMatch(/^INC\d+$/);
    expect(read('sysId')).toBe(SN_LIVE_SYS_ID);
    expect(Number(read('count'))).toBeGreaterThan(5);
    expect(Number(read('sections'))).toBeGreaterThan(0);
    console.log(`loaded ${read('number')}: ${read('count')} fields in ${read('sections')} sections`);
  }, 30_000);

  it('sends a record that does not exist to Errored, or loads an empty one', async () => {
    const host = mount('00000000000000000000000000000000');
    await until(() => !host.querySelector('[data-loading]'));
    console.log(
      'missing record ->',
      host.querySelector('[role=alert]')?.textContent ?? `loaded, number=${host.querySelector('[data-field=number]')?.textContent}`,
    );
    expect(host.querySelector('[data-loading]')).toBeNull();
  }, 30_000);
});
