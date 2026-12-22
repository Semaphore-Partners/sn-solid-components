/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowList.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * This file holds the first four of upstream's top-level blocks: data mode,
 * typeRenderers, table mode and the Pager. The rest of that file is in
 * NowList.grouping, NowList.filtering, NowList.actions and NowList.columns
 * beside it.
 *
 * Changed for Solid: `className` is `class`. Upstream replaces its
 * `useGlideList` hook with a mock that answers at once; our list has no such
 * hook and loads through `loadGlideList` from `@servicenow/ui-sdk`, so that is
 * what is mocked (see NowList.fixture.ts). It follows that
 * - a table-mode test waits for the load (`mount`) where upstream read the
 *   hook's answer synchronously;
 * - "the hook was last called with (table, options)" is "the loader was last
 *   asked for { table, ...options }";
 * - the hook's `records: null` is a load not yet answered, its `error` a load
 *   that rejected, and its `loading: true` beside records a second load not
 *   yet answered (begun here by sorting);
 * - a `rerender` after changing the hook's answer is the pending load
 *   answering, or the next request answering differently.
 * A portal is Solid's `<Portal>`. Events are followed by `flush()`.
 * A failed load with no `onError` logs, as upstream's does: the tests of the
 * banner say so with `expectConsole()`, where upstream's own setup let the
 * log through unremarked.
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Portal } from '@solidjs/web';
import type { ListRecord } from '@servicenow/ui-sdk';
import { expectConsole, render, screen, userEvent } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@servicenow/ui-sdk')>()),
  loadGlideList: vi.fn(),
  fetchListFilterChoiceOptionsBatch: vi.fn(),
  fetchAvailableColumns: vi.fn(),
  saveListColumns: vi.fn(),
}));

import { NowList } from '../../../src/ui/NowList';
import { click, expectLastRequest, fail, hold, keyDown, makeRecord, mount, resetSdk, serve, settle } from './NowList.fixture';

beforeEach(resetSdk);

/* ─── data mode ─── */

describe('NowList — data mode', () => {
  const records: ListRecord[] = [
    makeRecord('1', {
      number: { value: 'INC001', displayValue: 'INC001' },
      state: { value: '1', displayValue: 'New' },
    }),
    makeRecord('2', {
      number: { value: 'INC002', displayValue: 'INC002' },
      state: { value: '2', displayValue: 'In Progress' },
    }),
  ];

  it('renders a table with provided records', () => {
    render(() => <NowList records={records} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('renders one row per record', () => {
    render(() => <NowList records={records} hideFilter />);
    expect(screen.getAllByRole('row')).toHaveLength(3); // thead + 2 tbody rows
  });

  it("infers column headers from the first record's field names (excluding sys_id)", () => {
    render(() => <NowList records={records} />);
    expect(screen.getByRole('columnheader', { name: 'number' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'state' })).toBeInTheDocument();
  });

  it('renders display values in cells by default', () => {
    render(() => <NowList records={records} />);
    expect(screen.getByText('New')).toBeInTheDocument();
  });

  it('renders raw value when column.raw is true', () => {
    render(() => <NowList records={records} columns={[{ field: 'number' }, { field: 'state', raw: true }]} />);
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('uses a custom render function when provided', () => {
    render(() => (
      <NowList
        records={records}
        columns={[
          {
            field: 'number',
            render: (rec) => <span data-testid="custom">{rec.fields.number?.value}</span>,
          },
        ]}
      />
    ));
    expect(screen.getAllByTestId('custom')).toHaveLength(2);
  });

  it('shows emptyMessage when records is empty', () => {
    render(() => <NowList records={[]} emptyMessage="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('shows default empty message when records is empty', () => {
    render(() => <NowList records={[]} />);
    expect(screen.getByText('No records.')).toBeInTheDocument();
  });

  it('renders the caption when provided', () => {
    render(() => <NowList records={records} caption="Open Incidents" />);
    expect(screen.getByText('Open Incidents')).toBeInTheDocument();
  });

  it('names the table with the caption', () => {
    render(() => <NowList records={records} caption="Open Incidents" />);
    expect(screen.getByRole('table', { name: 'Open Incidents' })).toBeInTheDocument();
  });

  it('leaves the table unlabelled when no caption is given', () => {
    render(() => <NowList records={records} />);
    expect(screen.getByRole('table')).not.toHaveAttribute('aria-labelledby');
  });

  it('does not render caption text when the caption prop is omitted', () => {
    const { container } = render(() => <NowList records={records} />);
    expect(container.querySelector('.ds-list__caption-text')).toBeNull();
  });

  it("still shows the caption row's toolbar when no caption prop is given", () => {
    const { container } = render(() => <NowList records={records} />);
    expect(container.querySelector('.ds-list__caption')).toBeInTheDocument();
    expect(container.querySelector('.ds-list__toolbar')).toBeInTheDocument();
  });

  it("drops the caption row entirely when there's no caption and no actions", () => {
    const { container } = render(() => <NowList records={records} columns={[{ field: 'number' }]} hideFilter />);
    expect(container.querySelector('.ds-list__caption')).toBeNull();
  });

  it('applies custom className to the root element', () => {
    const { container } = render(() => <NowList records={records} class="my-list" />);
    expect(container.querySelector('.my-list')).toBeInTheDocument();
  });

  it('calls onRowClick with the record when a row is clicked', () => {
    const onRowClick = vi.fn();
    render(() => <NowList records={records} onRowClick={onRowClick} hideFilter />);
    const rows = screen.getAllByRole('row');
    // rows[0] is thead, rows[1] is first data row
    click(rows[1]);
    expect(onRowClick).toHaveBeenCalledWith(records[0]);
  });

  it('calls onRowClick via keyboard Enter on a row', () => {
    const onRowClick = vi.fn();
    render(() => <NowList records={records} onRowClick={onRowClick} hideFilter />);
    const rows = screen.getAllByRole('row');
    keyDown(rows[1], { key: 'Enter' });
    expect(onRowClick).toHaveBeenCalledWith(records[0]);
  });

  it('calls onRowClick via keyboard Space on a row', () => {
    const onRowClick = vi.fn();
    render(() => <NowList records={records} onRowClick={onRowClick} hideFilter />);
    const rows = screen.getAllByRole('row');
    keyDown(rows[1], { key: ' ' });
    expect(onRowClick).toHaveBeenCalledWith(records[0]);
  });

  describe('controls inside a clickable row', () => {
    const setup = () => {
      const onRowClick = vi.fn();
      const onEdit = vi.fn();
      render(() => (
        <NowList
          records={records}
          onRowClick={onRowClick}
          hideFilter
          columns={[
            {
              field: 'actions',
              render: (r) => (
                <>
                  <span>{r.fields.number?.displayValue}</span>
                  <button type="button" onClick={() => onEdit(r)}>
                    Edit
                  </button>
                </>
              ),
            },
          ]}
        />
      ));
      return { onRowClick, onEdit };
    };

    it('clicking a button in a cell runs the button, not onRowClick', () => {
      const { onRowClick, onEdit } = setup();
      click(screen.getAllByRole('button', { name: 'Edit' })[0]);
      expect(onEdit).toHaveBeenCalledWith(records[0]);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it('Enter on a focused button in a cell runs the button, not onRowClick', async () => {
      const { onRowClick, onEdit } = setup();
      screen.getAllByRole('button', { name: 'Edit' })[0].focus();
      await userEvent.keyboard('{Enter}');
      expect(onEdit).toHaveBeenCalledWith(records[0]);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("clicking portalled content opened from a cell doesn't call onRowClick", () => {
      const onRowClick = vi.fn();
      render(() => (
        <NowList
          records={records}
          onRowClick={onRowClick}
          hideFilter
          columns={[
            {
              field: 'actions',
              render: () => (
                <Portal>
                  <p>Dialog text</p>
                </Portal>
              ),
            },
          ]}
        />
      ));
      click(screen.getAllByText('Dialog text')[0]);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it('clicking non-interactive content in the same cell still calls onRowClick', () => {
      const { onRowClick, onEdit } = setup();
      click(screen.getByText('INC001'));
      expect(onRowClick).toHaveBeenCalledWith(records[0]);
      expect(onEdit).not.toHaveBeenCalled();
    });
  });

  it('does not make rows interactive when onRowClick is absent', () => {
    render(() => <NowList records={records} />);
    const rows = screen.getAllByRole('row');
    expect(rows[1]).not.toHaveAttribute('tabindex');
  });

  it('respects column label override', () => {
    render(() => <NowList records={records} columns={[{ field: 'number', label: 'Ticket #' }]} />);
    expect(screen.getByRole('columnheader', { name: 'Ticket #' })).toBeInTheDocument();
  });

  it('applies column width style', () => {
    render(() => <NowList records={records} columns={[{ field: 'number', width: 120 }]} />);
    const th = screen.getByRole('columnheader', { name: 'number' });
    expect(th).toHaveStyle({ width: '120px' });
  });

  it('sets data-align on header and cells', () => {
    const { container } = render(() => <NowList records={records} columns={[{ field: 'number', align: 'center' }]} />);
    expect(container.querySelector('[data-align="center"]')).toBeInTheDocument();
  });

  it('shows an empty cell when a column field is not present on the record', () => {
    const rec: ListRecord[] = [makeRecord('1', { name: { value: 'Alice', displayValue: 'Alice' } })];
    const { container } = render(() => <NowList records={rec} columns={[{ field: 'name' }, { field: 'missing' }]} />);
    const cells = container.querySelectorAll('td .ds-list__cell-text');
    expect(cells[1].textContent).toBe('');
  });

  it('falls back to the field value when displayValue is empty', () => {
    const rec: ListRecord[] = [makeRecord('1', { state: { value: '1', displayValue: '' } })];
    render(() => <NowList records={rec} columns={[{ field: 'state' }]} />);
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('uses the column index as key when col.field is an empty string', () => {
    const rec: ListRecord[] = [makeRecord('1', { name: { value: 'Alice', displayValue: 'Alice' } })];
    render(() => <NowList records={rec} columns={[{ field: '', render: () => <span data-testid="custom-cell" /> }]} />);
    expect(screen.getByTestId('custom-cell')).toBeInTheDocument();
  });

  it('falls back to the row index as key when the record has no sysId', () => {
    const rec = [{ fields: { name: { value: 'Alice', displayValue: 'Alice' } } }] as unknown as ListRecord[];
    render(() => <NowList records={rec} columns={[{ field: 'name' }]} />);
    expect(screen.getByText('Alice')).toBeInTheDocument();
  });

  it('does not call onRowClick for non-activation key presses', () => {
    const onRowClick = vi.fn();
    render(() => <NowList records={records} onRowClick={onRowClick} hideFilter />);
    const rows = screen.getAllByRole('row');
    keyDown(rows[1], { key: 'Tab' });
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('excludes sys_id from inferred columns', () => {
    const recWithSysId: ListRecord[] = [
      {
        sysId: 'abc',
        fields: {
          sys_id: { value: 'abc', displayValue: 'abc' },
          name: { value: 'Alice', displayValue: 'Alice' },
        },
      },
    ];
    render(() => <NowList records={recWithSysId} />);
    expect(screen.queryByRole('columnheader', { name: 'sys_id' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'name' })).toBeInTheDocument();
  });

  it('returns empty table header when records is empty and columns absent', () => {
    const { container } = render(() => <NowList records={[]} hideFilter />);
    // The table stays so its headers keep saying what the list holds, matching
    // the platform's own list; the empty message occupies a spanning row. With
    // no columns there is nothing to put in a header row, and a `<tr>` needs at
    // least one cell, so the header is dropped rather than left empty.
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('No records.')).toBeInTheDocument();
    expect(container.querySelector('thead')).toBeNull();
  });

  it('keeps the header row when columns are given but there are no records', () => {
    render(() => <NowList records={[]} columns={[{ field: 'name', label: 'Name' }]} hideFilter />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
    expect(screen.getByText('No records.')).toBeInTheDocument();
  });

  it('sets data-reference on cells that have a link value', () => {
    const refRecords: ListRecord[] = [
      {
        sysId: '1',
        fields: {
          caller: { value: 'sys123', displayValue: 'Alice', link: 'sys123' },
        },
      },
    ];
    const { container } = render(() => <NowList records={refRecords} columns={[{ field: 'caller' }]} />);
    expect(container.querySelector('[data-reference="true"]')).toBeInTheDocument();
  });
});

/* ─── typeRenderers ─── */

describe('NowList — typeRenderers', () => {
  const rec: ListRecord[] = [makeRecord('1', { active: { value: 'true', displayValue: 'true' } })];

  it('applies a type-level renderer to every column of that internalType', () => {
    render(() => (
      <NowList
        records={rec}
        columns={[{ field: 'active', internalType: 'boolean' }]}
        typeRenderers={{
          boolean: (record) => <span data-testid="bool-cell">{record.fields.active?.value === 'true' ? 'Yes' : 'No'}</span>,
        }}
      />
    ));
    expect(screen.getByTestId('bool-cell')).toHaveTextContent('Yes');
  });

  it('lets a column-level render win over a type-level renderer for the same column', () => {
    render(() => (
      <NowList
        records={rec}
        columns={[
          {
            field: 'active',
            internalType: 'boolean',
            render: () => <span data-testid="column-cell" />,
          },
        ]}
        typeRenderers={{
          boolean: () => <span data-testid="type-cell" />,
        }}
      />
    ));
    expect(screen.getByTestId('column-cell')).toBeInTheDocument();
    expect(screen.queryByTestId('type-cell')).not.toBeInTheDocument();
  });

  it('does not apply a type-level renderer to a column of a different internalType', () => {
    render(() => (
      <NowList
        records={rec}
        columns={[{ field: 'active', internalType: 'string' }]}
        typeRenderers={{
          boolean: () => <span data-testid="bool-cell" />,
        }}
      />
    ));
    expect(screen.queryByTestId('bool-cell')).not.toBeInTheDocument();
    expect(screen.getByText('true')).toBeInTheDocument();
  });

  it('does not mark a type-rendered reference cell as data-reference', () => {
    const refRecords: ListRecord[] = [
      {
        sysId: '1',
        fields: {
          caller: { value: 'sys123', displayValue: 'Alice', link: 'sys123' },
        },
      },
    ];
    const { container } = render(() => (
      <NowList
        records={refRecords}
        columns={[{ field: 'caller', internalType: 'reference' }]}
        typeRenderers={{
          reference: () => <span data-testid="ref-cell" />,
        }}
      />
    ));
    expect(screen.getByTestId('ref-cell')).toBeInTheDocument();
    expect(container.querySelector('[data-reference="true"]')).toBeNull();
  });
});

/* ─── table mode ─── */

describe('NowList — table mode', () => {
  it('shows a skeleton table sized to the columns and page on first load', async () => {
    hold();
    const { container } = await mount(() => (
      <NowList
        table="incident"
        caption="Incidents"
        columns={[{ field: 'number' }, { field: 'short_description' }]}
        defaultLimit={5}
      />
    ));
    const table = container.querySelector('.ds-list__table');
    expect(table).toHaveAttribute('aria-hidden', 'true');
    expect(table?.querySelectorAll('thead th')).toHaveLength(2);
    expect(table?.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(table?.querySelectorAll('tbody td .ds-skeleton')).toHaveLength(10);
    expect(screen.getByText('Incidents')).toBeInTheDocument();
    expect(container.querySelector('.ds-list')).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('.ds-list__sr-status')).toHaveTextContent('Loading…');
  });

  it('renders the skeleton when Array.from ignores its map function, as Prototype.js does', async () => {
    hold();
    const spy = vi
      .spyOn(Array, 'from')
      .mockImplementation(((items: ArrayLike<unknown>) => Array.prototype.slice.call(items)) as typeof Array.from);
    const { container } = await mount(() => <NowList table="incident" />);
    spy.mockRestore();
    expect(container.querySelectorAll('tbody td .ds-skeleton')).toHaveLength(40);
  });

  it('defaults the skeleton to 4 columns and at most 10 rows', async () => {
    hold();
    const { container } = await mount(() => <NowList table="incident" />);
    expect(container.querySelectorAll('thead th')).toHaveLength(4);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(10);
  });

  it('shows error status when error is set', async () => {
    expectConsole();
    fail('Network failure');
    await mount(() => <NowList table="incident" />);
    expect(screen.getByText("Couldn't load this list.")).toBeInTheDocument();
    // The raw failure is diagnostic, so it never reaches the page.
    expect(screen.queryByText(/Network failure/)).toBeNull();
  });

  it('logs the raw failure when no onError handler is attached', async () => {
    const log = expectConsole().error;
    fail('Network failure');
    await mount(() => <NowList table="incident" />);
    // Nothing renders it any more, so dropping it silently would lose it.
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Network failure'));
  });

  it('passes the raw failure to onError instead of logging it', async () => {
    const onError = vi.fn();
    fail('Network failure');
    await mount(() => <NowList table="incident" onError={onError} />);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toMatchObject({
      table: 'incident',
      error: 'Network failure',
    });
    // The harness spies on the console for every test.
    expect(console.error).not.toHaveBeenCalled();
  });

  it('suppresses its own banner when onError calls preventDefault', async () => {
    fail('Network failure');
    await mount(() => <NowList table="incident" caption="Live incidents" onError={(event) => event.preventDefault()} />);
    expect(screen.queryByText("Couldn't load this list.")).toBeNull();
    // The caption stays, so the list still identifies itself.
    expect(screen.getByText('Live incidents')).toBeInTheDocument();
  });

  it('uses errorMessage in place of the default copy', async () => {
    expectConsole();
    fail('Network failure');
    await mount(() => <NowList table="incident" errorMessage="Incidents are unavailable." />);
    expect(screen.getByText('Incidents are unavailable.')).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load this list.")).toBeNull();
  });

  it('keeps the caption in the error state so the failing list is identifiable', async () => {
    expectConsole();
    fail('Network failure');
    await mount(() => <NowList table="incident" caption="Live incidents" />);
    expect(screen.getByText('Live incidents')).toBeInTheDocument();
  });

  it('announces the error through role=alert, not the polite live region', async () => {
    expectConsole();
    fail('Network failure');
    const { container } = await mount(() => <NowList table="incident" />);
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load this list.");
    // Duplicating it politely would announce the same failure twice.
    expect(container.querySelector('.ds-list__sr-status')).toHaveTextContent('');
  });

  it('renders records returned by useGlideList', async () => {
    const records = [makeRecord('1', { number: { value: 'INC001', displayValue: 'INC001' } })];
    serve({
      records,
      columns: [{ name: 'number', label: 'Number', internalType: 'string', sortable: true }],
    });
    await mount(() => <NowList table="incident" columns={[{ field: 'number' }]} />);
    expect(screen.getByText('INC001')).toBeInTheDocument();
  });

  it('derives columns from layout when no columns prop is given', async () => {
    const records = [makeRecord('1', { number: { value: 'INC001', displayValue: 'INC001' } })];
    serve({
      records,
      columns: [{ name: 'number', label: 'Number', internalType: 'string', sortable: true }],
    });
    await mount(() => <NowList table="incident" />);
    expect(screen.getByRole('columnheader', { name: 'Number' })).toBeInTheDocument();
  });

  it('passes table, query, limit, offset to useGlideList', async () => {
    await mount(() => <NowList table="incident" query="active=true" defaultLimit={25} columns={[{ field: 'number' }]} />);
    expectLastRequest('incident', { query: 'active=true', limit: 25 });
  });

  it('renders a pager by default', async () => {
    const records = [makeRecord('1', { number: { value: 'INC001', displayValue: 'INC001' } })];
    serve({ records, total: 100 });
    await mount(() => <NowList table="incident" columns={[{ field: 'number' }]} defaultLimit={10} />);
    expect(screen.getByRole('navigation', { name: /pagination/i })).toBeInTheDocument();
  });

  it('sets data-loading and aria-busy on the root element during a background reload', async () => {
    serve({ records: [] });
    const { container } = await mount(() => <NowList table="t" columns={[{ field: 'id' }]} />);
    hold();
    click(screen.getByRole('button', { name: /^id/ }));
    await settle();
    expect(container.querySelector('.ds-list')).toHaveAttribute('data-loading');
    expect(container.querySelector('.ds-list')).toHaveAttribute('aria-busy');
  });

  it('shows a progress bar during a background reload', async () => {
    serve({ records: [] });
    const { container } = await mount(() => <NowList table="t" columns={[{ field: 'id' }]} />);
    hold();
    click(screen.getByRole('button', { name: /^id/ }));
    await settle();
    expect(container.querySelector('.ds-list__progress')).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows no progress bar once loaded', async () => {
    serve({ records: [] });
    const { container } = await mount(() => <NowList table="t" columns={[{ field: 'id' }]} />);
    expect(container.querySelector('.ds-list__progress')).toBeNull();
  });

  it('omits pager when hidePagination is set', async () => {
    const records = [makeRecord('1', { number: { value: 'INC001', displayValue: 'INC001' } })];
    serve({ records, total: 100 });
    await mount(() => <NowList table="incident" columns={[{ field: 'number' }]} hidePagination />);
    expect(screen.queryByRole('navigation', { name: /pagination/i })).toBeNull();
  });

  describe('sorting', () => {
    const records = [makeRecord('1', { number: { value: 'INC001', displayValue: 'INC001' } })];
    const numberColumn = { name: 'number', label: 'Number', internalType: 'string', sortable: true };

    it('renders sort buttons for sortable columns', async () => {
      serve({ records, columns: [numberColumn] });
      await mount(() => <NowList table="incident" columns={[{ field: 'number', label: 'Number' }]} />);
      expect(screen.getByRole('button', { name: /^number/i })).toBeInTheDocument();
    });

    it('clicking a sort button triggers a refetch with the new sort', async () => {
      serve({ records, columns: [numberColumn] });
      await mount(() => <NowList table="incident" columns={[{ field: 'number', label: 'Number' }]} />);
      click(screen.getByRole('button', { name: /^number/i }));
      expectLastRequest('incident', { orderBy: 'number', orderDir: 'asc' });
    });

    it('toggles asc → desc → asc on repeated clicks, never resetting to the server default', async () => {
      serve({
        records,
        columns: [numberColumn],
        // A default matching the first explicit toggle's direction
        // (desc) previously caused the reset-to-default step to look
        // like a no-op click; there's no such step to collide anymore.
        appliedSort: { field: 'number', dir: 'desc' },
      });
      await mount(() => <NowList table="incident" columns={[{ field: 'number', label: 'Number' }]} />);
      const btn = screen.getByRole('button', { name: /^number/i });

      click(btn); // → asc, regardless of the default's direction
      expectLastRequest('incident', { orderBy: 'number', orderDir: 'asc' });
      click(btn); // → desc
      expectLastRequest('incident', { orderBy: 'number', orderDir: 'desc' });
      click(btn); // → asc again, not stuck
      expectLastRequest('incident', { orderBy: 'number', orderDir: 'asc' });
    });

    it("switching to a different column's sort starts it ascending", async () => {
      serve({
        records: [
          makeRecord('1', {
            number: { value: 'INC001', displayValue: 'INC001' },
            opened: { value: '2024-01-01', displayValue: '2024-01-01' },
          }),
        ],
        columns: [numberColumn, { name: 'opened', label: 'Opened', internalType: 'glide_date_time', sortable: true }],
      });
      await mount(() => (
        <NowList
          table="incident"
          columns={[
            { field: 'number', label: 'Number' },
            { field: 'opened', label: 'Opened' },
          ]}
        />
      ));
      click(screen.getByRole('button', { name: /^number/i }));
      click(screen.getByRole('button', { name: /^number/i })); // → desc
      click(screen.getByRole('button', { name: /^opened/i }));
      expectLastRequest('incident', { orderBy: 'opened', orderDir: 'asc' });
    });
  });
});

/* ─── Pager ─── */

describe('NowList — Pager', () => {
  const buildRecords = (n: number): ListRecord[] =>
    Array.from({ length: n }, (_, i) =>
      makeRecord(String(i), {
        id: { value: String(i), displayValue: String(i) },
      }),
    );
  const mountList = () => mount(() => <NowList table="t" columns={[{ field: 'id' }]} defaultLimit={10} />);

  it("shows 'Showing X-Y of Z' when total is known", async () => {
    serve({ records: buildRecords(10), total: 55 });
    await mountList();
    expect(screen.getByText(/Showing 1-10 of 55/)).toBeInTheDocument();
  });

  it('disables previous/first-page buttons on first page', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    expect(screen.getByRole('button', { name: /first page/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /previous page/i })).toBeDisabled();
  });

  it('enables next-page button when more pages exist', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    expect(screen.getByRole('button', { name: /next page/i })).not.toBeDisabled();
  });

  it('navigates to the next page when next-page is clicked', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    click(screen.getByRole('button', { name: /next page/i }));
    expectLastRequest('t', { offset: 10 });
  });

  it('navigates to the last page when last-page is clicked', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    click(screen.getByRole('button', { name: /last page/i }));
    expectLastRequest('t', { offset: 20 });
  });

  it('renders ellipsis gaps for large page counts', async () => {
    serve({ records: buildRecords(10), total: 200 });
    const { container } = await mountList();
    expect(container.querySelector('.ds-list__gap')).toBeInTheDocument();
  });

  it('marks the current page button with aria-current=page', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    // Page 1 is current at offset=0 (0-based page 0 → button shows "1")
    expect(screen.getByRole('button', { name: '1' })).toHaveAttribute('aria-current', 'page');
    // Page 2 button should not have aria-current
    expect(screen.getByRole('button', { name: '2' })).not.toHaveAttribute('aria-current');
  });

  it('shows Showing X-Y without of-total when total is unknown', async () => {
    serve({ records: buildRecords(10), total: undefined });
    await mountList();
    expect(screen.getByText(/Showing 1-10$/)).toBeInTheDocument();
  });

  it('omits the last-page button when total is unknown', async () => {
    serve({ records: buildRecords(10), total: undefined });
    await mountList();
    expect(screen.queryByRole('button', { name: /last page/i })).toBeNull();
  });

  it('shows Showing 0-0 when there are no records', async () => {
    serve({ records: [], total: 0 });
    await mountList();
    expect(screen.getByText(/Showing 0-0/)).toBeInTheDocument();
  });

  it('announces the row count through a live region that survives loading', async () => {
    const load = hold();
    const { container } = await mountList();
    const live = container.querySelector('.ds-list__sr-status');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('Loading…');

    load.resolve({ records: buildRecords(10), total: 30 });
    await settle();
    // Same DOM node, new text — that is what makes the change announce.
    expect(container.querySelector('.ds-list__sr-status')).toBe(live);
    expect(live).toHaveTextContent('10 of 30 records');
  });

  it('announces a count rather than repeating emptyMessage', async () => {
    serve({ records: [], total: 0 });
    const { container } = await mount(() => (
      <NowList table="t" columns={[{ field: 'id' }]} emptyMessage="Nothing registered yet" />
    ));
    expect(container.querySelector('.ds-list__sr-status')).toHaveTextContent('0 records');
    // The message itself stays single-sourced in the visible cell.
    expect(screen.getByText('Nothing registered yet')).toBeInTheDocument();
  });

  it('hides the pager controls when there is nothing to page through', async () => {
    serve({ records: [], total: 0 });
    await mountList();
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: /records per page/i })).toBeNull();
  });

  it('keeps the pager controls when the page is empty but the list is not', async () => {
    serve({ records: [], total: 30 });
    await mountList();
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument();
  });

  it('keeps the pager controls after paging past the end of a now-empty list', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    // The list empties out from under the user while they sit on page 2; the
    // controls have to stay or there is no way back to page 1.
    serve({ records: [], total: 0 });
    click(screen.getByRole('button', { name: /next page/i }));
    await settle();
    expect(screen.getByText(/Showing 0-0/)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument();
  });

  it('navigates to the first page when first-page is clicked after advancing to page 2', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    // advance to page 2 so first/prev buttons become enabled
    click(screen.getByRole('button', { name: /next page/i }));
    click(screen.getByRole('button', { name: /first page/i }));
    expectLastRequest('t', { offset: 0 });
  });

  it('navigates to the previous page when previous-page is clicked from page 2', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    click(screen.getByRole('button', { name: /next page/i }));
    click(screen.getByRole('button', { name: /previous page/i }));
    expectLastRequest('t', { offset: 0 });
  });

  it('navigates to a specific page when a numbered page button is clicked', async () => {
    serve({ records: buildRecords(10), total: 30 });
    await mountList();
    // total=30, pageSize=10 → 3 pages → buttons show "1", "2", "3"
    // clicking "2" → goToPage(1) → offset = 1 * 10 = 10
    click(screen.getByRole('button', { name: '2' }));
    expectLastRequest('t', { offset: 10 });
  });

  it('shows a leading gap but no trailing gap when on the last page of a large set', async () => {
    serve({ records: buildRecords(10), total: 200 });
    const { container } = await mountList();
    // Navigate to page 20 (last). With 20 pages and current=19:
    //   lo=18, hi=18 → lo > first+1 is TRUE (leading gap), hi < last-1 is FALSE (no trailing gap).
    click(screen.getByRole('button', { name: /last page/i }));
    expect(container.querySelector('.ds-list__gap')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next page/i })).toBeDisabled();
  });

  it('changes the page size when the records-per-page select is used', async () => {
    serve({ records: buildRecords(10), total: 100 });
    await mount(() => (
      <NowList table="t" columns={[{ field: 'id' }]} defaultLimit={10} pageSizeOptions={[10, 20, 50]} />
    ));
    const trigger = screen.getByRole('combobox', { name: /records per page/i });
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('option', { name: '20' }));
    await settle();
    expectLastRequest('t', { limit: 20, offset: 0 });
  });
});
