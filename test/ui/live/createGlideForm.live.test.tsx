import { describe, it, expect, afterEach } from 'vitest';
import { Errored, Loading } from 'solid-js';
import { render } from '@solidjs/web';
import { createGlideForm } from '../../../src/ui/createGlideForm';
import { NowInstanceProvider } from '../../../src/ui/unstyled/NowInstanceProvider';
import { instance, live, SN_LIVE_SYS_ID, until } from './instance';

// It only reads.

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});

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
