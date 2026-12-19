import { describe, it, expect, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import { NowForm } from '../../../src/ui/unstyled/NowForm';
import { NowInstanceProvider } from '../../../src/ui/unstyled/NowInstanceProvider';
import { instance, live, SN_LIVE_SYS_ID, until } from './instance';

// The first test only reads. The second creates an incident, edits it and
// deletes it again, all through the form.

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
const input = (host: ParentNode, field: string) =>
  host.querySelector(`[data-field="${field}"] input, [data-field="${field}"] textarea`) as HTMLInputElement | null;
const type = (element: HTMLInputElement, value: string) => {
  element.value = value;
  element.dispatchEvent(new InputEvent('input', { bubbles: true }));
  flush();
};
const loaded = (host: ParentNode) => !host.querySelector('[aria-busy="true"]');
const messages = () => [...document.querySelectorAll('.ds-notification')].map((element) => element.textContent);
const press = (host: ParentNode, name: string) => (host.querySelector(`[data-action="${name}"]`) as HTMLElement).click();

live('NowForm, against a real instance', () => {
  it("draws an incident's form as the instance lays it out", async () => {
    const host = mount(() => <NowForm table="incident" sysId={SN_LIVE_SYS_ID!} />);
    expect(loaded(host)).toBe(false);
    await until(() => loaded(host) && !!host.querySelector('[data-field]'));

    const fields = [...host.querySelectorAll('[data-field]')].map((element) => element.getAttribute('data-field'));
    const tabs = [...host.querySelectorAll('[role="tab"]')].map((element) => element.textContent);
    const actions = [...host.querySelectorAll('[data-action]')].map((element) => element.textContent);
    console.log(`fields: ${fields.join(', ')}\ntabs: ${tabs.join(' | ')}\nactions: ${actions.join(' | ')}\nmessages: ${messages().join(' | ')}`);
    expect(fields).toContain('short_description');
    expect(input(host, 'short_description')!.value).not.toBe('');
    expect(input(host, 'number')!.value).toMatch(/^INC\d+$/);
    expect(host.querySelector('[data-field="short_description"] label')!.textContent).toContain('Short description');
    expect(actions).toContain('Save');
  }, 40_000);

  it('creates an incident, saves an edit to it, and deletes it', async () => {
    const stamp = `sn-solid-components live test ${new Date().toISOString()}`;
    const [sysId, setSysId] = createSignal<string>();
    const outcomes: string[] = [];
    const host = mount(() => (
      <NowForm
        table="incident"
        sysId={sysId()}
        onCreated={setSysId}
        actions={{
          onSuccess: (event) => outcomes.push(`ok:${event.operation}`),
          onError: (event) => outcomes.push(`failed:${event.operation}:${event.error.message}`),
        }}
      />
    ));
    await until(() => loaded(host) && !!input(host, 'short_description'));
    expect(host.querySelector('[data-action="save"]')!.textContent).toBe('Create');
    type(input(host, 'short_description')!, stamp);

    // Caller is mandatory: without one the form refuses, by the field.
    press(host, 'save');
    await until(() => !!host.querySelector('[data-field-error="caller_id"]'));
    expect(sysId()).toBeUndefined();
    const caller = input(host, 'caller_id')!;
    caller.focus();
    type(caller, 'a');
    await until(() => !!document.querySelector('[role="option"]'));
    const found = document.querySelector('[role="option"]') as HTMLElement;
    const callerName = found.textContent;
    found.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    found.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    found.click();
    await until(() => !host.querySelector('[data-field-error="caller_id"]'));
    console.log(`caller: ${callerName} -> ${input(host, 'caller_id')!.value}`);

    press(host, 'save');
    await until(() => !!sysId() || outcomes.length > 0 || host.querySelectorAll('[data-field-error]').length > 0);
    const blocked = [...host.querySelectorAll('[data-field-error]')].map(
      (element) => `${element.getAttribute('data-field-error')}: ${element.textContent}`,
    );
    expect(blocked).toEqual([]);
    expect(outcomes).toEqual(['ok:submit']);
    expect(sysId()).toMatch(/^[0-9a-f]{32}$/);
    console.log(`created ${sysId()}`);

    // The new sys_id replaces the form with the saved record's.
    await until(() => loaded(host) && input(host, 'short_description')?.value === stamp && !!input(host, 'number')?.value);
    expect(host.querySelector('[data-action="save"]')!.textContent).toBe('Save');
    const number = input(host, 'number')!.value;
    const description = input(host, 'short_description')!;
    type(description, `${stamp} (edited)`);
    press(host, 'save');
    await until(() => outcomes.length > 1);
    expect(outcomes[1]).toBe('ok:submit');
    await until(() => host.querySelector('[data-action="save"]')!.textContent === 'Save');
    // Reloaded in place: the same control, holding what the server stored.
    expect(input(host, 'short_description')).toBe(description);
    expect(description.value).toBe(`${stamp} (edited)`);
    console.log(`saved ${number}; messages: ${messages().join(' | ')}`);

    press(host, 'delete');
    await until(() => !!document.querySelector('[role="alertdialog"]'));
    const confirm = [...document.querySelectorAll('[role="alertdialog"] button')].find(
      (button) => button.textContent === 'Delete',
    ) as HTMLElement;
    confirm.click();
    await until(() => outcomes.length > 2);
    expect(outcomes[2]).toBe('ok:delete');
    console.log(`deleted ${number}`);
  }, 90_000);
});
