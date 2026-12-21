import { it, expect, afterEach } from 'vitest';
import { flush } from 'solid-js';
import { render } from '@solidjs/web';
import { NowList } from '../../../src/ui/unstyled/NowList';
import { NowInstanceProvider } from '../../../src/ui/unstyled/NowInstanceProvider';
import { instance, live, until } from './instance';

// These only read: nothing here saves a column layout or changes a record.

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
const rows = (host: ParentNode) => [...host.querySelectorAll<HTMLElement>('tr.ds-list__row')];
const firstCells = (host: ParentNode) => rows(host).map((row) => row.querySelector('.ds-list__cell-text')!.textContent);
const headers = (host: ParentNode) =>
  [...host.querySelectorAll<HTMLElement>('thead tr:first-child th.ds-list__th:not(.ds-list__gutter-th)')];
const headerTexts = (host: ParentNode) =>
  headers(host).map((th) => th.querySelector('.ds-list__sort, .ds-list__th-label')!.firstChild!.textContent);
const settled = (host: ParentNode) => !host.querySelector('.ds-list[aria-busy="true"]');
const count = (host: ParentNode) => host.querySelector('.ds-list__count')?.textContent ?? '';
const named = <T extends HTMLElement = HTMLElement>(root: ParentNode, label: string) =>
  root.querySelector<T>(`[aria-label="${label}"]`)!;

live('NowList, against a real instance', () => {
  it("draws the incident list as the instance lays it out, then sorts, pages and filters it there", async () => {
    const host = mount(() => <NowList table="incident" defaultLimit={5} />);
    expect(settled(host)).toBe(false);
    await until(() => settled(host) && rows(host).length > 0);

    console.log(`columns: ${headerTexts(host).join(' | ')}\n${count(host)}\nfirst: ${firstCells(host).join(', ')}`);
    expect(rows(host)).toHaveLength(5);
    expect(headerTexts(host)).toContain('Number');
    expect(count(host)).toMatch(/^Showing 1-5 of \d+$/);
    const total = Number(count(host).split(' of ')[1]);
    expect(total).toBeGreaterThan(5);

    // Sorted by number on the instance, both ways.
    const number = headers(host)[headerTexts(host).indexOf('Number')];
    const at = headerTexts(host).indexOf('Number');
    const numbers = () => rows(host).map((row) => row.querySelectorAll('.ds-list__cell-text')[at].textContent!);
    number.querySelector<HTMLElement>('.ds-list__sort')!.click();
    flush();
    expect(number.getAttribute('aria-sort')).toBe('ascending');
    await until(() => settled(host));
    const ascending = numbers();
    expect(ascending).toEqual([...ascending].sort());
    number.querySelector<HTMLElement>('.ds-list__sort')!.click();
    flush();
    await until(() => settled(host));
    const descending = numbers();
    expect(descending).toEqual([...descending].sort().reverse());

    // The next page carries on from the first. (Numbers repeat in demo data,
    // so the pages are compared by order, not by having nothing in common.)
    named(host, 'Next page').click();
    flush();
    // The total can move by one: the form tests make and delete an incident meanwhile.
    expect(count(host)).toMatch(/^Showing 6-10 of \d+$/);
    await until(() => settled(host));
    expect(rows(host)).toHaveLength(5);
    expect(numbers()).toEqual([...numbers()].sort().reverse());
    expect(numbers()[0] <= descending[4]).toBe(true);

    // A typed filter narrows the list on the instance, from the first page.
    const filter = named<HTMLInputElement>(host, 'Filter value for Number');
    const wanted = ascending[0];
    filter.value = wanted;
    filter.dispatchEvent(new InputEvent('input', { bubbles: true }));
    flush();
    filter.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    flush();
    await until(() => settled(host) && numbers().every((value) => value === wanted));
    expect(rows(host).length).toBeGreaterThan(0);
    expect(numbers().every((value) => value === wanted)).toBe(true);
    expect(count(host)).toMatch(/^Showing 1-\d+ of \d+$/);
    expect(Number(count(host).split(' of ')[1])).toBeLessThan(total);
    // The input typed in is still the one on the page.
    expect(named(host, 'Filter value for Number')).toBe(filter);
  }, 90_000);

  it('groups on the instance, and opens a group', async () => {
    const host = mount(() => <NowList table="incident" query="active=true" defaultGroupBy="priority" defaultLimit={5} />);
    await until(() => settled(host) && !!host.querySelector('.ds-list__group-toggle'));
    const groups = [...host.querySelectorAll<HTMLElement>('.ds-list__group-toggle')];
    console.log(`groups: ${groups.map((group) => group.textContent).join(' | ')}\n${count(host)}`);
    expect(groups.length).toBeGreaterThan(1);
    expect(rows(host)).toHaveLength(0);
    expect(count(host)).toMatch(/groups$/);
    groups[0].click();
    flush();
    expect(rows(host).length).toBeGreaterThan(0);
    expect(rows(host).length).toBeLessThanOrEqual(5);
  }, 60_000);

  it('says so when the table is not there', async () => {
    const failures: string[] = [];
    const host = mount(() => <NowList table="x_no_such_table_here" onError={(event) => failures.push(event.error)} />);
    await until(() => !!host.querySelector('.ds-list__error'));
    console.log(`failure: ${failures.join(' | ')}`);
    expect(host.querySelector('.ds-list__error')!.textContent).toBe("Couldn't load this list.");
    expect(failures).toHaveLength(1);
  }, 40_000);
});
