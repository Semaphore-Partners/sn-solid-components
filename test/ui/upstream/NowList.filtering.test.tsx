/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowList.test.tsx
 * at 201bb4d: its filtering blocks (data mode, table mode, and table mode's
 * reference, boolean, date, attachment and choice columns). See ./README.md,
 * and ./NowList.test.tsx for how the loader stands in for upstream's mocked
 * `useGlideList` hook.
 *
 * Changed for Solid: typed text is an `input` event (upstream's
 * `fireEvent.change`), followed by `flush()`. The test of typing under fake
 * timers mounts before the timers are faked, as our load is a real promise.
 * A cell's menu is opened with `openCellActions` (see NowList.fixture.ts).
 * Four tests name a filter with no value yet among those handed to
 * upstream's hook (an operator just picked, a checklist emptied, a range with
 * one end). Ours asks the loader only for filters with a value, so those are
 * compared with `expectLastFilters`, which leaves them out, and the test
 * checks the filter row shows what the hook would have been handed.
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListColumn, ListRecord } from '@servicenow/ui-sdk';
import { render, screen, userEvent, waitFor } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@servicenow/ui-sdk')>()),
  loadGlideList: vi.fn(),
  fetchListFilterChoiceOptionsBatch: vi.fn(),
  fetchAvailableColumns: vi.fn(),
  saveListColumns: vi.fn(),
}));

import { fetchListFilterChoiceOptionsBatch } from '@servicenow/ui-sdk';
import { NowList } from '../../../src/ui/NowList';
import { NowList as UnstyledNowList } from '../../../src/ui/unstyled/NowList';
import {
  assertElement,
  blur,
  change,
  click,
  expectLastFilters,
  expectLastRequest,
  keyDown,
  lastFilters,
  makeRecord,
  mount,
  openCellActions,
  resetSdk,
  serve,
  settle,
} from './NowList.fixture';

beforeEach(resetSdk);

/* ─── data mode filtering ─── */

describe('NowList — data mode filtering', () => {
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

  it('shows the show/hide filters toolbar button by default', () => {
    render(() => <NowList records={records} columns={[{ field: 'number' }]} />);
    expect(screen.getByRole('button', { name: /hide filters/i })).toBeInTheDocument();
  });

  it('drops the filter UI entirely when hideFilter is set', () => {
    render(() => (
      <NowList records={records} columns={[{ field: 'short_description', label: 'Short description' }]} hideFilter />
    ));
    expect(screen.queryByRole('button', { name: /show filters|hide filters/i })).toBeNull();
    expect(screen.queryByRole('combobox', { name: /filter operator for short description/i })).toBeNull();
  });

  it('shows the filter row by default and hides it via the toolbar button', async () => {
    render(() => <NowList records={records} columns={[{ field: 'short_description', label: 'Short description' }]} />);
    // Visible by default…
    expect(screen.getByRole('combobox', { name: /filter operator for short description/i })).toBeInTheDocument();
    // …and the toolbar button hides it.
    await userEvent.click(screen.getByRole('button', { name: /hide filters/i }));
    expect(screen.queryByRole('combobox', { name: /filter operator for short description/i })).toBeNull();
  });

  it('keeps the filter row mounted but inert while hidden, so it can animate', () => {
    const { container } = render(() => (
      <NowList records={records} columns={[{ field: 'short_description', label: 'Short description' }]} />
    ));
    const table = container.querySelector('.ds-list__table');
    const row = container.querySelector('.ds-list__filter-row');
    const gutter = container.querySelector('thead .ds-list__gutter-th');
    expect(table).not.toBeNull();
    expect(row).not.toBeNull();
    expect(gutter).not.toBeNull();
    const input = screen.getByRole('textbox', { name: /filter value for short description/i });
    change(input, 'email');

    click(screen.getByRole('button', { name: /hide filters/i }));
    // Same row, collapsed and unreachable rather than unmounted.
    expect(container.querySelector('.ds-list__filter-row')).toBe(row);
    expect(row).toHaveAttribute('data-state', 'closed');
    expect(row).toHaveAttribute('inert');
    expect(row).toHaveAttribute('aria-hidden', 'true');
    // The gutter only exists for the filter row here, so it collapses too.
    expect(container.querySelector('thead .ds-list__gutter-th')).toBe(gutter);
    expect(table).toHaveAttribute('data-gutter-collapsed');

    click(screen.getByRole('button', { name: /show filters/i }));
    expect(container.querySelector('.ds-list__filter-row')).toBe(row);
    expect(row).toHaveAttribute('data-state', 'open');
    expect(row).not.toHaveAttribute('inert');
    expect(row).not.toHaveAttribute('aria-hidden');
    expect(table).not.toHaveAttribute('data-gutter-collapsed');
    // The same input survives, with its value.
    expect(screen.getByRole('textbox', { name: /filter value for short description/i })).toBe(input);
    expect(input).toHaveValue('email');
  });

  it('unmounts the filter row and its gutter while hidden in the unstyled build', () => {
    // The unstyled build ships no CSS to collapse the row, so by default it
    // doesn't keep it mounted (`keepFilterRowMounted` defaults to false).
    const { container } = render(() => (
      <UnstyledNowList records={records} columns={[{ field: 'short_description', label: 'Short description' }]} />
    ));
    expect(container.querySelector('.ds-list__filter-row')).not.toBeNull();
    expect(container.querySelector('.ds-list__gutter-th')).not.toBeNull();

    click(screen.getByRole('button', { name: /hide filters/i }));
    expect(container.querySelector('.ds-list__filter-row')).toBeNull();
    expect(container.querySelector('.ds-list__gutter-th')).toBeNull();
    expect(container.querySelector('.ds-list__gutter-cell')).toBeNull();
    expect(container.querySelector('.ds-list__table')).not.toHaveAttribute('data-gutter-collapsed');

    click(screen.getByRole('button', { name: /show filters/i }));
    expect(container.querySelector('.ds-list__filter-row')).not.toBeNull();
    expect(container.querySelector('.ds-list__gutter-th')).not.toBeNull();
  });

  it('keeps the filter row mounted in the unstyled build with keepFilterRowMounted', () => {
    const { container } = render(() => (
      <UnstyledNowList
        records={records}
        columns={[{ field: 'short_description', label: 'Short description' }]}
        keepFilterRowMounted
      />
    ));
    const row = container.querySelector('.ds-list__filter-row');
    expect(row).not.toBeNull();
    click(screen.getByRole('button', { name: /hide filters/i }));
    expect(container.querySelector('.ds-list__filter-row')).toBe(row);
    expect(row).toHaveAttribute('data-state', 'closed');
    expect(row).toHaveAttribute('inert');
    expect(row).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.ds-list__table')).toHaveAttribute('data-gutter-collapsed');
  });

  it('unmounts the filter row in the styled build with keepFilterRowMounted={false}', () => {
    const { container } = render(() => (
      <NowList
        records={records}
        columns={[{ field: 'short_description', label: 'Short description' }]}
        keepFilterRowMounted={false}
      />
    ));
    expect(container.querySelector('.ds-list__filter-row')).not.toBeNull();
    click(screen.getByRole('button', { name: /hide filters/i }));
    expect(container.querySelector('.ds-list__filter-row')).toBeNull();
    expect(container.querySelector('.ds-list__gutter-th')).toBeNull();
  });

  it('filters rows client-side as a value is typed (contains by default)', () => {
    render(() => (
      <NowList
        records={records}
        columns={[{ field: 'number' }, { field: 'short_description', label: 'Short description' }]}
      />
    ));
    change(screen.getByRole('textbox', { name: /filter value for short description/i }), 'email');
    expect(screen.getByText('INC001')).toBeInTheDocument();
    expect(screen.queryByText('INC002')).toBeNull();
  });

  it('shows the empty message (not a blank table) when a filter matches nothing', () => {
    render(() => (
      <NowList
        records={records}
        columns={[{ field: 'short_description', label: 'Short description' }]}
        emptyMessage="No matches"
      />
    ));
    change(screen.getByRole('textbox', { name: /filter value for short description/i }), 'zzz');
    expect(screen.getByText('No matches')).toBeInTheDocument();
    // The header + filter controls stay on screen so the filter can be undone.
    expect(screen.getByRole('textbox', { name: /filter value for short description/i })).toBeInTheDocument();
  });

  it('restores all rows when a filter is removed', () => {
    render(() => (
      <NowList
        records={records}
        columns={[{ field: 'number' }, { field: 'short_description', label: 'Short description' }]}
      />
    ));
    const input = screen.getByRole('textbox', { name: /filter value for short description/i });
    change(input, 'email');
    expect(screen.queryByText('INC002')).toBeNull();
    click(screen.getByRole('button', { name: /clear short description filter/i }));
    expect(screen.getByText('INC002')).toBeInTheDocument();
  });

  it('clears every applied filter at once via Clear all filters', () => {
    render(() => (
      <NowList
        records={records}
        columns={[{ field: 'number' }, { field: 'short_description', label: 'Short description' }]}
      />
    ));
    expect(screen.queryByRole('button', { name: /clear all filters/i })).toBeNull();

    change(screen.getByRole('textbox', { name: /filter value for number/i }), 'INC001');
    change(screen.getByRole('textbox', { name: /filter value for short description/i }), 'email');
    expect(screen.queryByText('INC002')).toBeNull();

    click(screen.getByRole('button', { name: /clear all filters/i }));

    expect(screen.getByText('INC002')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /filter value for number/i })).toHaveValue('');
    expect(screen.getByRole('textbox', { name: /filter value for short description/i })).toHaveValue('');
    expect(screen.queryByRole('button', { name: /clear all filters/i })).toBeNull();
  });

  it('counts applied filters in the toggle badge', () => {
    render(() => <NowList records={records} columns={[{ field: 'short_description', label: 'Short description' }]} />);
    const toggle = screen.getByRole('button', { name: /hide filters/i });
    expect(toggle).not.toHaveTextContent('1');
    change(screen.getByRole('textbox', { name: /filter value for short description/i }), 'email');
    expect(toggle).toHaveTextContent('1');
  });

  it('renders an empty filter cell for a column opted out with filterable: false', () => {
    render(() => (
      <NowList
        records={records}
        columns={[
          { field: 'number', label: 'Number', filterable: false },
          { field: 'short_description', label: 'Short description' },
        ]}
      />
    ));
    expect(screen.queryByRole('combobox', { name: /filter operator for number/i })).toBeNull();
    expect(screen.getByRole('combobox', { name: /filter operator for short description/i })).toBeInTheDocument();
  });
});

/* ─── table mode filtering ─── */

describe('NowList — table mode filtering', () => {
  const records = [
    makeRecord('1', {
      short_description: { value: 'Email server down', displayValue: 'Email server down' },
    }),
  ];
  const columns = [{ name: 'short_description', label: 'Short description', internalType: 'string', sortable: true }];

  async function renderList() {
    serve({ records, total: 100, columns });
    await mount(() => (
      <NowList
        table="incident"
        query="active=true"
        columns={[{ field: 'short_description', label: 'Short description' }]}
      />
    ));
  }

  // The filter row is visible by default, so just grab the input.
  function openFilterInput() {
    return screen.getByRole('textbox', { name: /filter value for short description/i });
  }

  // The query building now lives in core (see filters.test.ts /
  // buildFilterQuery); the React layer just hands the loader the structured
  // `filters` option (base query stays untouched).
  it('passes the applied filter to the loader as a structured option', async () => {
    await renderList();
    const input = openFilterInput();
    change(input, 'email');
    keyDown(input, { key: 'Enter' });
    expectLastRequest('incident', {
      query: 'active=true',
      filters: { short_description: { operator: 'contains', value: 'email' } },
    });
  });

  it('commits the value on Enter', async () => {
    await renderList();
    const input = openFilterInput();
    change(input, 'email');
    keyDown(input, { key: 'Enter' });
    expectLastRequest('incident', { filters: { short_description: { operator: 'contains', value: 'email' } } });
  });

  it('does not query while typing or on blur, only on Enter', async () => {
    await renderList();
    vi.useFakeTimers();
    try {
      const input = openFilterInput();
      change(input, 'e');
      change(input, 'em');
      change(input, 'ema');
      blur(input);
      vi.advanceTimersByTime(1000);
      expectLastRequest('incident', { filters: {} });
      keyDown(input, { key: 'Enter' });
      expectLastRequest('incident', { filters: { short_description: { operator: 'contains', value: 'ema' } } });
    } finally {
      vi.useRealTimers();
    }
  });

  it("holds the remove button's place while there is nothing to remove", async () => {
    await renderList();
    const input = openFilterInput();
    const control = assertElement(input.parentElement);
    expect(control.querySelector('.ds-list__filter-remove-slot')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /^clear .* filter$/i })).toBeNull();
    change(input, 'email');
    expect(control.querySelector('.ds-list__filter-remove-slot')).toBeNull();
    expect(screen.getByRole('button', { name: /clear short description filter/i })).toBeTruthy();
  });

  it("keeps the remove button while an applied value's text is cleared", async () => {
    await renderList();
    const input = openFilterInput();
    change(input, 'email');
    keyDown(input, { key: 'Enter' });
    change(input, '');
    click(screen.getByRole('button', { name: /clear short description filter/i }));
    expectLastRequest('incident', { filters: {} });
  });

  it("doesn't apply the Enter that confirms an input method's text", async () => {
    await renderList();
    const input = openFilterInput();
    change(input, 'メール');
    keyDown(input, { key: 'Enter', isComposing: true });
    expectLastRequest('incident', { filters: {} });
  });

  it("shows a cell action's value in place of text that was not applied", async () => {
    await renderList();
    const input = openFilterInput();
    change(input, 'Email server down');
    keyDown(input, { key: 'Enter' });
    change(input, 'printer');
    const cell = assertElement(document.querySelector('.ds-list__cell'));
    await openCellActions(cell);
    await userEvent.click(screen.getByRole('menuitem', { name: /show matching/i }));
    expect((openFilterInput() as HTMLInputElement).value).toBe('Email server down');
  });

  it('keeps the remove button for an applied value of only commas', async () => {
    await renderList();
    const input = openFilterInput();
    change(input, ',');
    keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('button', { name: /clear short description filter/i })).toBeTruthy();
  });

  it('clears text that was not applied when Clear all filters runs', async () => {
    serve({
      records,
      total: 100,
      columns: [...columns, { name: 'number', label: 'Number', internalType: 'string', sortable: true }],
    });
    await mount(() => (
      <NowList
        table="incident"
        columns={[
          { field: 'short_description', label: 'Short description' },
          { field: 'number', label: 'Number' },
        ]}
      />
    ));
    const applied = openFilterInput();
    change(applied, 'email');
    keyDown(applied, { key: 'Enter' });
    change(screen.getByRole('textbox', { name: /filter value for number/i }), 'INC00');
    click(screen.getByRole('button', { name: /clear all filters/i }));
    expect((screen.getByRole('textbox', { name: /filter value for number/i }) as HTMLInputElement).value).toBe('');
  });

  it('resets to the first page (offset 0) when a filter changes', async () => {
    await renderList();
    // Page forward first so offset is non-zero.
    click(screen.getByRole('button', { name: /next page/i }));
    expectLastRequest('incident', { offset: expect.any(Number) });
    const input = openFilterInput();
    change(input, 'email');
    keyDown(input, { key: 'Enter' });
    expectLastRequest('incident', { offset: 0 });
  });

  it('clears the filter from the loader options when the filter is removed', async () => {
    await renderList();
    const input = openFilterInput();
    change(input, 'email');
    keyDown(input, { key: 'Enter' });
    expectLastRequest('incident', { filters: { short_description: { operator: 'contains', value: 'email' } } });
    click(screen.getByRole('button', { name: /clear short description filter/i }));
    expectLastRequest('incident', { filters: {} });
  });

  it('clears the filter from the loader options via Clear all filters', async () => {
    await renderList();
    const input = openFilterInput();
    change(input, 'email');
    keyDown(input, { key: 'Enter' });
    expectLastRequest('incident', { filters: { short_description: { operator: 'contains', value: 'email' } } });
    click(screen.getByRole('button', { name: /clear all filters/i }));
    expectLastRequest('incident', { filters: {} });
  });
});

/* ─── cell quick-filter actions ─── */

describe('NowList — table mode filtering (reference columns)', () => {
  const records = [
    makeRecord('1', {
      assignment_group: { value: '36c741fa', displayValue: 'Openspace' },
    }),
  ];
  const referenceColumn: ListColumn = {
    name: 'assignment_group',
    label: 'Assignment group',
    internalType: 'reference',
    referenceTable: 'sys_user_group',
    referenceDisplayField: 'name',
    sortable: true,
  };

  function renderList(column: ListColumn = referenceColumn) {
    serve({ records, total: 1, columns: [column] });
    return mount(() => <NowList table="incident" columns={[{ field: 'assignment_group', label: 'Assignment group' }]} />);
  }

  function typeFilter(text: string) {
    const input = screen.getByRole('textbox', { name: /filter value for assignment group/i });
    change(input, text);
    keyDown(input, { key: 'Enter' });
  }

  it('matches typed text against the display field, not the stored sys_id', async () => {
    await renderList();
    await userEvent.click(screen.getByRole('combobox', { name: /filter operator for assignment group/i }));
    await userEvent.click(screen.getByRole('option', { name: 'is' }));
    typeFilter('Openspace');
    expectLastRequest('incident', {
      filters: { assignment_group: { operator: 'is', value: 'Openspace', queryField: 'assignment_group.name' } },
    });
  });

  it('tests the reference itself for is empty', async () => {
    await renderList();
    await userEvent.click(screen.getByRole('combobox', { name: /filter operator for assignment group/i }));
    await userEvent.click(screen.getByRole('option', { name: 'is empty' }));
    expectLastRequest('incident', { filters: { assignment_group: { operator: 'isempty', value: '' } } });
  });

  it('keeps the sys_id for Show matching', async () => {
    const { container } = await renderList();
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    await openCellActions(cell);
    await userEvent.click(screen.getByRole('menuitem', { name: /show matching/i }));
    expectLastRequest('incident', { filters: { assignment_group: { operator: 'is', value: '36c741fa' } } });
  });

  it('drops the Show matching sys_id when a text operator replaces is', async () => {
    const { container } = await renderList();
    const cell = assertElement(container.querySelector('.ds-list__cell'));
    await openCellActions(cell);
    await userEvent.click(screen.getByRole('menuitem', { name: /show matching/i }));
    // Let the cell's menu finish closing: it hands focus back as it goes, and in
    // a busy run that landed on the operator list just opened and shut it
    // with nothing chosen. Nobody opens the one within a frame of the other.
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 50));
    await settle();
    await userEvent.click(screen.getByRole('combobox', { name: /filter operator for assignment group/i }));
    await userEvent.click(screen.getByRole('option', { name: 'contains' }));
    await waitFor(() => expectLastFilters({ assignment_group: { operator: 'contains', value: '', queryField: 'assignment_group.name' } }));
    // What upstream's hook is handed, the filter row shows here: the operator, and the sys_id gone.
    expect(screen.getByRole('combobox', { name: /filter operator for assignment group/i })).toHaveTextContent('contains');
    expect(screen.getByRole('textbox', { name: /filter value for assignment group/i })).toHaveValue('');
  });

  it('tests the reference itself when the layout reports no display field', async () => {
    await renderList({ ...referenceColumn, referenceDisplayField: undefined });
    typeFilter('Openspace');
    expectLastRequest('incident', { filters: { assignment_group: { operator: 'contains', value: 'Openspace' } } });
  });
});

describe('NowList — table mode filtering (boolean columns)', () => {
  const records = [makeRecord('1', { active: { value: 'true', displayValue: 'true' } })];
  const columns = [{ name: 'active', label: 'Active', internalType: 'boolean', sortable: true }];

  async function renderList() {
    serve({ records, total: 1, columns });
    await mount(() => <NowList table="sys_user" columns={[{ field: 'active', label: 'Active' }]} />);
  }

  it('offers only the equality operators', async () => {
    await renderList();
    await userEvent.click(screen.getByRole('combobox', { name: /filter operator for active/i }));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['is', 'is not', 'is empty', 'is not empty']);
  });

  it('sends active=true when true is picked', async () => {
    await renderList();
    expect(screen.queryByRole('textbox', { name: /filter value for active/i })).toBeNull();
    await userEvent.click(screen.getByRole('combobox', { name: /filter value for active/i }));
    await userEvent.click(screen.getByRole('option', { name: 'true' }));
    expectLastRequest('sys_user', { filters: { active: { operator: 'is', value: 'true' } } });
  });
});

describe('NowList — table mode filtering (date columns)', () => {
  const records = [
    makeRecord('1', {
      opened_at: { value: '2026-12-16 10:30:00', displayValue: '2026-12-16 02:30:00' },
    }),
  ];
  const columns = [{ name: 'opened_at', label: 'Opened', internalType: 'glide_date_time', sortable: true }];

  async function renderList() {
    serve({ records, total: 1, columns });
    await mount(() => <NowList table="incident" columns={[{ field: 'opened_at', label: 'Opened' }]} />);
  }

  it('offers the date operators, starting on on', async () => {
    await renderList();
    const operator = screen.getByRole('combobox', { name: /filter operator for opened/i });
    expect(operator.textContent).toBe('on');
    await userEvent.click(operator);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'on',
      'not on',
      'before',
      'after',
      'between',
      'is empty',
      'is not empty',
    ]);
  });

  function typeDate(input: HTMLElement, value: string) {
    keyDown(input, { key: value.slice(-1) });
    change(input, value);
  }

  it('filters at once on a date picked from the date picker', async () => {
    await renderList();
    const input = screen.getByLabelText(/filter date for opened/i);
    expect(input.getAttribute('type')).toBe('date');
    change(input, '2026-12-16');
    expect(lastFilters()).toEqual({ opened_at: { operator: 'on', value: '2026-12-16' } });
  });

  it('filters on a typed date on Enter, not while it is typed', async () => {
    await renderList();
    const input = screen.getByLabelText(/filter date for opened/i);
    typeDate(input, '0002-12-16');
    typeDate(input, '2026-12-16');
    expect(lastFilters()).toEqual({});
    keyDown(input, { key: 'Enter' });
    expect(lastFilters()).toEqual({ opened_at: { operator: 'on', value: '2026-12-16' } });
  });

  it('filters on a typed date when focus leaves the date input', async () => {
    await renderList();
    const input = screen.getByLabelText(/filter date for opened/i);
    typeDate(input, '2026-12-16');
    blur(input);
    expect(lastFilters()).toEqual({ opened_at: { operator: 'on', value: '2026-12-16' } });
  });

  it('keeps the date as the start of a between range', async () => {
    await renderList();
    change(screen.getByLabelText(/filter date for opened/i), '2026-12-01');
    await userEvent.click(screen.getByRole('combobox', { name: /filter operator for opened/i }));
    await userEvent.click(screen.getByRole('option', { name: 'between' }));
    expect((screen.getByLabelText(/filter from date for opened/i) as HTMLInputElement).value).toBe('2026-12-01');
    const from = screen.getByLabelText(/filter from date for opened/i);
    const to = screen.getByLabelText(/filter to date for opened/i);
    typeDate(to, '2026-12-16');
    blur(from, { relatedTarget: to });
    expectLastFilters({ opened_at: { operator: 'between', value: '2026-12-01,' } });
    keyDown(to, { key: 'Enter' });
    expect(lastFilters()).toEqual({ opened_at: { operator: 'between', value: '2026-12-01,2026-12-16' } });
  });

  it("adds Show matching's is to a date column's menu", async () => {
    await renderList();
    const cell = assertElement(document.querySelector('.ds-list__cell'));
    await openCellActions(cell);
    await userEvent.click(screen.getByRole('menuitem', { name: /show matching/i }));
    const operator = screen.getByRole('combobox', { name: /filter operator for opened/i });
    expect(operator.textContent).toBe('is');
    await userEvent.click(operator);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'on',
      'not on',
      'before',
      'after',
      'between',
      'is empty',
      'is not empty',
      'is',
    ]);
  });

  it('keeps the start date going back to on, and drops it through is empty', async () => {
    await renderList();
    const pick = async (name: string) => {
      await userEvent.click(screen.getByRole('combobox', { name: /filter operator for opened/i }));
      await userEvent.click(screen.getByRole('option', { name }));
    };
    await pick('between');
    change(screen.getByLabelText(/filter from date for opened/i), '2026-12-01');
    change(screen.getByLabelText(/filter to date for opened/i), '2026-12-16');
    await pick('on');
    expect(lastFilters()).toEqual({ opened_at: { operator: 'on', value: '2026-12-01' } });
    await pick('is empty');
    await pick('on');
    expectLastFilters({ opened_at: { operator: 'on', value: '' } });
    expect(screen.getByLabelText(/filter date for opened/i)).toHaveValue('');
  });
});

describe('NowList — table mode filtering (attachment columns)', () => {
  async function renderList() {
    serve({
      records: [makeRecord('1', {})],
      total: 1,
      columns: [{ name: 'u_file', label: 'File', internalType: 'sc_attachment', sortable: true }],
    });
    await mount(() => <NowList table="incident" columns={[{ field: 'u_file', label: 'File' }]} />);
  }

  it('waits for an operator and applies the one picked', async () => {
    await renderList();
    const operator = screen.getByRole('combobox', { name: /filter operator for file/i });
    expect(operator.textContent).toBe('Choose operator');
    expect(screen.queryByRole('button', { name: /clear file filter/i })).toBeNull();
    await userEvent.click(operator);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['is empty', 'is not empty']);
    await userEvent.click(screen.getByRole('option', { name: 'is empty' }));
    expectLastRequest('incident', { filters: { u_file: { operator: 'isempty', value: '' } } });
    expect(screen.getByRole('button', { name: /clear file filter/i })).toBeTruthy();
  });
});

/* ─── table mode filtering: choice-backed columns ─── */
//
// A choice field's stored value (e.g. incident `priority` stores `1`) differs
// from its display label ("1 - Critical"). A free-text filter sent straight
// into the server-side query compares against the label and never matches,
// silently returning zero rows — see `useChoiceFilterOptions`. These columns
// get a dropdown of the field's real values instead.

describe('NowList — table mode filtering (choice columns)', () => {
  const records = [makeRecord('1', { priority: { value: '1', displayValue: '1 - Critical' } })];

  // `isChoice` mirrors the layout's own signal (see `ListColumn.isChoice`) —
  // independent of `internalType`, since e.g. incident's `priority` reports
  // `internalType: "integer"` but is choice-backed.
  async function renderList(internalType: string, isChoice = true) {
    serve({
      records,
      total: 1,
      columns: [{ name: 'priority', label: 'Priority', internalType, sortable: true, isChoice }],
    });
    await mount(() => <NowList table="incident" columns={[{ field: 'priority', label: 'Priority' }]} />);
  }

  function mockChoices() {
    vi.mocked(fetchListFilterChoiceOptionsBatch).mockResolvedValue({
      priority: [
        { value: '', label: '-- None --' },
        { value: '1', label: '1 - Critical' },
        { value: '2', label: '2 - High' },
        { value: '3', label: '3 - Moderate' },
      ],
    });
  }

  it('hides the operator picker and renders a checklist trigger once real options resolve', async () => {
    mockChoices();
    await renderList('integer');

    expect(await screen.findByRole('button', { name: /filter value for priority/i })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /filter operator for priority/i })).toBeNull();
  });

  it('commits the raw values of every checked option, joined by comma, as an `in` filter', async () => {
    mockChoices();
    await renderList('integer');

    const trigger = await screen.findByRole('button', { name: /filter value for priority/i });
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('checkbox', { name: '1 - Critical' }));
    await userEvent.click(screen.getByRole('checkbox', { name: '2 - High' }));

    // The raw stored values ("1", "2"), not the labels, go into the query.
    expectLastRequest('incident', { filters: { priority: { operator: 'in', value: '1,2' } } });
  });

  it('checks every option via Select all, and clears them via Select none', async () => {
    mockChoices();
    await renderList('integer');

    const trigger = await screen.findByRole('button', { name: /filter value for priority/i });
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expectLastRequest('incident', { filters: { priority: { operator: 'in', value: '1,2,3' } } });

    await userEvent.click(screen.getByRole('button', { name: 'Select none' }));
    // An empty selection is inactive (matches the text-input filters'
    // blank-value convention) — it clears the query clause but leaves the
    // row configured as an `in` filter.
    expectLastFilters({ priority: { operator: 'in', value: '' } });
    expect(screen.getByRole('checkbox', { name: '1 - Critical' })).not.toBeChecked();
  });

  it('falls back to a text input with the full operator menu when the field has no real choice list', async () => {
    vi.mocked(fetchListFilterChoiceOptionsBatch).mockResolvedValue({
      priority: [{ value: '', label: '-- None --' }],
    });
    await renderList('integer');

    expect(await screen.findByRole('textbox', { name: /filter value for priority/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /filter operator for priority/i })).toBeInTheDocument();
  });

  it('filters a choice-backed reference column on its sys_ids, not its display field', async () => {
    vi.mocked(fetchListFilterChoiceOptionsBatch).mockResolvedValue({
      priority: [{ value: '36c741fa', label: 'Openspace' }],
    });
    serve({
      records,
      total: 1,
      columns: [
        {
          name: 'priority',
          label: 'Priority',
          internalType: 'reference',
          referenceDisplayField: 'name',
          sortable: true,
          isChoice: true,
        },
      ],
    });
    await mount(() => <NowList table="incident" columns={[{ field: 'priority', label: 'Priority' }]} />);
    await userEvent.click(await screen.findByRole('button', { name: /filter value for priority/i }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Openspace' }));
    expectLastRequest('incident', { filters: { priority: { operator: 'in', value: '36c741fa' } } });
  });

  it('skips the choice lookup and keeps a text input for reference columns', async () => {
    await renderList('reference', false);

    expect(screen.getByRole('textbox', { name: /filter value for priority/i })).toBeInTheDocument();
    expect(vi.mocked(fetchListFilterChoiceOptionsBatch)).not.toHaveBeenCalled();
  });

  it('skips the choice lookup for a non-reference column the layout marks as not choice-backed', async () => {
    // e.g. a free-text or date column — `internalType` alone can't tell us
    // this (a genuine choice field like incident's `priority` also reports a
    // plain `integer` internalType), so the gate is `isChoice`, not a
    // `!== "reference"` guess.
    await renderList('string', false);

    expect(screen.getByRole('textbox', { name: /filter value for priority/i })).toBeInTheDocument();
    expect(vi.mocked(fetchListFilterChoiceOptionsBatch)).not.toHaveBeenCalled();
  });
});
