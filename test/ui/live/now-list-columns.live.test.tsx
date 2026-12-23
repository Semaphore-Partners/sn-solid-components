import { it, expect, afterEach, afterAll, beforeAll } from 'vitest';
import { flush } from 'solid-js';
import { render } from '@solidjs/web';
import { NowList } from '../../../src/ui/unstyled/NowList';
import { NowInstanceProvider } from '../../../src/ui/unstyled/NowInstanceProvider';
import { instance, live, SN_LIVE_TOKEN, SN_LIVE_URL, until } from './instance';

// "Edit columns" saves the signed-in user's own layout of a list. This saves
// one for Locations, a table nobody is likely to have laid out, and removes
// it again: layouts of that list the user already had are left alone.
const TABLE = 'cmn_location';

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
const api = async (method: string, path: string) => {
  const response = await fetch(`${SN_LIVE_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${SN_LIVE_TOKEN}`, Accept: 'application/json' },
  });
  const text = await response.text();
  return text ? JSON.parse(text).result : undefined;
};
const mine = (): Promise<{ sys_id: string }[]> =>
  api(
    'GET',
    `/api/now/table/sys_ui_list?sysparm_query=name=${TABLE}%5Esys_userDYNAMIC90d1921e5f510100a9ad2572f2b477fe&sysparm_fields=sys_id`,
  );
const headers = (host: ParentNode) =>
  [...host.querySelectorAll<HTMLElement>('thead tr:first-child th.ds-list__th:not(.ds-list__gutter-th)')].map(
    (th) => th.querySelector('.ds-list__sort, .ds-list__th-label')!.firstChild!.textContent,
  );
const settled = (host: ParentNode) => !host.querySelector('.ds-list[aria-busy="true"]') && headers(host).length > 0;
const named = <T extends HTMLElement = HTMLElement>(root: ParentNode, label: string) =>
  root.querySelector<T>(`[aria-label="${label}"]`)!;
const dialog = () => document.querySelector<HTMLElement>('.ds-list-columns');
const items = (label: string) => [
  ...(dialog()?.querySelector(`[aria-label="${label} columns"]`)?.querySelectorAll<HTMLElement>('[role=option]') ?? []),
];

live('NowList, saving a column layout on a real instance', () => {
  let before: string[] = [];
  beforeAll(async () => {
    before = (await mine()).map((list) => list.sys_id);
  });
  afterAll(async () => {
    for (const list of await mine()) {
      if (before.includes(list.sys_id)) continue;
      const elements: { sys_id: string }[] = await api(
        'GET',
        `/api/now/table/sys_ui_list_element?sysparm_query=list_id=${list.sys_id}&sysparm_fields=sys_id`,
      );
      for (const element of elements) await api('DELETE', `/api/now/table/sys_ui_list_element/${element.sys_id}`);
      await api('DELETE', `/api/now/table/sys_ui_list/${list.sys_id}`);
    }
    console.log(`layouts of ${TABLE} left: ${(await mine()).length} (before: ${before.length})`);
  });

  it('saves the columns chosen, and a list opened later has them', async () => {
    const host = mount(() => <NowList table={TABLE} />);
    await until(() => settled(host));
    const original = headers(host);

    named(host, 'Edit columns').click();
    await until(() => !!dialog() && items('Available').length > 0);
    const added = items('Available')[0];
    const label = added.textContent!;
    added.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    flush();
    named<HTMLButtonElement>(dialog()!, 'Add to selected columns').click();
    flush();
    [...dialog()!.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent === 'Save')!.click();
    await until(() => !dialog() && settled(host) && headers(host).includes(label));
    console.log(`columns: ${original.join(', ')} -> ${headers(host).join(', ')}`);
    expect(headers(host)).toEqual([...original, label]);
    expect((await mine()).length).toBe(before.length + 1);

    // Another list of the table, asking for no columns of its own.
    dispose!();
    document.body.replaceChildren();
    const again = mount(() => <NowList table={TABLE} />);
    await until(() => settled(again));
    expect(headers(again)).toEqual([...original, label]);
  }, 90_000);
});
