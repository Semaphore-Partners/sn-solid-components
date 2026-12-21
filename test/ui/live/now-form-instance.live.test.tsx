import { it, expect, afterEach, afterAll, beforeAll } from 'vitest';
import { flush } from 'solid-js';
import { render } from '@solidjs/web';
import { NowForm } from '../../../src/ui/unstyled/NowForm';
import { NowInstanceProvider } from '../../../src/ui/unstyled/NowInstanceProvider';
import { instance, live, SN_LIVE_TOKEN, SN_LIVE_URL, until } from './instance';

// What only an instance does to a form: a data lookup, dependent choices, a
// platform UI action and a save it refuses. All on an incident made here and
// deleted again.

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(() => <NowInstanceProvider instance={instance}>{view() as never}</NowInstanceProvider>, host);
  return host;
}
const api = async (method: string, path: string, body?: unknown) => {
  const response = await fetch(`${SN_LIVE_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${SN_LIVE_TOKEN}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return text ? JSON.parse(text).result : undefined;
};
const loaded = (host: ParentNode) => !host.querySelector('[aria-busy="true"]');
const trigger = (host: ParentNode, field: string) =>
  host.querySelector(`[data-field="${field}"] [role="combobox"]`) as HTMLElement | null;
const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const pointer = (element: HTMLElement, type: string) =>
  element.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerType: 'mouse' }));
async function open(host: ParentNode, field: string): Promise<string[]> {
  pointer(trigger(host, field)!, 'pointerdown');
  await until(() => options().length > 0, 5000);
  return options().map((option) => option.textContent ?? '');
}
async function choose(host: ParentNode, field: string, label: string) {
  await open(host, field);
  const option = options().find((item) => item.textContent === label)!;
  pointer(option, 'pointerdown');
  pointer(option, 'pointerup');
  option.click();
  await until(() => options().length === 0, 5000);
}
const close = async () => {
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await until(() => options().length === 0, 5000);
};
const messages = () => [...document.querySelectorAll('.ds-notification')].map((element) => element.textContent);

live('NowForm, what only an instance does', () => {
  let sysId = '';
  beforeAll(async () => {
    const [caller] = await api('GET', '/api/now/table/sys_user?sysparm_query=active=true&sysparm_limit=1&sysparm_fields=sys_id');
    const made = await api('POST', '/api/now/table/incident', {
      caller_id: caller.sys_id,
      short_description: `sn-solid-components live test ${new Date().toISOString()}`,
      impact: '3',
      urgency: '3',
    });
    sysId = made.sys_id;
  });
  afterAll(async () => {
    if (sysId) await api('DELETE', `/api/now/table/incident/${sysId}`);
  });

  it('follows a data lookup, dependent choices, a platform action and a refused save', async () => {
    const outcomes: string[] = [];
    const host = mount(() => (
      <NowForm
        table="incident"
        sysId={sysId}
        actions={{
          onSuccess: (event) => outcomes.push(`ok:${event.operation}`),
          onError: (event) => outcomes.push(`failed:${event.operation}:${event.error.message}`),
        }}
      />
    ));
    // The last of a field's controls: priority is also in the header.
    const text = (field: string) => {
      const cell = [...host.querySelectorAll(`[data-field="${field}"]`)].at(-1)!;
      const control = cell.querySelector('[role="combobox"]') ?? cell.querySelector('input, textarea');
      return control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement
        ? control.value
        : (control?.textContent ?? '');
    };
    await until(() => loaded(host) && !!trigger(host, 'impact'));

    // Priority is the instance's to work out, from impact and urgency.
    const before = text('priority');
    await choose(host, 'impact', '1 - High');
    await choose(host, 'urgency', '1 - High');
    await until(() => text('priority').startsWith('1'));
    console.log(`priority: ${before} -> ${text('priority')}`);
    expect(text('priority')).toContain('1 - Critical');

    // A subcategory's choices depend on the category.
    const general = await open(host, 'subcategory');
    await close();
    await choose(host, 'category', 'Hardware');
    let hardware: string[] = [];
    await until(() => false, 1500);
    hardware = await open(host, 'subcategory');
    await close();
    console.log(`subcategory: ${general.join(', ')} -> ${hardware.join(', ')}`);
    expect(hardware).not.toEqual(general);

    // A platform UI action runs on the instance, with the edits above, and
    // the record is read again. `onSuccess` is for a save or a delete.
    const assign = () =>
      [...host.querySelectorAll<HTMLButtonElement>('[data-action^="platform:"]')].find(
        (button) => button.title === 'Assign to me',
      );
    assign()!.click();
    // Once assigned, the instance no longer offers the action.
    await until(() => loaded(host) && !assign() && !host.querySelector('[data-action][disabled]'));
    expect(assign()).toBeUndefined();
    expect(text('assigned_to')).not.toBe('');
    const stored = await api('GET', `/api/now/table/incident/${sysId}?sysparm_fields=assigned_to,priority,category`);
    console.log(`action: assigned to ${text('assigned_to')}; stored priority ${stored.priority}, category ${stored.category}`);
    expect(stored.assigned_to.value).toMatch(/^[0-9a-f]{32}$/);
    expect(stored.priority).toBe('1');
    expect(stored.category).toBe('hardware');
    expect(outcomes).toEqual([]);

    await choose(host, 'state', 'Resolved');
    (host.querySelector('[data-action="save"]') as HTMLElement).click();
    await until(() => host.querySelectorAll('[data-field-error]').length > 0 || outcomes.length > 0);
    const refused = [...host.querySelectorAll('[data-field-error]')].map((element) => element.getAttribute('data-field-error'));
    const tab = host.querySelector('[role="tab"][aria-selected="true"]')?.textContent;
    console.log(`refused: ${refused.join(', ')}; tab: ${tab}; outcomes: ${outcomes.join(', ')}; messages: ${messages().join(' | ')}`);
    // Caller is set, so the form has nothing against it: the instance's data
    // policy refuses, in its own words, and the edit stays to be finished.
    expect(outcomes).toEqual(['failed:submit:The following fields are mandatory: Resolution code, Close notes']);
    expect(messages().join(' ')).toContain('Resolution code');
    expect(text('state')).toBe('Resolved');
    expect((await api('GET', `/api/now/table/incident/${sysId}?sysparm_fields=state`)).state).not.toBe('6');
  }, 120_000);
});
