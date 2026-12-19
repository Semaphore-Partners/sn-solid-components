import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import type { ListColumn, ListRecord, LoadGlideListOptions, LoadGlideListResult } from '@servicenow/ui-sdk';

const sdk = vi.hoisted(() => ({
  loadGlideList: vi.fn(),
  fetchListFilterChoiceOptionsBatch: vi.fn(),
  fetchAvailableColumns: vi.fn(),
  saveListColumns: vi.fn(),
}));
vi.mock('@servicenow/ui-sdk', async (original) => ({ ...(await original<object>()), ...sdk }));

import { NowList } from '../../src/ui/unstyled/NowList';
import type { NowListColumn } from '../../src/ui/unstyled/NowList';
import {
  groupRecords,
  mergeColumns,
  pageItems,
  reorderVisible,
  sameColumns,
} from '../../src/ui/unstyled/list/columns';

let dispose: (() => void) | undefined;
let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
  flush();
  return host;
}
const settle = async (rounds = 6) => {
  for (let i = 0; i < rounds; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
};
const reported = () => [...warn.mock.calls, ...error.mock.calls].map((call) => String(call[0]));

beforeEach(() => {
  for (const mock of Object.values(sdk)) mock.mockReset();
  sdk.fetchListFilterChoiceOptionsBatch.mockResolvedValue({});
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
  // Nothing in a test may trip a Solid development warning, or one of ours.
  const said = reported();
  warn.mockRestore();
  error.mockRestore();
  expect(said).toEqual([]);
});

/* ─── helpers ─── */

type Cells = Record<string, string | [value: string, display: string] | [value: string, display: string, link: string]>;
const record = (sysId: string, cells: Cells): ListRecord => ({
  sysId,
  fields: Object.fromEntries(
    Object.entries(cells).map(([field, cell]) => {
      const [value, displayValue = value, link] = typeof cell === 'string' ? [cell] : cell;
      return [field, link ? { value, displayValue, link } : { value, displayValue }];
    }),
  ),
});
const layout = (name: string, label: string, more: Partial<ListColumn> = {}): ListColumn => ({
  name,
  label,
  internalType: 'string',
  sortable: true,
  ...more,
});
const LAYOUT = [
  layout('number', 'Number'),
  layout('short_description', 'Short description'),
  layout('priority', 'Priority', { internalType: 'integer', isChoice: true }),
];
const ROWS = [
  record('a', { number: 'INC001', short_description: 'Printer on fire', priority: ['1', '1 - Critical'] }),
  record('b', { number: 'INC002', short_description: 'Mouse is sticky', priority: ['3', '3 - Moderate'] }),
  record('c', { number: 'INC003', short_description: 'Printer out of toner', priority: ['3', '3 - Moderate'] }),
];
const page = (more: Partial<LoadGlideListResult> = {}): LoadGlideListResult => ({
  records: ROWS,
  total: 120,
  columns: LAYOUT,
  tableLabel: 'Incident',
  ...more,
});
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const lastRequest = () => sdk.loadGlideList.mock.calls.at(-1)![0] as LoadGlideListOptions;

const rows = (host: ParentNode) => [...host.querySelectorAll<HTMLElement>('tr.ds-list__row')];
const cellTexts = (host: ParentNode) =>
  rows(host).map((row) => [...row.querySelectorAll('.ds-list__cell-text')].map((cell) => cell.textContent));
const headers = (host: ParentNode) =>
  [...host.querySelectorAll<HTMLElement>('thead tr:first-child th.ds-list__th:not(.ds-list__gutter-th)')];
const headerTexts = (host: ParentNode) =>
  headers(host).map((th) => th.querySelector('.ds-list__sort, .ds-list__th-label')!.firstChild!.textContent);
const named = <T extends HTMLElement = HTMLElement>(root: ParentNode, label: string) =>
  root.querySelector<T>(`[aria-label="${label}"]`)!;
const status = (host: ParentNode) => host.querySelector('.ds-list__sr-status')!.textContent;

const type = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new InputEvent('input', { bubbles: true }));
  flush();
};
const key = (target: HTMLElement, name: string, more: KeyboardEventInit = {}) => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }));
  flush();
};
const pointer = (target: HTMLElement, kind: string) =>
  target.dispatchEvent(new PointerEvent(kind, { bubbles: true, button: 0, pointerType: 'mouse' }));
/** Opens a menu, select or popover from its trigger. */
const open = async (trigger: HTMLElement) => {
  pointer(trigger, 'pointerdown');
  trigger.click();
  await settle();
};
/** Chooses an item of an open menu or select. */
const choose = async (item: HTMLElement) => {
  pointer(item, 'pointerdown');
  pointer(item, 'pointerup');
  item.click();
  await settle(20);
};
const menuItem = (text: string) =>
  [...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find((item) => item.textContent === text)!;
const option = (text: string) =>
  [...document.querySelectorAll<HTMLElement>('.ds-select-item')].find((item) => item.textContent === text)!;

/* ─── pure parts ─── */

describe('the list\'s helpers', () => {
  it('shows every page up to seven, and gaps beyond', () => {
    expect(pageItems(0, 1)).toEqual([0]);
    expect(pageItems(3, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(pageItems(0, 10)).toEqual([0, 1, 'gap', 9]);
    expect(pageItems(5, 10)).toEqual([0, 'gap', 4, 5, 6, 'gap', 9]);
    expect(pageItems(9, 10)).toEqual([0, 'gap', 8, 9]);
  });

  it('groups by value in the order first seen, and gathers rows that are apart', () => {
    const groups = groupRecords(ROWS.concat(record('d', { priority: '' }), record('e', { priority: ['1', '1 - Critical'] })), 'priority');
    expect(groups.map((group) => [group.key, group.label, group.records.length])).toEqual([
      ['1', '1 - Critical', 2],
      ['3', '3 - Moderate', 2],
      ['', '(empty)', 1],
    ]);
  });

  it('moves chosen fields past their neighbour in view, taking hidden fields out of the way', () => {
    expect(reorderVisible(['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'd'], new Set(['c']), 'up')).toEqual(['a', 'c', 'b', 'd']);
    expect(reorderVisible(['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'd'], new Set(['b', 'c']), 'down')).toEqual(['a', 'd', 'b', 'c']);
    // `b` is hidden by the search: `c` passes `a`, its neighbour in view.
    expect(reorderVisible(['a', 'b', 'c'], ['a', 'c'], new Set(['c']), 'up')).toEqual(['c', 'a', 'b']);
    expect(reorderVisible(['a', 'b'], ['a', 'b'], new Set(['a']), 'up')).toEqual(['a', 'b']);
  });

  it('fills declared columns from the layout, and uses the layout when none are declared', () => {
    const render = () => 'x';
    expect(mergeColumns([{ field: 'priority', render, sortable: false }, { field: 'mine' }], LAYOUT)).toEqual([
      { field: 'priority', render, label: 'Priority', sortable: false, groupable: undefined, internalType: 'integer', isChoice: true, referenceDisplayField: undefined },
      { field: 'mine' },
    ]);
    expect(mergeColumns(undefined, LAYOUT)!.map((column) => column.field)).toEqual(['number', 'short_description', 'priority']);
    expect(mergeColumns(undefined, [])).toBeUndefined();
  });

  it('knows columns that say the same thing', () => {
    expect(sameColumns([{ field: 'a', label: 'A' }], [{ field: 'a', label: 'A' }])).toBe(true);
    expect(sameColumns([{ field: 'a', label: 'A' }], [{ field: 'a', label: 'B' }])).toBe(false);
    expect(sameColumns([{ field: 'a' }], [{ field: 'a', width: 10 }])).toBe(false);
    expect(sameColumns([{ field: 'a' }], [{ field: 'a' }, { field: 'b' }])).toBe(false);
  });
});

/* ─── data mode ─── */

describe('NowList given records', () => {
  it('takes its columns from the first row, and counts the rows for a screen reader', () => {
    const host = mount(() => <NowList records={ROWS} caption="Incidents" class="mine" />);
    expect(host.querySelector('.ds-list')!.className).toBe('ds-list mine');
    expect(headerTexts(host)).toEqual(['number', 'short_description', 'priority']);
    expect(cellTexts(host)[0]).toEqual(['INC001', 'Printer on fire', '1 - Critical']);
    expect(status(host)).toBe('3 records');
    const table = host.querySelector('table')!;
    expect(document.getElementById(table.getAttribute('aria-labelledby')!)!.textContent).toBe('Incidents');
    // Data mode does not sort or page.
    expect(host.querySelector('.ds-list__sort')).toBeNull();
    expect(host.querySelector('.ds-list__footer')).toBeNull();
    expect(sdk.loadGlideList).not.toHaveBeenCalled();
  });

  it('draws cells as its columns say', () => {
    const columns: NowListColumn[] = [
      { field: 'number', label: 'Number', width: 120, align: 'end' },
      { field: 'priority', raw: true, width: '20%' },
      { field: 'short_description', render: (row) => <b>{row.fields.short_description.value.toUpperCase()}</b> },
      { field: 'active', internalType: 'boolean' },
      { field: 'caller', internalType: 'boolean', render: () => 'mine wins' },
    ];
    const list = [record('a', { number: 'INC001', priority: ['1', '1 - Critical'], short_description: 'hot', active: 'true', caller: ['u1', 'Ada', '/sys_user/u1'] })];
    const host = mount(() => (
      <NowList
        records={list}
        columns={columns}
        typeRenderers={{ boolean: (row, column) => (row.fields[column.field].value === 'true' ? 'Yes' : 'No') }}
      />
    ));
    expect(headerTexts(host)).toEqual(['Number', 'priority', 'short_description', 'active', 'caller']);
    expect(cellTexts(host)[0]).toEqual(['INC001', '1', 'HOT', 'Yes', 'mine wins']);
    const cells = rows(host)[0].querySelectorAll<HTMLElement>('td.ds-list__cell');
    expect(cells[0].style.width).toBe('120px');
    expect(cells[0].getAttribute('data-align')).toBe('end');
    expect(cells[1].style.width).toBe('20%');
    expect(headers(host)[0].style.width).toBe('120px');
    // A link is ours to colour only where the cell is ours to draw.
    expect(cells[4].hasAttribute('data-reference')).toBe(false);
  });

  it('colours a reference as a link', () => {
    const host = mount(() => <NowList records={[record('a', { caller: ['u1', 'Ada', '/sys_user/u1'], number: 'INC001' })]} />);
    const cells = rows(host)[0].querySelectorAll('td.ds-list__cell');
    expect(cells[0].getAttribute('data-reference')).toBe('true');
    expect(cells[1].hasAttribute('data-reference')).toBe(false);
  });

  it('shows its headers and a message when there are no rows', () => {
    const [empty, setEmpty] = createSignal<string | undefined>(undefined);
    const host = mount(() => <NowList records={[]} columns={[{ field: 'number' }, { field: 'state' }]} emptyMessage={empty()} />);
    expect(headerTexts(host)).toEqual(['number', 'state']);
    const cell = host.querySelector<HTMLTableCellElement>('.ds-list__empty-cell')!;
    expect(cell.textContent).toBe('No records.');
    // The two columns and the filter row's leading column.
    expect(cell.colSpan).toBe(3);
    expect(status(host)).toBe('0 records');
    setEmpty('Nothing here');
    flush();
    expect(host.querySelector('.ds-list__empty-cell')!.textContent).toBe('Nothing here');
  });

  it('has no header row with neither rows nor columns', () => {
    const host = mount(() => <NowList records={[]} hideFilter />);
    expect(host.querySelector('thead')).toBeNull();
    expect(host.querySelector<HTMLTableCellElement>('.ds-list__empty-cell')!.colSpan).toBe(1);
  });

  it('opens a row by click or key, but not from a control inside it', () => {
    const onRowClick = vi.fn();
    const columns: NowListColumn[] = [
      { field: 'number' },
      { field: 'go', render: () => <button type="button" class="go">Go</button>, filterable: false },
    ];
    const host = mount(() => <NowList records={ROWS} columns={columns} onRowClick={onRowClick} />);
    const row = rows(host)[1];
    expect(row.tabIndex).toBe(0);
    expect(row.getAttribute('data-clickable')).toBe('true');
    row.querySelector<HTMLElement>('.ds-list__cell-text')!.click();
    expect(onRowClick).toHaveBeenLastCalledWith(ROWS[1]);
    key(row, 'Enter');
    key(row, ' ');
    key(row, 'a');
    expect(onRowClick).toHaveBeenCalledTimes(3);
    row.querySelector<HTMLElement>('.go')!.click();
    key(row.querySelector<HTMLElement>('.go')!, 'Enter');
    row.querySelector<HTMLElement>('.ds-list__cell-menu')!.click();
    expect(onRowClick).toHaveBeenCalledTimes(3);
  });

  it('is not a tab stop without a handler', () => {
    const host = mount(() => <NowList records={ROWS} />);
    expect(rows(host)[0].hasAttribute('tabindex')).toBe(false);
    expect(rows(host)[0].hasAttribute('data-clickable')).toBe(false);
  });

  it('filters the rows as text is typed, and clears', async () => {
    const host = mount(() => <NowList records={ROWS} />);
    await settle();
    const input = named<HTMLInputElement>(host, 'Filter value for short_description');
    type(input, 'printer');
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC001', 'INC003']);
    expect(status(host)).toBe('2 records');
    expect(host.querySelector('.ds-list__filter-badge')!.textContent).toBe('1');
    // The input is the one that was typed in.
    expect(named(host, 'Filter value for short_description')).toBe(input);
    type(input, 'printer on');
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC001']);

    named(host, 'Clear short_description filter').click();
    flush();
    expect(rows(host)).toHaveLength(3);
    expect(input.value).toBe('');
    expect(host.querySelector('.ds-list__filter-badge')).toBeNull();
    expect(host.querySelector('[aria-label="Clear short_description filter"]')).toBeNull();
  });

  it('clears every filter at once', async () => {
    const host = mount(() => <NowList records={ROWS} />);
    await settle();
    expect(host.querySelector('[aria-label="Clear all filters"]')).toBeNull();
    type(named<HTMLInputElement>(host, 'Filter value for short_description'), 'printer');
    type(named<HTMLInputElement>(host, 'Filter value for number'), '003');
    expect(rows(host)).toHaveLength(1);
    expect(host.querySelector('.ds-list__filter-badge')!.textContent).toBe('2');
    named(host, 'Clear all filters').click();
    flush();
    expect(rows(host)).toHaveLength(3);
    expect(named<HTMLInputElement>(host, 'Filter value for number').value).toBe('');
  });

  it('changes the operator from its menu', async () => {
    const host = mount(() => <NowList records={ROWS} />);
    await settle();
    type(named<HTMLInputElement>(host, 'Filter value for number'), 'INC002');
    expect(rows(host)).toHaveLength(1);
    await open(named(host, 'Filter operator for number'));
    await choose(option('is not'));
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC001', 'INC003']);
    // The value is kept across operators that take the same kind of value.
    expect(named<HTMLInputElement>(host, 'Filter value for number').value).toBe('INC002');

    await open(named(host, 'Filter operator for number'));
    await choose(option('is empty'));
    expect(rows(host)).toHaveLength(0);
    expect(host.querySelector('[aria-label="Filter value for number"]')).toBeNull();
    // With no rows left the columns, taken from the rows, are still there.
    expect(headerTexts(host)).toEqual(['number', 'short_description', 'priority']);
    expect(host.querySelector('.ds-list__filter-unary')).not.toBeNull();
  });

  it('filters to a cell\'s value, or away from it, from the cell\'s menu', async () => {
    const host = mount(() => <NowList records={ROWS} />);
    await settle();
    await open(rows(host)[1].querySelectorAll<HTMLElement>('.ds-list__cell-menu')[2]);
    await choose(menuItem('Show matching'));
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC002', 'INC003']);
    await open(rows(host)[0].querySelectorAll<HTMLElement>('.ds-list__cell-menu')[2]);
    await choose(menuItem('Filter out'));
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC001']);
  });

  it('builds a cell\'s menu only when the pointer or focus reaches it', async () => {
    const host = mount(() => <NowList records={ROWS} />);
    await settle();
    const buttons = () => [...host.querySelectorAll<HTMLElement>('.ds-list__cell-menu')];
    expect(buttons()).toHaveLength(9);
    expect(buttons().every((button) => button.getAttribute('aria-haspopup') === 'menu')).toBe(true);
    expect(buttons()[0].getAttribute('aria-label')).toBe('Cell actions for number');
    // Focus moves to the menu's own trigger.
    const plain = buttons()[0];
    plain.focus();
    await settle();
    const trigger = buttons()[0];
    expect(trigger).not.toBe(plain);
    expect(document.activeElement).toBe(trigger);
    expect(buttons()[1].isConnected && buttons()[1].id).toBe('');
    await open(trigger);
    expect(menuItem('Show matching')).toBeDefined();
    await choose(menuItem('Filter out'));
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC002', 'INC003']);
  });

  it('leaves filtering out when asked, for the list or for a column', () => {
    const host = mount(() => <NowList records={ROWS} hideFilter />);
    expect(host.querySelector('.ds-list__filter-row')).toBeNull();
    expect(host.querySelector('.ds-list__toolbar')).toBeNull();
    expect(host.querySelector('.ds-list__cell-menu')).toBeNull();
    expect(host.querySelector('.ds-list__gutter-th')).toBeNull();
    dispose!();
    const second = mount(() => <NowList records={ROWS} columns={[{ field: 'number', filterable: false }, { field: 'priority' }]} />);
    expect(second.querySelector('[aria-label="Filter value for number"]')).toBeNull();
    expect(second.querySelector('[aria-label="Filter value for priority"]')).not.toBeNull();
    expect(second.querySelectorAll('.ds-list__filter-cell')).toHaveLength(2);
  });

  it('hides the filter row from the toolbar, keeping the filters', async () => {
    const [keep, setKeep] = createSignal(false);
    const host = mount(() => <NowList records={ROWS} keepFilterRowMounted={keep()} />);
    await settle();
    type(named<HTMLInputElement>(host, 'Filter value for number'), '002');
    const toggle = named(host, 'Hide filters');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    toggle.click();
    flush();
    expect(toggle.getAttribute('aria-label')).toBe('Show filters');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(host.querySelector('.ds-list__filter-row')).toBeNull();
    expect(host.querySelector('.ds-list__gutter-th')).toBeNull();
    expect(rows(host)).toHaveLength(1);
    expect(host.querySelector('.ds-list__filter-badge')!.textContent).toBe('1');

    // Kept in the page, it is closed to the pointer, the keyboard and a screen reader.
    setKeep(true);
    flush();
    const row = host.querySelector('.ds-list__filter-row')!;
    expect(row.getAttribute('data-state')).toBe('closed');
    expect(row.getAttribute('aria-hidden')).toBe('true');
    expect(row.hasAttribute('inert')).toBe(true);
    expect(host.querySelector('table')!.hasAttribute('data-gutter-collapsed')).toBe(true);
    toggle.click();
    flush();
    expect(row.getAttribute('data-state')).toBe('open');
    expect(row.hasAttribute('aria-hidden')).toBe(false);
    expect(row.hasAttribute('inert')).toBe(false);
    expect(host.querySelector('table')!.hasAttribute('data-gutter-collapsed')).toBe(false);
    expect(named<HTMLInputElement>(host, 'Filter value for number').value).toBe('002');
  });

  it('groups its rows, closed to begin with', () => {
    const host = mount(() => <NowList records={ROWS} defaultGroupBy="priority" />);
    const groups = [...host.querySelectorAll('tbody.ds-list__group')];
    expect(groups.map((group) => group.querySelector('.ds-list__group-label')!.textContent)).toEqual(['1 - Critical', '3 - Moderate']);
    expect(groups.map((group) => group.querySelector('.ds-list__group-count')!.textContent)).toEqual(['1', '2']);
    expect(rows(host)).toHaveLength(0);
    expect(host.querySelector<HTMLTableCellElement>('.ds-list__group-cell')!.colSpan).toBe(4);
    expect(headers(host)[2].querySelector('.ds-list__th-group-icon')).not.toBeNull();

    const toggle = groups[1].querySelector<HTMLElement>('.ds-list__group-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    flush();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC002', 'INC003']);
    expect(rows(host)[0].querySelector('.ds-list__gutter-cell')).not.toBeNull();

    const all = named(host, 'Collapse all groups');
    all.click();
    flush();
    expect(rows(host)).toHaveLength(0);
    expect(all.getAttribute('aria-label')).toBe('Expand all groups');
    all.click();
    flush();
    expect(rows(host)).toHaveLength(3);
  });

  it('groups and ungroups from a header\'s menu, closing the groups again', async () => {
    const host = mount(() => <NowList records={ROWS} columns={[{ field: 'number', groupable: false }, { field: 'priority', label: 'Priority' }]} />);
    await settle();
    expect(host.querySelector('[aria-label="Column options for number"]')).toBeNull();
    await open(named(host, 'Column options for Priority'));
    await choose(menuItem('Group by Priority'));
    expect(host.querySelectorAll('tbody.ds-list__group')).toHaveLength(2);
    host.querySelector<HTMLElement>('.ds-list__group-toggle')!.click();
    flush();
    expect(rows(host)).toHaveLength(1);

    await open(named(host, 'Column options for Priority'));
    await choose(menuItem('Ungroup by Priority'));
    expect(host.querySelector('tbody.ds-list__group')).toBeNull();
    expect(rows(host)).toHaveLength(3);
  });

  it('follows new records', () => {
    const [list, setList] = createSignal(ROWS);
    const host = mount(() => <NowList records={list()} />);
    const first = rows(host)[0];
    setList([ROWS[0], record('z', { number: 'INC009', short_description: 'New', priority: '2' })]);
    flush();
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC001', 'INC009']);
    // A row that stays is not drawn again.
    expect(rows(host)[0]).toBe(first);
    expect(status(host)).toBe('2 records');
  });
});

/* ─── table mode ─── */

describe('NowList given a table', () => {
  it('shows an outline while it loads, then the rows under the layout\'s labels', async () => {
    const answer = deferred<LoadGlideListResult>();
    sdk.loadGlideList.mockReturnValue(answer.promise);
    const host = mount(() => <NowList table="incident" query="active=true" caption="Incidents" view="mobile" />);
    expect(status(host)).toBe('Loading…');
    expect(host.querySelector('.ds-list')!.getAttribute('aria-busy')).toBe('true');
    expect(host.querySelector('.ds-list__caption-text')!.textContent).toBe('Incidents');
    expect(host.querySelectorAll('table[aria-hidden="true"] tbody tr')).toHaveLength(10);
    expect(host.querySelectorAll('table[aria-hidden="true"] thead th')).toHaveLength(4);
    expect(lastRequest()).toMatchObject({ table: 'incident', query: 'active=true', limit: 50, offset: 0, view: 'mobile', filters: {} });
    expect(lastRequest().fields).toBeUndefined();
    expect(lastRequest().orderBy).toBeUndefined();

    answer.resolve(page({ appliedSort: { field: 'number', dir: 'desc' } }));
    await settle();
    expect(host.querySelector('.ds-list')!.hasAttribute('aria-busy')).toBe(false);
    expect(headerTexts(host)).toEqual(['Number', 'Short description', 'Priority']);
    expect(cellTexts(host)[0]).toEqual(['INC001', 'Printer on fire', '1 - Critical']);
    expect(status(host)).toBe('3 of 120 records');
    // The order the instance applied shows until the user sorts.
    expect(headers(host).map((th) => th.getAttribute('aria-sort'))).toEqual(['descending', 'none', 'none']);
    expect(headers(host)[0].querySelector('.ds-list__sort-arrow')!.textContent).toBe('↓');
    expect(host.querySelector('.ds-list__count')!.textContent).toBe('Showing 1-3 of 120');
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(1);
  });

  it('asks only for its columns\' fields, and keeps what they declare', async () => {
    sdk.loadGlideList.mockResolvedValue(page());
    const columns: NowListColumn[] = [
      { field: 'priority', sortable: false, render: (row) => `P${row.fields.priority.value}` },
      { field: 'number', label: 'Ticket' },
      { field: 'actions', render: () => 'x' },
    ];
    const host = mount(() => <NowList table="incident" columns={columns} defaultLimit={20} defaultSort={{ field: 'number', dir: 'desc' }} />);
    expect(host.querySelectorAll('table[aria-hidden="true"] thead th')).toHaveLength(3);
    await settle();
    expect(lastRequest()).toMatchObject({ fields: ['priority', 'number', 'actions'], limit: 20, orderBy: 'number', orderDir: 'desc' });
    expect(headerTexts(host)).toEqual(['Priority', 'Ticket', 'actions']);
    expect(cellTexts(host)[0]).toEqual(['P1', 'INC001', 'x']);
    expect(headers(host).map((th) => th.getAttribute('aria-sort'))).toEqual([null, 'descending', 'none']);
    expect(headers(host)[0].querySelector('.ds-list__sort')).toBeNull();
  });

  it('sorts on the instance from a header, keeping the rows it has while it asks', async () => {
    sdk.loadGlideList.mockResolvedValueOnce(page());
    const host = mount(() => <NowList table="incident" />);
    await settle();
    const filterInput = named(host, 'Filter value for Number');
    const second = deferred<LoadGlideListResult>();
    sdk.loadGlideList.mockReturnValueOnce(second.promise);
    headers(host)[0].querySelector<HTMLElement>('.ds-list__sort')!.click();
    await settle();
    expect(lastRequest()).toMatchObject({ orderBy: 'number', orderDir: 'asc', offset: 0 });
    // The rows wait for the answer. The header does not.
    expect(rows(host)).toHaveLength(3);
    expect(headers(host)[0].getAttribute('aria-sort')).toBe('ascending');
    expect(host.querySelector('.ds-list')!.getAttribute('data-loading')).toBe('true');
    expect(host.querySelector('.ds-list')!.getAttribute('aria-busy')).toBe('true');
    expect(host.querySelector('.ds-list__progress')).not.toBeNull();
    expect(status(host)).toBe('3 of 120 records');

    second.resolve(page({ records: [ROWS[2], ROWS[1]], total: 2 }));
    await settle();
    expect(cellTexts(host).map((row) => row[0])).toEqual(['INC003', 'INC002']);
    expect(host.querySelector('.ds-list')!.hasAttribute('data-loading')).toBe(false);
    expect(host.querySelector('.ds-list__progress')).toBeNull();
    expect(headers(host)[0].getAttribute('aria-sort')).toBe('ascending');
    expect(status(host)).toBe('2 of 2 records');
    // The headers and their filters were not drawn again for the new rows.
    expect(named(host, 'Filter value for Number')).toBe(filterInput);

    sdk.loadGlideList.mockResolvedValue(page());
    headers(host)[0].querySelector<HTMLElement>('.ds-list__sort')!.click();
    await settle();
    expect(lastRequest()).toMatchObject({ orderBy: 'number', orderDir: 'desc' });
    headers(host)[1].querySelector<HTMLElement>('.ds-list__sort')!.click();
    await settle();
    expect(lastRequest()).toMatchObject({ orderBy: 'short_description', orderDir: 'asc' });
  });

  it('pages, and returns to the first page when the size changes', async () => {
    sdk.loadGlideList.mockResolvedValue(page());
    const host = mount(() => <NowList table="incident" defaultLimit={20} pageSizeOptions={[5, 20]} />);
    await settle();
    const pages = () => [...host.querySelectorAll<HTMLElement>('.ds-list__pages > *')].map((item) => item.getAttribute('aria-label') ?? item.textContent);
    expect(pages()).toEqual(['First page', 'Previous page', '1', '2', '3', '4', '5', '6', 'Next page', 'Last page']);
    expect(named<HTMLButtonElement>(host, 'Previous page').disabled).toBe(true);
    expect(host.querySelector('[aria-current="page"]')!.textContent).toBe('1');

    named(host, 'Next page').click();
    await settle();
    expect(lastRequest().offset).toBe(20);
    expect(host.querySelector('[aria-current="page"]')!.textContent).toBe('2');
    expect(host.querySelector('.ds-list__count')!.textContent).toBe('Showing 21-23 of 120');
    named(host, 'Last page').click();
    await settle();
    expect(lastRequest().offset).toBe(100);
    expect(named<HTMLButtonElement>(host, 'Next page').disabled).toBe(true);
    [...host.querySelectorAll<HTMLElement>('.ds-list__page')].find((button) => button.textContent === '3')!.click();
    await settle();
    expect(lastRequest().offset).toBe(40);

    await open(named(host, 'Records per page'));
    expect([...document.querySelectorAll('.ds-select-item')].map((item) => item.textContent)).toEqual(['5', '20']);
    await choose(option('5'));
    expect(lastRequest()).toMatchObject({ limit: 5, offset: 0 });
    expect(pages()).toEqual(['First page', 'Previous page', '1', '2', '…', '24', 'Next page', 'Last page']);
  });

  it('takes more input while a page is still loading', async () => {
    sdk.loadGlideList.mockResolvedValueOnce(page());
    const host = mount(() => <NowList table="incident" defaultLimit={20} />);
    await settle();
    const slow = deferred<LoadGlideListResult>();
    sdk.loadGlideList.mockReturnValue(slow.promise);
    named(host, 'Next page').click();
    await settle();
    expect(lastRequest().offset).toBe(20);
    expect(host.querySelector('.ds-list')!.getAttribute('data-loading')).toBe('true');
    // Text typed now shows now, though the page it will filter is not in.
    const input = named<HTMLInputElement>(host, 'Filter value for Number');
    type(input, 'INC');
    await settle();
    expect(input.value).toBe('INC');
    expect(host.querySelector('[aria-label="Clear Number filter"]')).not.toBeNull();
    // The pager is already on the page asked for, so a second step goes on from it.
    expect(host.querySelector('[aria-current="page"]')!.textContent).toBe('2');
    named(host, 'Next page').click();
    await settle();
    expect(lastRequest().offset).toBe(40);
    slow.resolve(page());
    await settle();
    expect(host.querySelector('[aria-current="page"]')!.textContent).toBe('3');
    expect(host.querySelector('.ds-list')!.hasAttribute('data-loading')).toBe(false);
    expect(input.value).toBe('INC');
  });

  it('offers the next page while a full page comes with no total, and no footer when asked', async () => {
    sdk.loadGlideList.mockResolvedValue(page({ total: undefined }));
    const [hide, setHide] = createSignal(false);
    const host = mount(() => <NowList table="incident" defaultLimit={3} hidePagination={hide()} />);
    await settle();
    expect(host.querySelector('.ds-list__count')!.textContent).toBe('Showing 1-3');
    expect(named<HTMLButtonElement>(host, 'Next page').disabled).toBe(false);
    expect(host.querySelector('[aria-label="Last page"]')).toBeNull();
    expect(status(host)).toBe('3 records');
    setHide(true);
    await settle();
    expect(host.querySelector('.ds-list__footer')).toBeNull();
  });

  it('has nothing to page with no rows, but says so', async () => {
    sdk.loadGlideList.mockResolvedValue(page({ records: [], total: 0 }));
    const host = mount(() => <NowList table="incident" />);
    await settle();
    expect(host.querySelector('.ds-list__count')!.textContent).toBe('Showing 0-0 of 0');
    expect(host.querySelector('.ds-list__pages')).toBeNull();
    expect(host.querySelector('.ds-list__pagesize')).toBeNull();
    expect(headerTexts(host)).toEqual(['Number', 'Short description', 'Priority']);
    expect(host.querySelector('.ds-list__empty-cell')!.textContent).toBe('No records.');
  });

  it('applies typed filter text on Enter, from the first page', async () => {
    sdk.loadGlideList.mockResolvedValue(page());
    const host = mount(() => <NowList table="incident" defaultLimit={3} />);
    await settle();
    named(host, 'Next page').click();
    await settle();
    expect(lastRequest().offset).toBe(3);
    const calls = sdk.loadGlideList.mock.calls.length;

    const input = named<HTMLInputElement>(host, 'Filter value for Short description');
    type(input, 'printer');
    await settle();
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(calls);
    expect(named(host, 'Clear Short description filter')).not.toBeNull();
    key(input, 'Enter', { isComposing: true });
    await settle();
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(calls);
    key(input, 'Enter');
    await settle();
    expect(lastRequest()).toMatchObject({ offset: 0, filters: { short_description: { operator: 'contains', value: 'printer' } } });
    expect(input.value).toBe('printer');
    expect(host.querySelector('.ds-list__filter-badge')!.textContent).toBe('1');
    // Enter again with nothing changed asks nothing.
    key(input, 'Enter');
    await settle();
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(calls + 1);

    // Text typed elsewhere and not applied survives another column's filter.
    const other = named<HTMLInputElement>(host, 'Filter value for Number');
    type(other, 'INC');
    type(input, 'toner');
    key(input, 'Enter');
    await settle();
    expect(other.value).toBe('INC');
    // "Clear all" drops it too.
    named(host, 'Clear all filters').click();
    await settle();
    expect(lastRequest().filters).toEqual({});
    expect(other.value).toBe('');
    expect(input.value).toBe('');
  });

  it('filters a choice column by a checklist of its stored values', async () => {
    sdk.loadGlideList.mockResolvedValue(page());
    sdk.fetchListFilterChoiceOptionsBatch.mockResolvedValue({
      priority: [
        { value: '', label: '-- None --' },
        { value: '1', label: '1 - Critical' },
        { value: '3', label: '3 - Moderate' },
      ],
    });
    const host = mount(() => <NowList table="incident" />);
    await settle();
    expect(sdk.fetchListFilterChoiceOptionsBatch).toHaveBeenCalledTimes(1);
    expect(sdk.fetchListFilterChoiceOptionsBatch.mock.calls[0][0]).toMatchObject({ table: 'incident', fields: ['priority'] });
    expect(host.querySelector('[aria-label="Filter operator for Priority"]')).toBeNull();
    const trigger = named(host, 'Filter value for Priority');
    expect(trigger.textContent).toBe('Value');
    expect(trigger.hasAttribute('data-placeholder')).toBe(true);

    await open(trigger);
    const boxes = () => [...document.querySelectorAll<HTMLElement>('.ds-list__filter-multiselect [role=checkbox]')];
    expect(boxes()).toHaveLength(2);
    boxes()[1].click();
    await settle();
    expect(lastRequest().filters).toEqual({ priority: { operator: 'in', value: '3' } });
    expect(trigger.textContent).toBe('3 - Moderate');
    expect(boxes()[1].getAttribute('aria-checked')).toBe('true');
    boxes()[0].click();
    await settle();
    expect(lastRequest().filters).toEqual({ priority: { operator: 'in', value: '3,1' } });
    expect(trigger.textContent).toBe('2 selected');
    const [all, none] = document.querySelectorAll<HTMLElement>('.ds-list__filter-multiselect-actions button');
    none.click();
    await settle();
    // Nothing ticked filters nothing, so nothing is asked for.
    expect(lastRequest().filters).toEqual({});
    expect(trigger.textContent).toBe('Value');
    all.click();
    await settle();
    expect(lastRequest().filters).toEqual({ priority: { operator: 'in', value: '1,3' } });
  });

  it('matches typed text against a reference\'s display field, and a date by a date', async () => {
    sdk.loadGlideList.mockResolvedValue(
      page({
        columns: [
          layout('assigned_to', 'Assigned to', { internalType: 'reference', referenceDisplayField: 'name' }),
          layout('opened_at', 'Opened', { internalType: 'glide_date_time' }),
          layout('active', 'Active', { internalType: 'boolean' }),
        ],
        records: [record('a', { assigned_to: ['u1', 'Ada', '/u1'], opened_at: '2026-12-01 09:00:00', active: 'true' })],
      }),
    );
    const host = mount(() => <NowList table="incident" />);
    await settle();
    const who = named<HTMLInputElement>(host, 'Filter value for Assigned to');
    type(who, 'ada');
    key(who, 'Enter');
    await settle();
    expect(lastRequest().filters).toEqual({ assigned_to: { operator: 'contains', value: 'ada', queryField: 'assigned_to.name' } });

    // A date picked from the browser's picker applies at once.
    const date = named<HTMLInputElement>(host, 'Filter date for Opened');
    expect(date.type).toBe('date');
    type(date, '2026-12-01');
    await settle();
    expect(lastRequest().filters!.opened_at).toEqual({ operator: 'on', value: '2026-12-01' });
    // A typed one waits for Enter, or for focus to leave.
    key(date, '2');
    type(date, '2026-12-02');
    await settle();
    expect(lastRequest().filters!.opened_at.value).toBe('2026-12-01');
    date.dispatchEvent(new FocusEvent('blur'));
    await settle();
    expect(lastRequest().filters!.opened_at.value).toBe('2026-12-02');

    await open(named(host, 'Filter operator for Opened'));
    await choose(option('between'));
    // Half a range filters nothing yet, so nothing of it is asked for.
    expect(lastRequest().filters!.opened_at).toBeUndefined();
    type(named<HTMLInputElement>(host, 'Filter to date for Opened'), '2026-12-09');
    await settle();
    expect(lastRequest().filters!.opened_at.value).toBe('2026-12-02,2026-12-09');
    expect(named<HTMLInputElement>(host, 'Filter from date for Opened').value).toBe('2026-12-02');

    await open(named(host, 'Filter value for Active'));
    await choose(option('false'));
    expect(lastRequest().filters!.active).toEqual({ operator: 'is', value: 'false' });
  });

  it('groups on the instance, and pages through the groups', async () => {
    const group = (value: string, label: string, count: number, records: ListRecord[]) => ({ value, label, field: 'priority', count, records });
    sdk.loadGlideList.mockResolvedValue(
      page({ records: ROWS, total: 120, groups: [group('1', '1 - Critical', 40, [ROWS[0]]), group('', '', 7, [ROWS[1]])], groupCount: 5 }),
    );
    const host = mount(() => <NowList table="incident" query="active=true^GROUPBYpriority" defaultLimit={10} />);
    await settle();
    expect(lastRequest()).toMatchObject({ groupBy: 'priority', limit: 10, offset: 0 });
    const labels = () => [...host.querySelectorAll('.ds-list__group-toggle')].map((toggle) => toggle.textContent);
    expect(labels()).toEqual(['1 - Critical40', '(empty)7']);
    expect(host.querySelector('.ds-list__count')!.textContent).toBe('Showing 1-2 of 5 groups');
    expect(named(host, 'Rows per group')).not.toBeNull();
    expect(host.querySelector('.ds-list__pagesize')!.textContent).toContain('rows per group');
    // Two groups came of five, so the instance pages groups by two.
    named(host, 'Next page').click();
    await settle();
    expect(lastRequest().offset).toBe(2);
    expect(host.querySelector('[aria-current="page"]')!.textContent).toBe('2');
    expect([...host.querySelectorAll('.ds-list__pages .ds-list__page')].map((button) => button.textContent).filter(Boolean)).toEqual(['1', '2', '3']);

    // A group chosen from a header wins over the query's, from the first page.
    sdk.loadGlideList.mockResolvedValue(page());
    await open(named(host, 'Column options for Priority'));
    await choose(menuItem('Ungroup by Priority'));
    expect(lastRequest().groupBy).toBeUndefined();
    expect(lastRequest().offset).toBe(0);
    expect(host.querySelector('.ds-list__count')!.textContent).toBe('Showing 1-3 of 120');
  });

  it('follows its query, from the first page', async () => {
    sdk.loadGlideList.mockResolvedValue(page());
    const [query, setQuery] = createSignal('active=true');
    const host = mount(() => <NowList table="incident" query={query()} defaultLimit={3} defaultGroupBy={undefined} />);
    await settle();
    named(host, 'Next page').click();
    await settle();
    expect(lastRequest().offset).toBe(3);
    setQuery('active=false');
    await settle();
    expect(lastRequest()).toMatchObject({ query: 'active=false', offset: 0 });
  });

  it('shows a banner when a load fails, tells its handler once, and recovers', async () => {
    sdk.loadGlideList.mockRejectedValue(new Error('GlideListLayout resolver: no such table'));
    const onError = vi.fn();
    const [table, setTable] = createSignal('nope');
    const host = mount(() => <NowList table={table()} caption="Things" onError={onError} />);
    await settle();
    const banner = host.querySelector('.ds-list__error [role=alert]')!;
    // What failed is for the handler, not for the reader.
    expect(banner.textContent).toBe("Couldn't load this list.");
    expect(host.querySelector('.ds-list__caption-text')!.textContent).toBe('Things');
    expect(status(host)).toBe('');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toMatchObject({ table: 'nope', error: 'GlideListLayout resolver: no such table' });

    sdk.loadGlideList.mockResolvedValue(page());
    setTable('incident');
    await settle();
    expect(host.querySelector('.ds-list__error')).toBeNull();
    expect(rows(host)).toHaveLength(3);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(2);

    // A later failure is another failure.
    sdk.loadGlideList.mockRejectedValue(new Error('gone'));
    named(host, 'Refresh').click();
    await settle();
    expect(host.querySelector('.ds-list__error')).not.toBeNull();
    expect(onError).toHaveBeenCalledTimes(2);
    expect(onError.mock.calls[1][0].error).toBe('gone');
  });

  it('leaves its banner out when the handler takes the failure, and logs one nobody handles', async () => {
    sdk.loadGlideList.mockRejectedValue(new Error('boom'));
    const host = mount(() => <NowList table="incident" errorMessage="Try later" onError={(event) => event.preventDefault()} />);
    await settle();
    expect(host.querySelector('.ds-list')).not.toBeNull();
    expect(host.querySelector('.ds-list__error')).toBeNull();
    dispose!();

    const second = mount(() => <NowList table="incident" errorMessage="Try later" />);
    await settle();
    expect(second.querySelector('.ds-list__error')!.textContent).toBe('Try later');
    expect(reported()).toEqual(['[sn-solid-components] NowList failed to load incident: boom']);
    error.mockClear();
  });

  it('refreshes from the toolbar, and from a cell', async () => {
    sdk.loadGlideList.mockResolvedValue(page());
    const columns: NowListColumn[] = [
      { field: 'number' },
      { field: 'go', filterable: false, render: (_row, list) => <button type="button" class="again" onClick={() => void list.reload()}>Again</button> },
    ];
    const host = mount(() => <NowList table="incident" columns={columns} />);
    await settle();
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(1);
    named(host, 'Refresh').click();
    await settle();
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(2);
    sdk.loadGlideList.mockResolvedValue(page({ records: [ROWS[0]], total: 1 }));
    host.querySelector<HTMLElement>('.again')!.click();
    await settle();
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(3);
    expect(rows(host)).toHaveLength(1);
    expect(lastRequest()).toMatchObject({ offset: 0, fields: ['number', 'go'] });
  });

  describe('Edit columns', () => {
    const AVAILABLE = [
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'priority', label: 'Priority', isReference: false },
      { field: 'state', label: 'State', isReference: false },
      { field: 'caller_id', label: 'Caller', isReference: true },
    ];
    const dialog = () => document.querySelector<HTMLElement>('.ds-list-columns')!;
    const box = (label: string) => named(dialog(), `${label} columns`);
    const items = (label: string) => [...box(label).querySelectorAll<HTMLElement>('[role=option]')];
    const texts = (label: string) => items(label).map((item) => item.textContent);
    const picked = (label: string) => items(label).filter((item) => item.getAttribute('aria-selected') === 'true').map((item) => item.textContent);
    const button = (label: string) => named<HTMLButtonElement>(dialog(), label);
    const save = () => [...dialog().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Save' || b.textContent === 'Saving…')!;
    const click = (target: HTMLElement, more: MouseEventInit = {}) => {
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, ...more }));
      flush();
    };

    const openDialog = async (view: () => unknown) => {
      sdk.loadGlideList.mockResolvedValue(page());
      const host = mount(view);
      await settle();
      named(host, 'Edit columns').click();
      await settle();
      // The dialog takes focus after the next paint. Wait for that, so it
      // doesn't land in the middle of what a test does next.
      await vi.waitFor(() => expect(document.activeElement).toBe(named(dialog(), 'Find a column')));
      return host;
    };

    it('lists the table\'s fields beside the columns shown', async () => {
      const answer = deferred<typeof AVAILABLE>();
      sdk.fetchAvailableColumns.mockReturnValue(answer.promise);
      await openDialog(() => <NowList table="incident" />);
      expect(dialog().textContent).toContain('Loading fields…');
      // The columns shown are there before the instance answers.
      expect(texts('Selected')).toEqual(['Number', 'Short description', 'Priority']);
      answer.resolve(AVAILABLE);
      await settle();
      expect(sdk.fetchAvailableColumns.mock.calls[0][0]).toMatchObject({ table: 'incident' });
      expect(texts('Available')).toEqual(['State', 'Caller']);
      expect(button('Add to selected columns').disabled).toBe(true);
      expect(button('Remove from selected columns').disabled).toBe(true);
      expect(button('Move up').disabled).toBe(true);
    });

    it('moves fields across and reorders them, by pointer', async () => {
      sdk.fetchAvailableColumns.mockResolvedValue(AVAILABLE);
      await openDialog(() => <NowList table="incident" />);
      click(items('Available')[0]);
      click(items('Available')[1], { shiftKey: true });
      expect(picked('Available')).toEqual(['State', 'Caller']);
      button('Add to selected columns').click();
      await settle();
      expect(texts('Selected')).toEqual(['Number', 'Short description', 'Priority', 'State', 'Caller']);
      expect(texts('Available')).toEqual([]);
      expect(box('Available').textContent).toBe('No matching columns.');
      // Focus and the selection follow what moved.
      expect(document.activeElement).toBe(box('Selected'));
      expect(picked('Selected')).toEqual(['State', 'Caller']);

      expect(button('Move down').disabled).toBe(true);
      button('Move up').click();
      await settle();
      expect(texts('Selected')).toEqual(['Number', 'Short description', 'State', 'Caller', 'Priority']);

      click(items('Selected')[0]);
      click(items('Selected')[4], { metaKey: true });
      expect(picked('Selected')).toEqual(['Number', 'Priority']);
      button('Remove from selected columns').click();
      await settle();
      expect(texts('Selected')).toEqual(['Short description', 'State', 'Caller']);
      expect(picked('Available')).toEqual(['Number', 'Priority']);

      items('Available')[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await settle();
      expect(texts('Selected')).toEqual(['Short description', 'State', 'Caller', 'Number']);
    });

    it('works from the keyboard', async () => {
      sdk.fetchAvailableColumns.mockResolvedValue(AVAILABLE);
      await openDialog(() => <NowList table="incident" />);
      const available = box('Available');
      available.focus();
      expect(available.hasAttribute('aria-activedescendant')).toBe(false);
      key(available, 'ArrowDown');
      expect(document.getElementById(available.getAttribute('aria-activedescendant')!)!.textContent).toBe('State');
      expect(items('Available')[0].getAttribute('data-focused')).toBe('true');
      key(available, 'ArrowDown', { shiftKey: true });
      expect(picked('Available')).toEqual(['State', 'Caller']);
      key(available, 'ArrowLeft');
      expect(texts('Available')).toHaveLength(2);
      key(available, 'ArrowRight');
      await settle();
      expect(texts('Selected')).toEqual(['Number', 'Short description', 'Priority', 'State', 'Caller']);

      const selected = box('Selected');
      key(selected, 'ArrowUp');
      expect(picked('Selected')).toEqual(['Priority']);
      key(selected, ' ');
      expect(picked('Selected')).toEqual([]);
      key(selected, 'Enter');
      await settle();
      expect(texts('Available')).toEqual(['Priority']);
      expect(document.activeElement).toBe(available);
    });

    it('searches both lists, and moves only what is in view', async () => {
      sdk.fetchAvailableColumns.mockResolvedValue(AVAILABLE);
      await openDialog(() => <NowList table="incident" />);
      click(items('Available')[0]);
      expect(button('Add to selected columns').disabled).toBe(false);
      const search = named<HTMLInputElement>(dialog(), 'Find a column');
      type(search, 'CALL');
      expect(texts('Available')).toEqual(['Caller']);
      expect(texts('Selected')).toEqual([]);
      expect(box('Selected').textContent).toBe('No matching columns.');
      // "State" was selected and is now hidden: there is nothing a click would move.
      expect(button('Add to selected columns').disabled).toBe(true);
      named(dialog(), 'Clear search').click();
      flush();
      expect(search.value).toBe('');
      expect(texts('Available')).toEqual(['State', 'Caller']);
      expect(picked('Available')).toEqual([]);
    });

    it('saves the selection on the instance, loads again and shows it', async () => {
      sdk.fetchAvailableColumns.mockResolvedValue(AVAILABLE);
      const saved = deferred<void>();
      sdk.saveListColumns.mockReturnValue(saved.promise);
      const host = await openDialog(() => (
        <NowList table="incident" view="mine" columns={[{ field: 'number', width: 90 }, { field: 'actions', label: 'Do', render: () => 'x', filterable: false }]} />
      ));
      // A column of the caller's that the instance does not list keeps its place.
      expect(texts('Selected')).toEqual(['Number', 'Do']);
      click(items('Available')[2]);
      button('Add to selected columns').click();
      await settle();
      save().click();
      await settle();
      expect(save().textContent).toBe('Saving…');
      expect(save().disabled).toBe(true);
      // Only fields the table has are saved.
      expect(sdk.saveListColumns.mock.calls[0][0]).toMatchObject({ table: 'incident', view: 'mine', fields: ['number', 'state'] });
      sdk.loadGlideList.mockResolvedValue(page({ columns: [...LAYOUT, layout('state', 'State')], records: [record('a', { number: 'INC001', state: ['2', 'In progress'] })] }));
      saved.resolve();
      await settle();
      expect(document.querySelector('.ds-list-columns')).toBeNull();
      expect(lastRequest().fields).toEqual(['number', 'actions', 'state']);
      expect(headerTexts(host)).toEqual(['Number', 'Do', 'State']);
      expect(cellTexts(host)[0]).toEqual(['INC001', 'x', 'In progress']);
      expect(headers(host)[0].style.width).toBe('90px');
    });

    it('shows a failed save and stays open', async () => {
      sdk.fetchAvailableColumns.mockResolvedValue(AVAILABLE);
      sdk.saveListColumns.mockRejectedValue(new Error('403'));
      await openDialog(() => <NowList table="incident" />);
      save().click();
      await settle();
      expect(dialog().textContent).toContain("Couldn't save columns: 403");
      expect(save().disabled).toBe(false);
    });

    it('hands the selection to a handler that takes it over', async () => {
      sdk.fetchAvailableColumns.mockRejectedValue(new Error('offline'));
      const render = () => 'x';
      const onColumnsChange = vi.fn((_columns: NowListColumn[], event: { preventDefault: () => void }) => event.preventDefault());
      await openDialog(() => <NowList table="incident" columns={[{ field: 'number', render }, { field: 'priority' }]} onColumnsChange={onColumnsChange} />);
      expect(dialog().textContent).toContain("Couldn't load the field list: offline");
      click(items('Selected')[1]);
      button('Move up').click();
      await settle();
      save().click();
      await settle();
      const [columns] = onColumnsChange.mock.calls[0];
      expect(columns.map((column) => column.field)).toEqual(['priority', 'number']);
      expect(columns[1].render).toBe(render);
      expect(sdk.saveListColumns).not.toHaveBeenCalled();
      expect(document.querySelector('.ds-list-columns')).toBeNull();
      expect(sdk.loadGlideList).toHaveBeenCalledTimes(1);
    });

    it('cannot save with nothing selected, and starts afresh each time it opens', async () => {
      sdk.fetchAvailableColumns.mockResolvedValue(AVAILABLE);
      const host = await openDialog(() => <NowList table="incident" />);
      click(items('Selected')[0]);
      click(items('Selected')[2], { shiftKey: true });
      button('Remove from selected columns').click();
      await settle();
      expect(box('Selected').textContent).toBe('No columns selected.');
      expect(save().disabled).toBe(true);
      [...dialog().querySelectorAll<HTMLElement>('button')].find((b) => b.textContent === 'Cancel')!.click();
      await settle(20);
      expect(document.querySelector('.ds-list-columns')).toBeNull();
      named(host, 'Edit columns').click();
      await settle();
      expect(texts('Selected')).toEqual(['Number', 'Short description', 'Priority']);
      expect(sdk.fetchAvailableColumns).toHaveBeenCalledTimes(2);
      await vi.waitFor(() => expect(document.activeElement).toBe(named(dialog(), 'Find a column')));
    });
  });
});

describe('NowList, found in review', () => {
  const fresh = () => page({ records: ROWS.map((row) => ({ ...row })) });

  it('keeps each row, and focus in it, across a refresh that brings the same records', async () => {
    sdk.loadGlideList.mockImplementation(async () => fresh());
    const host = mount(() => <NowList table="incident" onRowClick={() => {}} />);
    await settle();
    const before = rows(host);
    before[1].focus();
    named(host, 'Refresh').click();
    await settle();
    expect(sdk.loadGlideList).toHaveBeenCalledTimes(2);
    expect(rows(host)[0]).toBe(before[0]);
    expect(document.activeElement).toBe(before[1]);
  });

  it('keeps the headers and a filter draft when columns written inline are read again', async () => {
    sdk.loadGlideList.mockImplementation(async () => fresh());
    const W = { n: '8rem' };
    const host = mount(() => (
      <NowList
        table="incident"
        defaultLimit={20}
        columns={[{ field: 'number', width: W.n, render: (row) => row.fields.number.value }, { field: 'short_description' }]}
      />
    ));
    await settle();
    const input = named<HTMLInputElement>(host, 'Filter value for Short description');
    type(input, 'draft text');
    named(host, 'Next page').click();
    await settle();
    expect(lastRequest().offset).toBe(20);
    expect(named(host, 'Filter value for Short description')).toBe(input);
    expect(input.value).toBe('draft text');
  });

  it('starts over for another table: no filter, sort or page of the last one', async () => {
    sdk.loadGlideList.mockImplementation(async () => fresh());
    const [table, setTable] = createSignal('incident');
    const host = mount(() => <NowList table={table()} />);
    await settle();
    const input = named<HTMLInputElement>(host, 'Filter value for Number');
    type(input, 'INC');
    key(input, 'Enter');
    await settle();
    host.querySelector<HTMLElement>('th[aria-sort] button, th button.ds-list__sort')?.click();
    await settle();
    expect(lastRequest().filters).toEqual({ number: { operator: 'contains', value: 'INC' } });
    setTable('problem');
    await settle();
    expect(lastRequest()).toMatchObject({ table: 'problem', filters: {}, offset: 0 });
    expect(lastRequest().orderBy).toBeUndefined();
  });

  it('reverses the order the instance applied on the first click of that header', async () => {
    sdk.loadGlideList.mockImplementation(async () => page({ appliedSort: { field: 'number', dir: 'asc' } }));
    const host = mount(() => <NowList table="incident" />);
    await settle();
    const header = host.querySelector<HTMLElement>('th[aria-sort="ascending"]')!;
    (header.querySelector('button') ?? header).click();
    await settle();
    expect(lastRequest()).toMatchObject({ orderBy: 'number', orderDir: 'desc' });
  });

  it('stays on its page when a filter that filters nothing changes', async () => {
    sdk.loadGlideList.mockImplementation(async () => fresh());
    const host = mount(() => <NowList table="incident" defaultLimit={20} />);
    await settle();
    named(host, 'Next page').click();
    await settle();
    const calls = sdk.loadGlideList.mock.calls.length;
    await open(named(host, 'Filter operator for Number'));
    await choose(option('starts with'));
    expect(sdk.loadGlideList.mock.calls.length).toBe(calls);
    expect(lastRequest().offset).toBe(20);
  });

  it('shows a choice column filtered out as that, with its operator, not as a checklist of the opposite', async () => {
    sdk.loadGlideList.mockImplementation(async () => fresh());
    sdk.fetchListFilterChoiceOptionsBatch.mockResolvedValue({
      priority: [
        { value: '1', label: '1 - Critical' },
        { value: '3', label: '3 - Moderate' },
      ],
    });
    const host = mount(() => <NowList table="incident" />);
    await settle();
    await open(rows(host)[1].querySelectorAll<HTMLElement>('.ds-list__cell-menu')[2]);
    await choose(menuItem('Show matching'));
    expect(lastRequest().filters).toEqual({ priority: { operator: 'in', value: '3' } });
    expect(named(host, 'Filter value for Priority').textContent).toBe('3 - Moderate');
    await open(rows(host)[0].querySelectorAll<HTMLElement>('.ds-list__cell-menu')[2]);
    await choose(menuItem('Filter out'));
    // Rows with no priority stay, as "is not" keeps them.
    expect(lastRequest().filters).toEqual({ priority: { operator: 'isnot', value: '1' } });
    expect(host.querySelector('.ds-list__filter-multiselect, [role=checkbox]')).toBeNull();
    expect(named(host, 'Filter operator for Priority').textContent).toContain('is not');
    named(host, 'Clear Priority filter').click();
    await settle();
    expect(host.querySelector('[aria-label="Filter operator for Priority"]')).toBeNull();
    expect(named(host, 'Filter value for Priority').textContent).toBe('Value');
  });

  it('moves focus to the filter when its clear button goes', async () => {
    sdk.loadGlideList.mockImplementation(async () => fresh());
    const host = mount(() => <NowList table="incident" />);
    await settle();
    const input = named<HTMLInputElement>(host, 'Filter value for Number');
    type(input, 'INC');
    key(input, 'Enter');
    await settle();
    const clear = named(host, 'Clear Number filter');
    clear.focus();
    clear.click();
    await settle();
    expect(clear.isConnected).toBe(false);
    expect(host.contains(document.activeElement)).toBe(true);
    expect(document.activeElement!.closest('.ds-list__filter')).not.toBeNull();
  });

  it('counts nothing, not a range, on a page past the end', async () => {
    sdk.loadGlideList.mockResolvedValueOnce(page()).mockResolvedValue(page({ records: [], total: 30 }));
    const host = mount(() => <NowList table="incident" defaultLimit={20} />);
    await settle();
    named(host, 'Last page').click();
    await settle();
    expect(host.textContent).not.toMatch(/Showing 0-\d\d/);
  });
});
