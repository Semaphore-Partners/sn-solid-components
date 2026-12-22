/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowList.test.tsx
 * at 201bb4d: its "data mode grouping" and "table mode grouping" blocks. See
 * ./README.md, and ./NowList.test.tsx for how the loader stands in for
 * upstream's mocked `useGlideList` hook.
 *
 * Changed for Solid: a `rerender` with new props is a signal read in the JSX,
 * set and flushed. A column label that is an element is given as a function
 * (`label: () => <em>Priority</em>`), as our `NowListColumn.label` asks: the
 * label shows in more than one place and a Solid element is one DOM node.
 * (Its type, `JSX.Element`, does not admit the function its comment asks for,
 * hence the cast.)
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { ListGroup, ListRecord } from '@servicenow/ui-sdk';
import { render, screen, userEvent } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@servicenow/ui-sdk')>()),
  loadGlideList: vi.fn(),
  fetchListFilterChoiceOptionsBatch: vi.fn(),
  fetchAvailableColumns: vi.fn(),
  saveListColumns: vi.fn(),
}));

import { NowList } from '../../../src/ui/NowList';
import { click, expectLastRequest, makeRecord, mount, resetSdk, serve, settle } from './NowList.fixture';

beforeEach(resetSdk);

/* ─── data mode grouping (client-side) ─── */

describe('NowList — data mode grouping', () => {
  const records: ListRecord[] = [
    makeRecord('1', {
      number: { value: 'INC001', displayValue: 'INC001' },
      state: { value: '1', displayValue: 'New' },
    }),
    makeRecord('2', {
      number: { value: 'INC002', displayValue: 'INC002' },
      state: { value: '2', displayValue: 'In Progress' },
    }),
    makeRecord('3', {
      number: { value: 'INC003', displayValue: 'INC003' },
      state: { value: '1', displayValue: 'New' },
    }),
  ];

  it('renders one collapsible header per distinct group value', () => {
    render(() => <NowList records={records} defaultGroupBy="state" />);
    expect(screen.getByRole('button', { name: /New/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In Progress/ })).toBeInTheDocument();
  });

  it("shows each group's record count", () => {
    render(() => <NowList records={records} columns={[{ field: 'number' }]} defaultGroupBy="state" />);
    // "New" has 2 records, "In Progress" has 1.
    const newGroup = screen.getByRole('button', { name: /New/ });
    expect(newGroup).toHaveTextContent('2');
    const inProgress = screen.getByRole('button', { name: /In Progress/ });
    expect(inProgress).toHaveTextContent('1');
  });

  it('keeps group rows collapsed by default (cells hidden)', () => {
    render(() => <NowList records={records} defaultGroupBy="state" />);
    expect(screen.queryByText('INC001')).toBeNull();
    expect(screen.queryByText('INC002')).toBeNull();
  });

  it("expands a group's rows when its header is clicked", () => {
    render(() => <NowList records={records} defaultGroupBy="state" />);
    click(screen.getByRole('button', { name: /New/ }));
    // Both "New" records become visible; the "In Progress" row stays hidden.
    expect(screen.getByText('INC001')).toBeInTheDocument();
    expect(screen.getByText('INC003')).toBeInTheDocument();
    expect(screen.queryByText('INC002')).toBeNull();
  });

  it('collapses an expanded group when its header is clicked again', () => {
    render(() => <NowList records={records} defaultGroupBy="state" />);
    const newGroup = screen.getByRole('button', { name: /New/ });
    click(newGroup);
    expect(screen.getByText('INC001')).toBeInTheDocument();
    click(newGroup);
    expect(screen.queryByText('INC001')).toBeNull();
  });

  it('falls back to the raw value for a group label when no display value exists', () => {
    const noDisplay: ListRecord[] = [
      makeRecord('1', {
        number: { value: 'INC001', displayValue: 'INC001' },
        state: { value: 'open', displayValue: '' },
      }),
    ];
    render(() => <NowList records={noDisplay} defaultGroupBy="state" />);
    expect(screen.getByRole('button', { name: /open/ })).toBeInTheDocument();
  });

  it('labels a blank group value as (empty)', () => {
    const withBlank: ListRecord[] = [makeRecord('1', { number: { value: 'INC001', displayValue: 'INC001' } })];
    render(() => <NowList records={withBlank} defaultGroupBy="state" />);
    expect(screen.getByRole('button', { name: /\(empty\)/ })).toBeInTheDocument();
  });

  it('expands every group via the expand-all control, then collapses them', () => {
    render(() => <NowList records={records} defaultGroupBy="state" />);
    const expandAll = screen.getByRole('button', { name: /expand all groups/i });
    click(expandAll);
    expect(screen.getByText('INC001')).toBeInTheDocument();
    expect(screen.getByText('INC002')).toBeInTheDocument();
    // The control now collapses all.
    click(screen.getByRole('button', { name: /collapse all groups/i }));
    expect(screen.queryByText('INC001')).toBeNull();
  });

  it('resets expanded groups to collapsed when the grouped field changes', async () => {
    const { container } = render(() => (
      <NowList records={records} columns={[{ field: 'state' }, { field: 'number' }]} defaultGroupBy="state" />
    ));
    // Expand the "New" group — its data rows render.
    click(screen.getByRole('button', { name: /New/ }));
    expect(container.querySelectorAll('.ds-list__row').length).toBeGreaterThan(0);
    // Re-group by another field via its header menu. The expanded set resets,
    // so the new grouping starts fully collapsed (no data rows rendered).
    await userEvent.click(screen.getAllByRole('button', { name: /column options/i })[1]);
    await userEvent.click(screen.getByRole('menuitem', { name: /group by/i }));
    expect(container.querySelectorAll('.ds-list__row')).toHaveLength(0);
  });

  it('names each column menu button after its column', () => {
    render(() => (
      <NowList
        records={records}
        columns={[{ field: 'state', label: 'State' }, { field: 'number' }, { field: 'priority', label: (() => <em>Priority</em>) as unknown as JSX.Element }]}
      />
    ));
    const names = screen
      .getAllByRole('button', { name: /^column options/i })
      .map((button) => button.getAttribute('aria-label'));
    expect(names).toEqual(['Column options for State', 'Column options for number', 'Column options for priority']);
  });

  it('groups by a column from its header menu', async () => {
    render(() => <NowList records={records} columns={[{ field: 'state' }]} />);
    // Ungrouped to start: header menu offers "Group by".
    await userEvent.click(screen.getByRole('button', { name: /column options/i }));
    await userEvent.click(screen.getByRole('menuitem', { name: /group by/i }));
    // Now grouped: the "New" group header appears.
    expect(screen.getByRole('button', { name: /New/ })).toBeInTheDocument();
  });

  it("removes grouping from the active column's header menu", async () => {
    render(() => <NowList records={records} columns={[{ field: 'state' }]} defaultGroupBy="state" />);
    await userEvent.click(screen.getByRole('button', { name: /column options/i }));
    await userEvent.click(screen.getByRole('menuitem', { name: /ungroup by/i }));
    // Grouping cleared: the group header is gone, plain rows return (both
    // records whose state is "New" render as cells).
    expect(screen.queryByRole('button', { name: /New/ })).toBeNull();
    expect(screen.getAllByText('New')).toHaveLength(2);
  });

  it('omits the group-by menu for a column marked groupable: false', () => {
    render(() => <NowList records={records} columns={[{ field: 'state', groupable: false }]} />);
    expect(screen.queryByRole('button', { name: /column options/i })).toBeNull();
  });
});

/* ─── table mode grouping (server-side) ─── */

describe('NowList — table mode grouping', () => {
  const makeGroup = (value: string, label: string, count: number): ListGroup => ({
    value,
    label,
    field: 'priority',
    count,
    records: [
      makeRecord(`${value}-1`, {
        number: { value: `INC-${value}`, displayValue: `INC-${value}` },
        priority: { value, displayValue: label },
      }),
    ],
  });

  it('renders server group buckets with their true totals', async () => {
    const groups = [makeGroup('1', 'Critical', 42), makeGroup('2', 'High', 17)];
    serve({ records: groups.flatMap((g) => g.records), groups, groupCount: 2 });
    await mount(() => <NowList table="incident" columns={[{ field: 'number' }]} defaultGroupBy="priority" />);
    const critical = screen.getByRole('button', { name: /Critical/ });
    expect(critical).toHaveTextContent('42');
    expect(screen.getByRole('button', { name: /High/ })).toHaveTextContent('17');
  });

  it('starts grouped by the GROUPBY in query', async () => {
    await mount(() => <NowList table="incident" query="active=true^GROUPBYstate" />);
    expectLastRequest('incident', { groupBy: 'state' });
  });

  it('prefers defaultGroupBy over a GROUPBY in query', async () => {
    await mount(() => <NowList table="incident" query="active=true^GROUPBYstate" defaultGroupBy="priority" />);
    expectLastRequest('incident', { groupBy: 'priority' });
  });

  it.each([
    ['active=true^GROUPBYstate', 'active=true^GROUPBYpriority', 'priority'],
    ['active=true', 'active=true^GROUPBYstate', 'state'],
    ['active=true^GROUPBYstate', 'active=true', undefined],
  ])('follows the GROUPBY when query changes from %s to %s', async (from, to, groupBy) => {
    const [query, setQuery] = createSignal(from);
    await mount(() => <NowList table="incident" query={query()} />);
    setQuery(to);
    flush();
    await settle();
    expectLastRequest('incident', { groupBy });
  });

  it('keeps defaultGroupBy when query changes', async () => {
    const [query, setQuery] = createSignal('active=true^GROUPBYstate');
    await mount(() => <NowList table="incident" query={query()} defaultGroupBy="priority" />);
    setQuery('active=true^GROUPBYimpact');
    flush();
    await settle();
    expectLastRequest('incident', { groupBy: 'priority' });
  });

  // Upstream reads `defaultGroupBy` once, on mount: a later change to it is ignored, and a
  // list mounted without one keeps following the query's GROUPBY. Ours reads it live: taken
  // away, the query's GROUPBY applies ("impact", not "priority"); given later, it wins
  // ("priority", not "impact").
  it.fails.each([
    ['priority', undefined, 'priority'],
    [undefined, 'priority', 'impact'],
  ])('reads defaultGroupBy on mount only (%s, then %s)', async (first, second, groupBy) => {
    const [props, setProps] = createSignal({ query: 'active=true^GROUPBYstate', defaultGroupBy: first });
    await mount(() => <NowList table="incident" query={props().query} defaultGroupBy={props().defaultGroupBy} />);
    setProps({ query: 'active=true^GROUPBYimpact', defaultGroupBy: second });
    flush();
    await settle();
    expectLastRequest('incident', { groupBy });
  });

  it('keeps a group picked from a column menu when query changes', async () => {
    const [query, setQuery] = createSignal('active=true^GROUPBYstate');
    await mount(() => <NowList table="incident" columns={[{ field: 'priority' }]} query={query()} />);
    await userEvent.click(screen.getByRole('button', { name: /column options/i }));
    await userEvent.click(screen.getByRole('menuitem', { name: /group by/i }));
    setQuery('active=true^GROUPBYimpact');
    flush();
    await settle();
    expectLastRequest('incident', { groupBy: 'priority' });
  });

  it('labels a blank server group value as (empty)', async () => {
    const blank: ListGroup = {
      value: '',
      label: '',
      field: 'priority',
      count: 3,
      records: [makeRecord('x', { number: { value: 'INC-X', displayValue: 'INC-X' } })],
    };
    serve({ records: blank.records, groups: [blank], groupCount: 1 });
    await mount(() => <NowList table="incident" columns={[{ field: 'number' }]} defaultGroupBy="priority" />);
    expect(screen.getByRole('button', { name: /\(empty\)/ })).toBeInTheDocument();
  });

  it('counts groups (not records) in the pager footer', async () => {
    const groups = [makeGroup('1', 'Critical', 42), makeGroup('2', 'High', 17)];
    serve({ records: groups.flatMap((g) => g.records), groups, groupCount: 5 });
    await mount(() => <NowList table="incident" columns={[{ field: 'number' }]} defaultGroupBy="priority" />);
    expect(screen.getByText(/of 5 groups/)).toBeInTheDocument();
  });

  it('labels the page-size selector as rows-per-group while grouped', async () => {
    const groups = [makeGroup('1', 'Critical', 42)];
    serve({ records: groups.flatMap((g) => g.records), groups, groupCount: 1 });
    await mount(() => <NowList table="incident" columns={[{ field: 'number' }]} defaultGroupBy="priority" />);
    expect(screen.getByRole('combobox', { name: /rows per group/i })).toBeInTheDocument();
  });

  it('paginates by the learned group window when more groups exist than fit a page', async () => {
    const groups = [makeGroup('1', 'Critical', 42), makeGroup('2', 'High', 17)];
    serve({
      records: groups.flatMap((g) => g.records),
      groups,
      // groupCount (5) > groups.length (2) → window of 2 is learned,
      // so the pager steps by 2 groups per page.
      groupCount: 5,
    });
    await mount(() => <NowList table="incident" columns={[{ field: 'number' }]} defaultGroupBy="priority" />);
    click(screen.getByRole('button', { name: /next page/i }));
    expectLastRequest('incident', { offset: 2 });
  });

  it('re-fetches grouped and resets to the first page when grouping from a header menu', async () => {
    serve({
      records: [makeRecord('1', { priority: { value: '1', displayValue: 'Critical' } })],
      columns: [{ name: 'priority', label: 'Priority', internalType: 'string', sortable: true, groupable: true }],
    });
    await mount(() => <NowList table="incident" columns={[{ field: 'priority' }]} />);
    await userEvent.click(screen.getByRole('button', { name: /column options/i }));
    await userEvent.click(screen.getByRole('menuitem', { name: /group by/i }));
    await settle();
    expectLastRequest('incident', { groupBy: 'priority', offset: 0 });
  });
});
