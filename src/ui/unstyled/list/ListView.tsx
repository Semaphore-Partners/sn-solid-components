import { children, createMemo, createSignal, createUniqueId, For, Repeat, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { ListFilter, ListRecord } from '@servicenow/ui-sdk';
import { Badge } from '../Badge';
import { focusedIn } from '../controllable';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../DropdownMenu';
import { Skeleton } from '../form/Skeleton';
import { Icon } from '../icons';
import * as paths from '../iconPaths';
import { ListActionButton, RemoveButtonSlot } from './ActionButton';
import {
  activeFilterCount,
  cellContent,
  columnLabelText,
  cssWidth,
  customRendered,
  EMPTY_GROUP_LABEL,
  groupRecords,
  inferColumns,
  referenceQueryField,
  sameColumns,
} from './columns';
import type { RecordGroup } from './columns';
import { ColumnFilter, createChoiceFilterOptions } from './filters';
import { Pager } from './Pager';
import type { ListViewProps, NowListCellContext, NowListColumn } from './types';

const INTERACTIVE = 'button, a[href], input, select, textarea, [role=button], [role=menuitem]';

/**
 * Whether a click or key on a row opens it: not when it began on a control
 * inside the row, such as a button in a custom cell, and not when it came
 * up from a menu or dialog a cell opened, which sits elsewhere in the page.
 */
function activatesRow(event: Event & { currentTarget: Element }): boolean {
  const target = event.target;
  return target instanceof Element && event.currentTarget.contains(target) && target.closest(INTERACTIVE) === null;
}

/** A header's menu: group by this column, or stop. */
function ColumnHeaderMenu(props: {
  label: JSX.Element;
  labelText: string;
  grouped: boolean;
  onGroup: () => void;
  onUngroup: () => void;
}): JSX.Element {
  return (
    <DropdownMenu placement="bottom-start">
      <DropdownMenuTrigger class="ds-list__th-menu" aria-label={`Column options for ${props.labelText}`}>
        <Icon path={paths.dotsVertical} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <Show
          when={props.grouped}
          fallback={<DropdownMenuItem onSelect={props.onGroup}>Group by {props.label}</DropdownMenuItem>}
        >
          <DropdownMenuItem onSelect={props.onUngroup}>Ungroup by {props.label}</DropdownMenuItem>
        </Show>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * A cell's menu: filter the column to this cell's value, or to every other.
 * It replaces the column's filter.
 *
 * A page has a menu for nearly every cell and few are ever opened, so each
 * is a plain button until the pointer or focus first reaches it. Only then
 * is the menu behind it built.
 */
function CellActionsMenu(props: {
  value: string;
  labelText: string;
  onFilter: (filter: ListFilter) => void;
}): JSX.Element {
  const [built, setBuilt] = createSignal(false);
  // What reached the button first, which the menu then carries on from.
  type Reach = 'pointer' | 'focus' | 'click';
  let reachedBy = 'pointer' as Reach;
  let touched = false;
  const build = (by: Reach) => {
    reachedBy = by;
    setBuilt(true);
  };
  const label = () => `Cell actions for ${props.labelText}`;
  return (
    <Show
      when={built()}
      fallback={
        <button
          type="button"
          class="ds-list__cell-menu"
          aria-haspopup="menu"
          aria-expanded="false"
          aria-label={label()}
          // Not for a finger: its press arrives with the enter, and would
          // land on a button that had just been swapped out. A tap builds
          // the menu open, by the click below.
          onPointerEnter={(event) => event.pointerType !== 'touch' && build('pointer')}
          onPointerDown={(event) => (touched = event.pointerType === 'touch')}
          // A press that became a scroll has no focus or click to follow.
          onPointerCancel={() => (touched = false)}
          // Some browsers focus a button on a tap, before its click. Only
          // that one focus is passed over.
          onFocus={() => {
            if (touched) touched = false;
            else build('focus');
          }}
          onClick={() => {
            touched = false;
            build('click');
          }}
        >
          <Icon path={paths.dotsVertical} />
        </button>
      }
    >
      <DropdownMenu placement="bottom-end" defaultOpen={reachedBy === 'click'}>
        <DropdownMenuTrigger
          class="ds-list__cell-menu"
          aria-label={label()}
          // The button that had focus is gone: its replacement takes it.
          ref={(trigger: HTMLElement) => {
            if (reachedBy === 'focus') queueMicrotask(() => trigger.focus());
          }}
        >
          <Icon path={paths.dotsVertical} />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => props.onFilter({ operator: 'is', value: props.value })}>
            Show matching
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => props.onFilter({ operator: 'isnot', value: props.value })}>
            Filter out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </Show>
  );
}

const SKELETON_WIDTHS = ['8rem', '12rem', '6rem', '10rem'];

/** The table's outline, shown while the first page loads. */
export function ListSkeleton(props: { columns: number; rows: number }): JSX.Element {
  return (
    <div class="ds-list__scroll">
      <table class="ds-list__table" aria-hidden="true">
        <thead class="ds-list__head">
          <tr>
            <Repeat count={props.columns}>
              {() => (
                <th class="ds-list__th">
                  <Skeleton width="6rem" />
                </th>
              )}
            </Repeat>
          </tr>
        </thead>
        <tbody>
          <Repeat count={props.rows}>
            {() => (
              <tr class="ds-list__row">
                <Repeat count={props.columns}>
                  {(i) => (
                    <td class="ds-list__cell">
                      <Skeleton width={SKELETON_WIDTHS[i % SKELETON_WIDTHS.length]} />
                    </td>
                  )}
                </Repeat>
              </tr>
            )}
          </Repeat>
        </tbody>
      </table>
    </div>
  );
}

/** The list's title bar, where there is no toolbar beside it. */
export function ListCaption(props: { children?: JSX.Element }): JSX.Element {
  const caption = children(() => props.children);
  return (
    <Show when={caption()}>
      <div class="ds-list__caption">
        <span class="ds-list__caption-text">{caption()}</span>
      </div>
    </Show>
  );
}

/** The table itself: toolbar, headers, filter row, rows or groups of rows, and footer. Both modes draw through it. */
export function ListView(props: ListViewProps): JSX.Element {
  // The caption can be anything, so the table is named by reference to it.
  const captionId = createUniqueId();
  const caption = children(() => props.caption);
  // The same columns keep the same objects, so a load that changes only the
  // rows leaves the headers and their filter inputs alone.
  const cols = createMemo(() => (props.columns?.length ? props.columns : inferColumns(props.records)), {
    equals: sameColumns,
  });

  const canSort = (column: NowListColumn) => !!props.onSort && column.sortable !== false && !!column.field;
  const canGroup = (column: NowListColumn) =>
    !!props.onGroupByChange && !!column.field && column.groupable !== false;
  const filtersEnabled = () => !props.hideFilter && !!props.onFilterChange;
  const canFilter = (column: NowListColumn) => filtersEnabled() && !!column.field && column.filterable !== false;
  const actionsEnabled = () => filtersEnabled() || !!props.onRefresh || !!props.onEditColumns;
  const cellContext: NowListCellContext = { reload: () => props.onRefresh?.() ?? Promise.resolve() };

  // Only the columns the layout says have choices are asked about, and all
  // of them in one request.
  const choiceOptions = createChoiceFilterOptions(
    () => props.table,
    () =>
      cols()
        .filter((column) => canFilter(column) && column.isChoice)
        .map((column) => column.field),
  );

  // Hiding the filter row hides the controls, not the filters.
  const appliedFilterCount = () => activeFilterCount(props.filters);
  const [filtersVisible, setFiltersVisible] = createSignal(true);
  const filterRowMounted = () => filtersEnabled() && (filtersVisible() || !!props.keepFilterRowMounted);
  const [resetKey, setResetKey] = createSignal(0);
  let rootElement!: HTMLDivElement;
  const clearAllFilters = () => {
    for (const field of Object.keys(props.filters ?? {})) props.onFilterChange?.(field, null);
    setResetKey((key) => key + 1);
    // The button goes once nothing is filtered: focus moves to the toolbar's filter button.
    queueMicrotask(() => {
      if (rootElement.contains(focusedIn(rootElement))) return;
      rootElement.querySelector<HTMLElement>('.ds-list__toolbar [aria-pressed]')?.focus();
    });
  };

  // Rows keep their place in the page across a load that brings the same
  // records as new objects, so a refresh keeps focus and rebuilds nothing.
  // Rows without ids of their own (a database view, rows built by hand) are
  // told apart as objects.
  const uniqueIds = createMemo(() => {
    const all = props.groups ? props.groups.flatMap((group) => group.records) : props.records;
    const seen = new Set<string>();
    for (const record of all) {
      if (!record.sysId || seen.has(record.sysId)) return false;
      seen.add(record.sysId);
    }
    return true;
  });
  const rowKey = (record: ListRecord): unknown => (uniqueIds() ? record.sysId : record);
  // A filter from a cell's menu. A column with choices filters by a
  // checklist, which says "one of these": so "this one" is that alone.
  // "Not this one" stays as it is (a list of every other choice would also
  // drop the rows with no value), and the filter row shows it as an operator.
  const filterFromCell = (column: NowListColumn, filter: ListFilter) => {
    const choice = choiceOptions()[column.field] && filter.operator === 'is';
    props.onFilterChange?.(column.field, choice ? { operator: 'in', value: filter.value } : filter);
  };

  // Groups start closed, and a change of the grouped field closes them all
  // again, even when the new field's values match the old one's.
  const [expanded, setExpanded] = createSignal<ReadonlySet<string>>(() => {
    void props.groupBy;
    return new Set<string>();
  });
  const toggleGroup = (key: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  // The instance's groups win: their counts are totals. Otherwise the rows
  // given are grouped here.
  const groups = createMemo<RecordGroup[] | null>(() => {
    if (props.groups) {
      return props.groups.map((group) => ({
        key: group.value,
        label: group.label || EMPTY_GROUP_LABEL,
        count: group.count,
        records: group.records,
      }));
    }
    return props.groupBy ? groupRecords(props.records, props.groupBy) : null;
  });
  const grouped = () => groups() != null;
  // The leading column holds the groups' toggles and the filter row's
  // "Clear all". While the filter row is kept in the page but hidden, and
  // nothing else needs the column, its width animates to nothing: dropping
  // it would shift every column at once.
  const hasGutter = () => grouped() || filterRowMounted();
  const gutterCollapsed = () => !grouped() && filterRowMounted() && !filtersVisible();
  const allCollapsed = () => {
    const all = groups() ?? [];
    return all.length > 0 && all.every((group) => !expanded().has(group.key));
  };
  const toggleAllGroups = () =>
    setExpanded(allCollapsed() ? new Set((groups() ?? []).map((group) => group.key)) : new Set<string>());

  const isEmpty = () => props.records.length === 0;
  // The headers show even with no rows: they say what the list holds. A
  // list with no columns at all (no rows to take them from) has no header row.
  const hasHeader = () => cols().length > 0 || hasGutter();
  const span = () => Math.max(1, cols().length + (hasGutter() ? 1 : 0));

  const Row = (row: { record: ListRecord }): JSX.Element => (
    <tr
      class="ds-list__row"
      data-clickable={props.onRowClick ? 'true' : undefined}
      tabindex={props.onRowClick ? 0 : undefined}
      onClick={(event) => {
        if (props.onRowClick && activatesRow(event)) props.onRowClick(row.record);
      }}
      onKeyDown={(event) => {
        if (!props.onRowClick || !activatesRow(event)) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          props.onRowClick(row.record);
        }
      }}
    >
      <Show when={hasGutter()}>
        <td class="ds-list__gutter-cell" />
      </Show>
      <For each={cols()}>
        {(column) => {
          const cell = () => (column.field ? row.record.fields[column.field] : undefined);
          return (
            <td
              class="ds-list__cell"
              data-align={column.align}
              // A reference carries a link, and is coloured as one.
              data-reference={!customRendered(column, props.typeRenderers) && cell()?.link ? 'true' : undefined}
              style={column.width != null ? { width: cssWidth(column.width) } : undefined}
            >
              <span class="ds-list__cell-inner">
                <span class="ds-list__cell-text">
                  {cellContent(row.record, column, cellContext, props.typeRenderers)}
                </span>
                <Show when={canFilter(column) && cell()?.value}>
                  {(value) => (
                    <CellActionsMenu
                      value={value()}
                      labelText={columnLabelText(column)}
                      onFilter={(filter) => filterFromCell(column, filter)}
                    />
                  )}
                </Show>
              </span>
            </td>
          );
        }}
      </For>
    </tr>
  );

  return (
    <div
      ref={rootElement}
      class={['ds-list', props.class]}
      data-loading={props.loading ? 'true' : undefined}
      aria-busy={props.loading ? 'true' : undefined}
    >
      <Show when={caption() || actionsEnabled()}>
        <div class="ds-list__caption">
          <Show when={caption()}>
            <span class="ds-list__caption-text" id={captionId}>
              {caption()}
            </span>
          </Show>
          <Show when={actionsEnabled()}>
            <div class="ds-list__toolbar">
              <Show when={props.onRefresh}>
                <ListActionButton label="Refresh" icon={<Icon path={paths.reload} />} onClick={() => void props.onRefresh?.()} />
              </Show>
              <Show when={props.onEditColumns}>
                <ListActionButton
                  label="Edit columns"
                  icon={<Icon path={paths.gear} />}
                  onClick={() => props.onEditColumns?.()}
                />
              </Show>
              <Show when={filtersEnabled()}>
                <ListActionButton
                  label={filtersVisible() ? 'Hide filters' : 'Show filters'}
                  icon={<Icon path={paths.mixerHorizontal} />}
                  pressed={filtersVisible()}
                  onClick={() => setFiltersVisible((visible) => !visible)}
                  badge={
                    <Show when={appliedFilterCount() > 0}>
                      <Badge tone="accent" class="ds-list__filter-badge">
                        {appliedFilterCount()}
                      </Badge>
                    </Show>
                  }
                />
              </Show>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={props.loading}>
        <div class="ds-list__progress" aria-hidden="true" />
      </Show>
      <div class="ds-list__scroll">
        <table
          class="ds-list__table"
          aria-labelledby={caption() ? captionId : undefined}
          data-gutter-collapsed={gutterCollapsed() ? '' : undefined}
        >
          <Show when={hasHeader()}>
            <thead class="ds-list__head">
              <tr>
                <Show when={hasGutter()}>
                  <th scope="col" class="ds-list__th ds-list__gutter-th">
                    <Show when={grouped()}>
                      <button
                        type="button"
                        class="ds-list__expand-all"
                        onClick={toggleAllGroups}
                        aria-expanded={allCollapsed() ? 'false' : 'true'}
                        aria-label={allCollapsed() ? 'Expand all groups' : 'Collapse all groups'}
                      >
                        <Icon path={allCollapsed() ? paths.chevronRight : paths.chevronDown} />
                      </button>
                    </Show>
                  </th>
                </Show>
                <For each={cols()}>
                  {(column) => {
                    const active = () => (props.sort?.field === column.field ? props.sort : null);
                    const ascending = () => active()?.dir === 'asc';
                    return (
                      <th
                        scope="col"
                        class="ds-list__th"
                        data-align={column.align}
                        aria-sort={
                          active() ? (ascending() ? 'ascending' : 'descending') : canSort(column) ? 'none' : undefined
                        }
                        style={column.width != null ? { width: cssWidth(column.width) } : undefined}
                      >
                        <div class="ds-list__th-inner">
                          <span class="ds-list__th-main">
                            <Show
                              when={canSort(column)}
                              fallback={<span class="ds-list__th-label">{column.label ?? column.field}</span>}
                            >
                              <button type="button" class="ds-list__sort" onClick={() => props.onSort?.(column.field)}>
                                {column.label ?? column.field}
                                <span class="ds-list__sort-arrow" aria-hidden="true">
                                  {active() ? (ascending() ? '↑' : '↓') : ''}
                                </span>
                              </button>
                            </Show>
                            <Show when={props.groupBy === column.field}>
                              <Icon path={paths.stack} class="ds-list__th-group-icon" />
                            </Show>
                          </span>
                          <Show when={canGroup(column)}>
                            <ColumnHeaderMenu
                              label={column.label ?? column.field}
                              labelText={columnLabelText(column)}
                              grouped={props.groupBy === column.field}
                              onGroup={() => props.onGroupByChange?.(column.field)}
                              onUngroup={() => props.onGroupByChange?.(undefined)}
                            />
                          </Show>
                        </div>
                      </th>
                    );
                  }}
                </For>
              </tr>
              <Show when={filterRowMounted()}>
                <tr
                  class="ds-list__filter-row"
                  data-state={filtersVisible() ? 'open' : 'closed'}
                  aria-hidden={filtersVisible() ? undefined : 'true'}
                  inert={!filtersVisible()}
                >
                  <th class="ds-list__gutter-th ds-list__filter-gutter">
                    <div class="ds-list__filter-collapse">
                      <div class="ds-list__filter-collapse-inner">
                        <Show when={appliedFilterCount() > 0} fallback={<RemoveButtonSlot />}>
                          <ListActionButton
                            label="Clear all filters"
                            icon={<Icon path={paths.trash} />}
                            class="ds-list__filter-remove"
                            onClick={clearAllFilters}
                          />
                        </Show>
                      </div>
                    </div>
                  </th>
                  <For each={cols()}>
                    {(column) => (
                      <th class="ds-list__filter-cell" data-align={column.align}>
                        <div class="ds-list__filter-collapse">
                          <div class="ds-list__filter-collapse-inner">
                            <Show when={canFilter(column)}>
                              <ColumnFilter
                                label={columnLabelText(column)}
                                filter={props.filters?.[column.field]}
                                typedCommit={props.typedFilterCommit}
                                onChange={(filter) => props.onFilterChange?.(column.field, filter)}
                                internalType={column.internalType}
                                queryField={referenceQueryField(column)}
                                choiceOptions={choiceOptions()[column.field] ?? null}
                                resetKey={resetKey()}
                              />
                            </Show>
                          </div>
                        </div>
                      </th>
                    )}
                  </For>
                </tr>
              </Show>
            </thead>
          </Show>
          <Show
            when={!isEmpty() && groups()}
            fallback={
              <tbody>
                <Show
                  when={!isEmpty()}
                  fallback={
                    <tr>
                      <td class="ds-list__empty-cell" colspan={span()}>
                        {props.emptyMessage ?? 'No records.'}
                      </td>
                    </tr>
                  }
                >
                  <For each={props.records} keyed={rowKey}>
                    {(record) => <Row record={record()} />}
                  </For>
                </Show>
              </tbody>
            }
          >
            {(all) => (
              // One body per group, under a row that opens and closes it.
              <For each={all()} keyed={(group) => group.key}>
                {(group) => {
                  const collapsed = () => !expanded().has(group().key);
                  return (
                    <tbody class="ds-list__group">
                      <tr class="ds-list__group-row">
                        <td class="ds-list__group-cell" colspan={span()}>
                          <button
                            type="button"
                            class="ds-list__group-toggle"
                            aria-expanded={collapsed() ? 'false' : 'true'}
                            onClick={() => toggleGroup(group().key)}
                          >
                            <span class="ds-list__group-chevron" aria-hidden="true">
                              <Icon path={collapsed() ? paths.chevronRight : paths.chevronDown} />
                            </span>
                            <span class="ds-list__group-label">{group().label}</span>
                            <span class="ds-list__group-count">{group().count ?? group().records.length}</span>
                          </button>
                        </td>
                      </tr>
                      <Show when={!collapsed()}>
                        <For each={group().records} keyed={rowKey}>
                          {(record) => <Row record={record()} />}
                        </For>
                      </Show>
                    </tbody>
                  );
                }}
              </For>
            )}
          </Show>
        </table>
      </div>

      <Show when={props.pagination}>{(pagination) => <Pager state={pagination()} />}</Show>
    </div>
  );
}
