import type { JSX } from '@solidjs/web';
import type { ListFilter, ListFilters, ListGroup, ListRecord } from '@servicenow/ui-sdk';

/** Passed to a column's `render` and to `typeRenderers`. */
export type NowListCellContext = {
  /**
   * Ask the instance for the list again, keeping its page, order and
   * filters: after a row's own button deletes its record, say. Table mode
   * only; it does nothing in data mode, where you change `records` yourself.
   * It resolves when the answer is in and never rejects.
   */
  reload: () => Promise<void>;
};

export type NowListColumn = {
  /** The field's name: the key into `record.fields`, and what identifies the column. */
  field: string;
  /**
   * The header. Defaults to the layout's label in table mode and to the
   * field's name otherwise. It shows in more than one place (the header, the
   * column's menu), so give anything but text as a function:
   * `label: () => <b>Number</b>`.
   */
  label?: JSX.Element;
  /** Show the stored value, not the display value. */
  raw?: boolean;
  /** Draws the cell yourself, from the whole row. */
  render?: (record: ListRecord, list: NowListCellContext) => JSX.Element;
  /** A fixed width: a number of pixels, or any CSS width such as `'20%'`. */
  width?: number | string;
  /** How the cell's text is aligned. Default `start`. */
  align?: 'start' | 'center' | 'end';
  /**
   * Whether a click on the header sorts by this column (table mode). Left
   * out, the layout decides. Data mode never sorts.
   */
  sortable?: boolean;
  /**
   * Whether the header's menu offers to group by this column. Left out, the
   * layout decides in table mode, and it is offered in data mode.
   */
  groupable?: boolean;
  /** `false` leaves this column's cell in the filter row empty. Default `true`. */
  filterable?: boolean;
  /**
   * The field's storage type, such as `string`, `integer` or `reference`.
   * Table mode takes it from the layout. In data mode set it yourself if
   * `typeRenderers` or the type's filter operators should apply.
   */
  internalType?: string;
  /**
   * Whether the field has a choice list (table mode, from the layout). It is
   * not implied by `internalType`: incident's `priority` is an integer with
   * choices. A choice column filters by a checklist of its values.
   */
  isChoice?: boolean;
  /** For a reference, the display field of its table (such as `name`), which typed filter text is matched against. */
  referenceDisplayField?: string;
};

/** A field and the direction it is ordered in. */
export type NowListSort = {
  field: string;
  dir: 'asc' | 'desc';
};

/** Passed to `onColumnsChange` with the new columns. */
export type NowListColumnsChangeEvent = {
  /** Stop the list from saving the selection and showing it; you do both. */
  preventDefault: () => void;
};

/** Passed to `onError`. */
export type ListErrorEvent = {
  /** The table whose load failed. */
  table: string;
  /** The failure as the data layer gave it: for a log, not for the reader. */
  error: string;
  /** Leave out the list's own error banner for this failure. */
  preventDefault: () => void;
};

export type NowListTypeRenderers = Record<
  string,
  (record: ListRecord, column: NowListColumn, list: NowListCellContext) => JSX.Element
>;

/** Props of both modes. */
export type NowListCommonProps = {
  /**
   * The columns, in order. Left out, table mode takes them from the list
   * layout and data mode from the first row's fields.
   *
   * In table mode these are the default: a selection the user saves in
   * "Edit columns" replaces them (see `onColumnsChange`).
   */
  columns?: NowListColumn[];
  class?: JSX.HTMLAttributes<HTMLDivElement>['class'];
  /** The list's title, shown above the table and naming it for assistive technology. */
  caption?: JSX.Element;
  /**
   * Called when a row is clicked, or has focus and Enter or Space is
   * pressed. It makes every row a tab stop. A click or key on a control
   * inside the row, or in a menu or dialog a cell opened, does not count.
   */
  onRowClick?: (record: ListRecord) => void;
  /** Shown when there are no rows. Default "No records." */
  emptyMessage?: JSX.Element;
  /**
   * Group the rows by a field, each value a section that opens and closes,
   * with a count. Groups start closed.
   *
   * Table mode groups on the instance, so a group's count is its true
   * total, the footer pages through groups, and the size selector sets the
   * rows shown in each. Data mode groups the rows it was given.
   *
   * It applies until the user picks a group from a column's menu. In table
   * mode, when it is left out, a `GROUPBY` in `query` sets the group.
   */
  defaultGroupBy?: string;
  /**
   * Leave out the filter row: by default each column has an operator and a
   * value below its header, which the toolbar's "Hide filters" hides.
   * Filtering happens on the instance in table mode and over the given rows
   * in data mode. `column.filterable: false` leaves out one column's.
   */
  hideFilter?: boolean;
  /**
   * Keep the filter row in the page while it is hidden, so CSS can animate
   * it closed. Hidden, the row has `data-state="closed"`, `inert` and
   * `aria-hidden`: your CSS must collapse it. On by default from `/ui`,
   * whose styles do; off by default from `/ui/unstyled`.
   */
  keepFilterRowMounted?: boolean;
  /**
   * A cell renderer for every column of a storage type, such as `boolean`
   * or `glide_date_time`. A column's own `render` wins over it.
   */
  typeRenderers?: NowListTypeRenderers;
};

/** Table mode: the list loads `table`'s rows itself, and sorts, filters, groups and pages on the instance. */
export type NowListTableProps = NowListCommonProps & {
  /** The table's name. */
  table: string;
  /**
   * An encoded query, such as `active=true`. An `ORDERBY` in it sets the
   * first order, which a click on a header replaces.
   */
  query?: string;
  /** Rows per page to begin with. Default 50. */
  defaultLimit?: number;
  /**
   * The fields to load. Defaults to the columns', or the user's saved
   * selection. Set, it also limits that selection: a column the user adds
   * from outside it shows empty.
   */
  fields?: string[];
  /** The list view whose layout applies. Left out, the default view. */
  view?: string;
  /** The order to begin with. Left out, the table's own default order applies. */
  defaultSort?: NowListSort;
  /** Shown in place of "Couldn't load this list." The failure itself is never shown; it reaches `onError`. */
  errorMessage?: JSX.Element;
  /**
   * Called once for each failed load, with the failure. `preventDefault()`
   * leaves out the list's banner. With no handler the failure is logged to
   * the console.
   */
  onError?: (event: ListErrorEvent) => void;
  /** Leave out the footer and show only the first page. */
  hidePagination?: boolean;
  /** The sizes the "rows per page" selector offers, besides the current one. Default 10, 20, 50, 100. */
  pageSizeOptions?: number[];
  /**
   * Called with the new columns when the user saves "Edit columns".
   *
   * The list waits for it, then saves the selection on the instance (a
   * PATCH to `/api/now/ui/personalize_columns/{table}`), loads again and
   * shows it in place of `columns`, keeping each declared column's
   * `render`, `width` and the rest. `event.preventDefault()` stops that:
   * `columns` stays in charge, so put the new selection there. If it
   * throws, the dialog stays open and shows the error.
   */
  onColumnsChange?: (columns: NowListColumn[], event: NowListColumnsChangeEvent) => void | Promise<void>;
  records?: never;
};

/** Data mode: you supply the rows, and own loading, sorting and paging. Filtering and grouping happen over them. */
export type NowListDataProps = NowListCommonProps & {
  /** The rows. */
  records: ListRecord[];
  table?: never;
  query?: never;
  defaultLimit?: never;
  fields?: never;
  view?: never;
  defaultSort?: never;
  errorMessage?: never;
  onError?: never;
  hidePagination?: never;
  pageSizeOptions?: never;
  onColumnsChange?: never;
};

export type NowListProps = NowListTableProps | NowListDataProps;

/** When a filter's typed text applies: on each change, or on Enter. */
export type TypedFilterCommit = 'change' | 'enter';

/** What the footer shows and does. Read its members where they are used: they are live. */
export type PaginationState = {
  readonly offset: number;
  /** The size selector's value: rows per page, or rows per group when grouped. */
  readonly pageSize: number;
  /** How many of `total` one page advances by. Grouped, it is the instance's groups per page. */
  readonly pageStep: number;
  readonly count: number;
  readonly total: number | undefined;
  readonly pageSizeOptions: number[];
  /** Grouped: `count` and `total` count groups, and the pager pages through groups. */
  readonly grouped: boolean;
  /** Go to a page, counted from 0. */
  goToPage: (pageIndex: number) => void;
  /** Change the size, which returns to the first page. */
  onPageSize: (size: number) => void;
};

/** What the modes hand the view. */
export type ListViewProps = NowListCommonProps & {
  records: ListRecord[];
  sort?: NowListSort | null;
  onSort?: (field: string) => void;
  pagination?: PaginationState;
  loading?: boolean;
  /** Groups counted by the instance. They win over grouping the rows here. */
  groups?: ListGroup[];
  /** The field the rows are grouped by. */
  groupBy?: string;
  onGroupByChange?: (field: string | undefined) => void;
  filters?: ListFilters;
  /** Set a column's filter, or clear it with `null`. */
  onFilterChange?: (field: string, filter: ListFilter | null) => void;
  typedFilterCommit?: TypedFilterCommit;
  /** Table mode's table, which the filter row looks choices up for. */
  table?: string;
  /** Adds the toolbar's "Refresh". */
  onRefresh?: () => Promise<void>;
  /** Adds the toolbar's "Edit columns". */
  onEditColumns?: () => void;
};
