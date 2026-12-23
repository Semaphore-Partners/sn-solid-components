import { createMemo, createSignal, Errored, isPending, Loading, omit, refresh, Show, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { getQueryGroupBy, isListFilterActive, recordMatchesFilters, saveListColumns } from '@servicenow/ui-sdk';
import type { AvailableColumn, ListFilter, ListFilters, LoadGlideListResult } from '@servicenow/ui-sdk';
import { createGlideList } from '../createGlideList';
import { NotificationMessage } from './NotificationMessage';
import { useInstanceOptions } from './NowInstanceProvider';
import { EditColumnsDialog } from './list/ColumnsDialog';
import {
  activeFilterCount,
  DEFAULT_PAGE_SIZES,
  inferColumns,
  listStatusText,
  mergeColumns,
  sameColumns,
  sameList,
} from './list/columns';
import { ListCaption, ListSkeleton, ListView } from './list/ListView';
import type {
  NowListColumn,
  NowListDataProps,
  NowListProps,
  NowListSort,
  NowListTableProps,
  PaginationState,
} from './list/types';

export type {
  ListErrorEvent,
  NowListCellContext,
  NowListColumn,
  NowListColumnsChangeEvent,
  NowListCommonProps,
  NowListDataProps,
  NowListProps,
  NowListSort,
  NowListTableProps,
  NowListTypeRenderers,
} from './list/types';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** A group the user chose from a column's menu: `field` undefined is "no group". */
type PickedGroup = { field: string | undefined };

const withFilter = (filters: ListFilters, field: string, filter: ListFilter | null): ListFilters => {
  const next = { ...filters };
  if (filter === null) delete next[field];
  else next[field] = filter;
  return next;
};

/**
 * A list of records, as the workspace's list looks.
 *
 * Given a `table` it loads its own rows, and sorts (a click on a header),
 * filters, groups and pages on the instance:
 *
 * ```tsx
 * <NowList table="incident" query="active=true" defaultLimit={25} defaultSort={{ field: 'number', dir: 'desc' }} />
 * ```
 *
 * Given `records` it shows them. You own loading, sorting and paging;
 * filtering and grouping happen over the rows given:
 *
 * ```tsx
 * <NowList records={records()} columns={columns} />
 * ```
 *
 * `columns` is optional in both: table mode takes them from the list
 * layout, and data mode from the first row's fields.
 */
export function NowList(props: NowListProps): JSX.Element {
  return (
    <Show when={typeof props.table === 'string'} fallback={<DataList {...(props as NowListDataProps)} />}>
      <TableList {...(props as NowListTableProps)} />
    </Show>
  );
}

/* ─── table mode ─── */

function TableList(props: NowListTableProps): JSX.Element {
  const instance = useInstanceOptions();
  const [columnsOpen, setColumnsOpen] = createSignal(false);
  // `columns` is the default. What the user saves in "Edit columns" is
  // theirs on top of it, and wins from then on.
  // Like the sort, the grouping and the filters below, it belongs to the
  // table shown: a different table starts over.
  const [personalized, setPersonalized] = createSignal<string[] | null>(() => {
    void [props.table, props.view];
    return null;
  });
  // Read once here, not in each memo that also reads the rows: written
  // inline with a `render` in it, the caller's array is a new one each time
  // it is read, and a load would rebuild every header and filter box.
  const declared = createMemo(() => props.columns);

  // `null` is "not sorted by the user": the instance applies the table's own
  // order and says which it was.
  const [sort, setSort] = createSignal<NowListSort | null>(() => {
    void props.table;
    return props.defaultSort ?? null;
  });
  const [picked, setPicked] = createSignal<PickedGroup | null>(() => {
    void props.table;
    return null;
  });
  // A default is where the list starts: read once, as a `defaultValue` is.
  const defaultGroupBy = untrack(() => props.defaultGroupBy);
  // Until the user picks a group, it is the default, or else the query's.
  const groupBy = createMemo(() => {
    const chosen = picked();
    if (chosen) return chosen.field;
    return defaultGroupBy !== undefined ? defaultGroupBy : getQueryGroupBy(props.query);
  });
  const [filters, setFilters] = createSignal<ListFilters>(() => {
    void props.table;
    return {};
  });
  // What the instance is asked for: an operator chosen with no value yet,
  // or an empty draft cleared, is no change to it.
  const activeFilters = createMemo(
    () => Object.fromEntries(Object.entries(filters()).filter(([, filter]) => isListFilterActive(filter))) as ListFilters,
    { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );
  const [pageSize, setPageSize] = createSignal(() => props.defaultLimit ?? 50);
  // Anything that changes which rows there are, or their order, starts
  // again from the first page: the old offset may not exist any more.
  const [offset, setOffset] = createSignal(() => {
    void [props.table, props.query, groupBy(), activeFilters(), sort(), pageSize()];
    return 0;
  });

  // No wider a request than what is shown.
  const fetchFields = createMemo(
    () => props.fields ?? personalized() ?? (declared()?.length ? declared()!.map((column) => column.field) : undefined),
    { equals: sameList },
  );
  const list = createGlideList(() => ({
    table: props.table,
    query: props.query,
    limit: pageSize(),
    offset: offset(),
    fields: fetchFields(),
    view: props.view,
    orderBy: sort()?.field,
    orderDir: sort()?.dir,
    groupBy: groupBy(),
    filters: activeFilters(),
  }));
  // After a failed first load, the list reads as nothing while it asks
  // again, where it would be expected to wait. Everything below allows for
  // that, and the outline shows meanwhile.
  const page = (): LoadGlideListResult | undefined => list();
  const reload = () =>
    refresh(list).then(
      () => undefined,
      () => undefined,
    );

  // Grouped, the instance pages by a window of groups of its own, whatever
  // `limit` says (which caps the rows in each group). It does not say how
  // many, so it is learnt from the first page that has more groups to come,
  // and kept for as long as the grouping is.
  const groupWindow = createMemo<{ field: string | undefined; size: number | null }>((previous) => {
    const field = groupBy();
    if (!field) return { field, size: null };
    if (previous && previous.field === field && previous.size != null) return previous;
    const result = page();
    // The rows lag the grouping: only groups by this field say anything about it.
    const groups = result?.groups?.[0]?.field === field ? result.groups : undefined;
    const learnt = groups && result?.groupCount != null && result.groupCount > groups.length ? groups.length : null;
    return { field, size: learnt };
  });
  const groupsPerPage = () => (groupBy() ? (groupWindow().size ?? page()?.groups?.length ?? 1) : pageSize());

  // A saved selection says which columns show and in what order, and keeps
  // what the caller declared for a field (`render`, `width`).
  const columns = createMemo(
    () => {
      const chosen = personalized();
      const layout = page()?.columns ?? [];
      if (!chosen) return mergeColumns(declared(), layout);
      const byField = new Map((declared() ?? []).map((column) => [column.field, column]));
      return mergeColumns(
        chosen.map((field): NowListColumn => byField.get(field) ?? { field }),
        layout,
      );
    },
    { equals: sameColumns },
  );

  // Grouped, the footer counts and pages through groups, and the size
  // selector sets the rows in each.
  const pagination: PaginationState = {
    get offset() {
      return offset();
    },
    get pageSize() {
      return pageSize();
    },
    get pageStep() {
      return groupsPerPage();
    },
    get count() {
      return groupBy() ? (page()?.groups?.length ?? 0) : (page()?.records.length ?? 0);
    },
    get total() {
      return groupBy() ? page()?.groupCount : page()?.total;
    },
    get pageSizeOptions() {
      return props.pageSizeOptions ?? DEFAULT_PAGE_SIZES;
    },
    get grouped() {
      return !!groupBy();
    },
    goToPage: (pageIndex) => setOffset(Math.max(0, pageIndex) * groupsPerPage()),
    onPageSize: (size) => setPageSize(size),
  };

  // The first click on a header sorts by it ascending; the next reverses it.
  // It reverses what the header shows, which before the user has sorted is
  // the order the instance applied.
  const onSort = (field: string) => {
    const current = sort() ?? page()?.appliedSort ?? null;
    setSort(
      current && current.field === field ? { field, dir: current.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: 'asc' },
    );
  };

  // The caller's handler first, and waited for, so it cannot race the save.
  const saveColumns = async (
    fields: string[],
    metaByField: Map<string, AvailableColumn>,
    realFields: ReadonlySet<string> | null,
  ): Promise<void> => {
    let prevented = false;
    if (props.onColumnsChange) {
      // Each field keeps the column it has now, with its `render` and
      // `width`: a handler that sets these as its `columns` loses nothing.
      const current = new Map((columns() ?? []).map((column) => [column.field, column]));
      await props.onColumnsChange(
        fields.map((field) => current.get(field) ?? { field, label: metaByField.get(field)?.label ?? field }),
        {
          preventDefault: () => {
            prevented = true;
          },
        },
      );
    }
    if (!prevented) {
      // A column that only draws something has no field the instance knows.
      const persisted = realFields ? fields.filter((field) => realFields.has(field)) : fields;
      await saveListColumns({ table: props.table, view: props.view, fields: persisted, instance: instance() });
      setPersonalized(fields);
      void reload();
    }
    setColumnsOpen(false);
  };

  // A handler is told of a failure once. The boundary can show the same
  // failure more than once while the next load is on its way.
  let told: { error: unknown; prevented: boolean } | undefined;
  const tell = (error: unknown): boolean => {
    if (told && told.error === error) return told.prevented;
    const message = messageOf(error);
    let prevented = false;
    if (props.onError) {
      props.onError({
        table: props.table,
        error: message,
        preventDefault: () => {
          prevented = true;
        },
      });
    } else {
      // Not shown and not handled, it would otherwise be lost.
      console.error(`[sn-solid-components] NowList failed to load ${props.table}: ${message}`);
    }
    told = { error, prevented };
    return prevented;
  };

  const status = () => {
    const result = page();
    return result ? listStatusText(result.records, result.total) : 'Loading…';
  };
  // The first load only. After it the rows shown stay until the next are
  // in, while the controls move at once: the list is deferred.
  const Outline = (): JSX.Element => (
    <div class={['ds-list', props.class]} aria-busy="true">
      <ListCaption>{props.caption}</ListCaption>
      <ListSkeleton columns={props.columns?.length || 4} rows={Math.min(pageSize(), 10)} />
    </div>
  );

  const view = omit(
    props,
    'table',
    'query',
    'defaultLimit',
    'fields',
    'view',
    'defaultSort',
    'hidePagination',
    'pageSizeOptions',
    'columns',
    'defaultGroupBy',
    'onColumnsChange',
    'errorMessage',
    'onError',
  );

  return (
    <>
      {/* A screen reader reads a change only in a live region that was
          already in the page, so this one sits outside what loads. It is
          empty for a failure, whose banner announces itself. */}
      <div class="ds-list__sr-status" aria-live="polite" aria-atomic="true">
        {/* The fallback names the error it ignores: Solid logs one that a fallback takes no notice of. */}
        <Errored fallback={(_failure) => ''}>
          <Loading fallback="Loading…">{status()}</Loading>
        </Errored>
      </div>
      <Errored
        fallback={(error) => (
          <ListFailure
            error={error()}
            tell={tell}
            class={props.class}
            caption={props.caption}
            errorMessage={props.errorMessage}
          />
        )}
      >
        <Loading fallback={<Outline />}>
          <Show when={page()} fallback={<Outline />}>
            {(result) => (
              <>
                <ListView
                  {...view}
                  records={result().records}
                  columns={columns()}
                  sort={sort() ?? result().appliedSort ?? null}
                  onSort={onSort}
                  pagination={props.hidePagination ? undefined : pagination}
                  loading={isPending(() => list())}
                  groups={result().groups}
                  groupBy={groupBy()}
                  onGroupByChange={(field) => setPicked({ field })}
                  filters={filters()}
                  onFilterChange={(field, filter) => setFilters((current) => withFilter(current, field, filter))}
                  typedFilterCommit="enter"
                  table={props.table}
                  onRefresh={reload}
                  onEditColumns={() => setColumnsOpen(true)}
                />
                <EditColumnsDialog
                  open={columnsOpen()}
                  onOpenChange={setColumnsOpen}
                  table={props.table}
                  currentColumns={columns() ?? []}
                  onSave={saveColumns}
                />
              </>
            )}
          </Show>
        </Loading>
      </Errored>
    </>
  );
}

/** What shows in the list's place when a load fails. The failure itself is for `onError`, not for the reader. */
function ListFailure(props: {
  error: unknown;
  /** Reports the failure, and answers whether its handler took it over. */
  tell: (error: unknown) => boolean;
  class: NowListTableProps['class'];
  caption: JSX.Element;
  errorMessage: JSX.Element;
}): JSX.Element {
  // Told before the banner is drawn, so a handler that takes the failure
  // over sees no flash of ours. It is an event, and reads nothing reactive.
  const suppressed = createMemo(() => {
    const error = props.error;
    return untrack(() => props.tell(error));
  });
  return (
    <div class={['ds-list', props.class]}>
      <ListCaption>{props.caption}</ListCaption>
      <Show when={!suppressed()}>
        <div class="ds-list__error">
          <NotificationMessage level="negative">{props.errorMessage ?? "Couldn't load this list."}</NotificationMessage>
        </div>
      </Show>
    </div>
  );
}

/* ─── data mode ─── */

function DataList(props: NowListDataProps): JSX.Element {
  const [picked, setPicked] = createSignal<PickedGroup | null>(null);
  const defaultGroupBy = untrack(() => props.defaultGroupBy);
  const groupBy = () => {
    const chosen = picked();
    return chosen ? chosen.field : defaultGroupBy;
  };
  const [filters, setFilters] = createSignal<ListFilters>({});
  // Filtered before the view groups them.
  const records = createMemo(() =>
    activeFilterCount(filters()) === 0
      ? props.records
      : props.records.filter((record) => recordMatchesFilters(record, filters())),
  );
  // Columns with none given come from the rows as given, not as filtered: a
  // filter that leaves no rows must not take its own column away with them.
  const columns = createMemo(() => (props.columns?.length ? props.columns : inferColumns(props.records)), {
    equals: sameColumns,
  });
  const view = omit(props, 'records', 'defaultGroupBy', 'columns');
  return (
    <>
      <div class="ds-list__sr-status" aria-live="polite" aria-atomic="true">
        {listStatusText(records(), undefined)}
      </div>
      <ListView
        {...view}
        records={records()}
        columns={columns()}
        groupBy={groupBy()}
        onGroupByChange={(field) => setPicked({ field })}
        filters={filters()}
        onFilterChange={(field, filter) => setFilters((current) => withFilter(current, field, filter))}
      />
    </>
  );
}
