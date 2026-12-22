/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowList.test.tsx
 * at 201bb4d: its "cell actions", "table mode cell actions" and "table mode
 * refresh" blocks. See ./README.md, and ./NowList.test.tsx for how the loader
 * stands in for upstream's mocked `useGlideList` hook.
 *
 * Changed for Solid: a cell's menu is opened with `openCellActions` (see
 * NowList.fixture.ts). Upstream's hook hands the list a `reload` the tests
 * spy on; ours reloads by asking the loader again, so "reload was called
 * once" is "the loader was asked once more".
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListRecord } from '@servicenow/ui-sdk';
import { render, screen, userEvent, within } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@servicenow/ui-sdk')>()),
  loadGlideList: vi.fn(),
  fetchListFilterChoiceOptionsBatch: vi.fn(),
  fetchAvailableColumns: vi.fn(),
  saveListColumns: vi.fn(),
}));

import { NowList } from '../../../src/ui/NowList';
import {
  assertElement,
  change,
  click,
  expectLastRequest,
  keyDown,
  makeRecord,
  mount,
  openCellActions,
  requests,
  resetSdk,
  serve,
  settle,
} from './NowList.fixture';

beforeEach(resetSdk);

describe('NowList — cell actions', () => {
  const records: ListRecord[] = [
    makeRecord('1', {
      number: { value: 'INC001', displayValue: 'INC001' },
      short_description: { value: 'Email server down', displayValue: 'Email server down' },
    }),
    makeRecord('2', {
      number: { value: 'INC002', displayValue: 'INC002' },
      short_description: { value: 'Printer offline', displayValue: 'Printer offline' },
    }),
  ];

  it('shows a cell actions trigger for a filterable cell with a value', () => {
    const { container } = render(() => <NowList records={records} columns={[{ field: 'number' }]} />);
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    expect(within(cell).getByRole('button', { name: /cell actions/i })).toBeInTheDocument();
  });

  it('omits the trigger for a column opted out of filtering', () => {
    const { container } = render(() => <NowList records={records} columns={[{ field: 'number', filterable: false }]} />);
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    expect(within(cell).queryByRole('button', { name: /cell actions/i })).toBeNull();
  });

  it('omits the trigger when the cell has no value', () => {
    const rec: ListRecord[] = [makeRecord('1', { name: { value: 'Alice', displayValue: 'Alice' } })];
    const { container } = render(() => <NowList records={rec} columns={[{ field: 'name' }, { field: 'missing' }]} />);
    const cells = container.querySelectorAll('.ds-list__cell');
    expect(within(assertElement(cells[0])).getByRole('button', { name: /cell actions/i })).toBeInTheDocument();
    expect(within(assertElement(cells[1])).queryByRole('button', { name: /cell actions/i })).toBeNull();
  });

  it('omits the trigger entirely when hideFilter is set', () => {
    const { container } = render(() => <NowList records={records} columns={[{ field: 'number' }]} hideFilter />);
    expect(container.querySelector('.ds-list__cell-menu')).toBeNull();
  });

  it('names each cell menu button after its column', () => {
    render(() => (
      <NowList
        records={records}
        columns={[{ field: 'short_description', label: 'Short description' }, { field: 'number' }]}
      />
    ));
    const names = new Set(
      screen.getAllByRole('button', { name: /^cell actions/i }).map((button) => button.getAttribute('aria-label')),
    );
    expect(names).toEqual(new Set(['Cell actions for Short description', 'Cell actions for number']));
  });

  it('narrows to matching rows when Show matching is selected', async () => {
    const { container } = render(() => (
      <NowList
        records={records}
        columns={[{ field: 'number' }, { field: 'short_description', label: 'Short description' }]}
      />
    ));
    const descCell = container.querySelectorAll('.ds-list__cell')[1];
    await openCellActions(assertElement(descCell));
    await userEvent.click(screen.getByRole('menuitem', { name: /show matching/i }));
    expect(screen.getByText('INC001')).toBeInTheDocument();
    expect(screen.queryByText('INC002')).toBeNull();
  });

  it('excludes matching rows when Filter out is selected', async () => {
    const { container } = render(() => (
      <NowList
        records={records}
        columns={[{ field: 'number' }, { field: 'short_description', label: 'Short description' }]}
      />
    ));
    const descCell = container.querySelectorAll('.ds-list__cell')[1];
    await openCellActions(assertElement(descCell));
    await userEvent.click(screen.getByRole('menuitem', { name: /filter out/i }));
    expect(screen.queryByText('INC001')).toBeNull();
    expect(screen.getByText('INC002')).toBeInTheDocument();
  });

  it('does not trigger onRowClick when a cell action is selected', async () => {
    // The trigger and the menu (portaled to <body>) both sit inside the
    // clickable <tr> in the React tree, so a click on either would also
    // bubble up to onRowClick without the menu stopping propagation.
    const onRowClick = vi.fn();
    const { container } = render(() => (
      <NowList records={records} columns={[{ field: 'number' }]} onRowClick={onRowClick} />
    ));
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    await openCellActions(cell);
    await userEvent.click(screen.getByRole('menuitem', { name: /show matching/i }));
    expect(onRowClick).not.toHaveBeenCalled();
    // And the action did run: the other row is filtered away.
    expect(screen.queryByText('INC002')).toBeNull();
  });

  it('does not trigger onRowClick when a cell action is opened/selected via keyboard', async () => {
    // Opening the trigger and selecting an item with Enter are keydown
    // events, not clicks — a separate bubbling path from the click case
    // above, so it needs its own test.
    const onRowClick = vi.fn();
    const { container } = render(() => (
      <NowList records={records} columns={[{ field: 'number' }]} onRowClick={onRowClick} />
    ));
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    const trigger = within(cell).getByRole('button', { name: /cell actions/i });
    trigger.focus();
    await settle();
    await userEvent.keyboard('{Enter}'); // opens the menu
    await userEvent.keyboard('{Enter}'); // selects the focused "Show matching" item
    expect(onRowClick).not.toHaveBeenCalled();
    // And the action did run: the other row is filtered away.
    expect(screen.queryByText('INC002')).toBeNull();
  });
});

describe('NowList — table mode cell actions', () => {
  const records = [
    makeRecord('1', {
      short_description: { value: 'Email server down', displayValue: 'Email server down' },
    }),
  ];
  const columns = [{ name: 'short_description', label: 'Short description', internalType: 'string', sortable: true }];

  function renderList() {
    serve({ records, total: 1, columns });
    return mount(() => (
      <NowList table="incident" columns={[{ field: 'short_description', label: 'Short description' }]} />
    ));
  }

  it('sends an equality filter to the loader when Show matching is selected', async () => {
    const { container } = await renderList();
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    await openCellActions(cell);
    await userEvent.click(screen.getByRole('menuitem', { name: /show matching/i }));
    expectLastRequest('incident', { filters: { short_description: { operator: 'is', value: 'Email server down' } } });
  });

  it('sends a not-equal filter to the loader when Filter out is selected', async () => {
    const { container } = await renderList();
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    await openCellActions(cell);
    await userEvent.click(screen.getByRole('menuitem', { name: /filter out/i }));
    expectLastRequest('incident', { filters: { short_description: { operator: 'isnot', value: 'Email server down' } } });
  });

  it('replaces rather than merges with an existing filter on the same field', async () => {
    const { container } = await renderList();
    const input = screen.getByRole('textbox', { name: /filter value for short description/i });
    change(input, 'printer');
    keyDown(input, { key: 'Enter' });
    expectLastRequest('incident', { filters: { short_description: { operator: 'contains', value: 'printer' } } });
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    await openCellActions(cell);
    await userEvent.click(screen.getByRole('menuitem', { name: /show matching/i }));
    expectLastRequest('incident', { filters: { short_description: { operator: 'is', value: 'Email server down' } } });
  });
});

/* ─── table mode: refresh ─── */

describe('NowList — table mode refresh', () => {
  const records = [makeRecord('1', { number: { value: 'INC001', displayValue: 'INC001' } })];
  const columns = [{ name: 'number', label: 'Number', internalType: 'string', sortable: true }];

  it('offers a Refresh toolbar button that re-runs the loader', async () => {
    serve({ records, total: 1, columns });
    await mount(() => <NowList table="incident" columns={[{ field: 'number', label: 'Number' }]} />);
    const before = requests();
    await userEvent.click(screen.getByRole('button', { name: /refresh/i }));
    await settle();
    expect(requests() - before).toBe(1);
  });

  it("gives a column's render a refetch that re-runs the loader", async () => {
    serve({ records, total: 1, columns });
    await mount(() => (
      <NowList
        table="incident"
        columns={[
          {
            field: 'actions',
            render: (_r, list) => (
              <button type="button" onClick={list.reload}>
                Reload row
              </button>
            ),
          },
        ]}
      />
    ));
    const before = requests();
    click(screen.getByRole('button', { name: 'Reload row' }));
    await settle();
    expect(requests() - before).toBe(1);
  });

  it('gives typeRenderers the same reload', async () => {
    serve({ records, total: 1, columns });
    await mount(() => (
      <NowList
        table="incident"
        columns={[{ field: 'number' }]}
        typeRenderers={{
          string: (_r, _col, list) => (
            <button type="button" onClick={list.reload}>
              Reload row
            </button>
          ),
        }}
      />
    ));
    const before = requests();
    click(screen.getByRole('button', { name: 'Reload row' }));
    await settle();
    expect(requests() - before).toBe(1);
  });

  it("gives a column's render a no-op reload in data mode", () => {
    render(() => (
      <NowList
        records={records}
        hideFilter
        columns={[
          {
            field: 'actions',
            render: (_r, list) => (
              <button type="button" onClick={list.reload}>
                Reload row
              </button>
            ),
          },
        ]}
      />
    ));
    expect(() => click(screen.getByRole('button', { name: 'Reload row' }))).not.toThrow();
  });

  it('omits the Refresh button in data mode (nothing owned to reload)', () => {
    render(() => <NowList records={records} columns={[{ field: 'number', label: 'Number' }]} hideFilter />);
    expect(screen.queryByRole('button', { name: /refresh/i })).toBeNull();
  });

  it('keeps the Refresh toolbar button reachable when hideFilter is set and the list is empty', async () => {
    serve({ records: [], total: 0, columns });
    await mount(() => <NowList table="incident" columns={[{ field: 'number', label: 'Number' }]} hideFilter />);
    const before = requests();
    await userEvent.click(screen.getByRole('button', { name: /refresh/i }));
    await settle();
    expect(requests() - before).toBe(1);
  });
});
