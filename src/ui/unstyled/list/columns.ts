import type { JSX } from '@solidjs/web';
import { isListFilterActive } from '@servicenow/ui-sdk';
import type { ListColumn, ListFilters, ListRecord } from '@servicenow/ui-sdk';
import type { NowListCellContext, NowListColumn, NowListTypeRenderers } from './types';

export const EMPTY_GROUP_LABEL = '(empty)';
export const DEFAULT_PAGE_SIZES = [10, 20, 50, 100];

/** A run of records that share the grouped field's value. */
export type RecordGroup = {
  /** The stored value. */
  key: string;
  /** The display value, or "(empty)". */
  label: string;
  /** The instance's total for the group; the loaded rows are counted when it gave none. */
  count?: number;
  records: ListRecord[];
};

/** How many filters are applied. */
export function activeFilterCount(filters: ListFilters | undefined): number {
  if (!filters) return 0;
  let count = 0;
  for (const key in filters) if (isListFilterActive(filters[key])) count++;
  return count;
}

/**
 * What the live region says: a count. Not the empty message, which is on
 * screen already and would be read twice.
 */
export function listStatusText(records: ListRecord[], total: number | undefined): string {
  if (records.length === 0) return '0 records';
  return total != null ? `${records.length} of ${total} records` : `${records.length} records`;
}

/**
 * The records in groups by a field's value, in the order each value is
 * first seen, so groups follow the list's order. Records that share a value
 * are one group even when they are apart.
 */
export function groupRecords(records: ListRecord[], field: string): RecordGroup[] {
  const groups: RecordGroup[] = [];
  const byKey = new Map<string, RecordGroup>();
  for (const record of records) {
    const cell = record.fields[field];
    const key = cell?.value ?? '';
    let group = byKey.get(key);
    if (!group) {
      group = { key, label: (cell && (cell.displayValue || cell.value)) || EMPTY_GROUP_LABEL, records: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.records.push(record);
  }
  return groups;
}

/** A column's label as text, for accessible names: its `label` when that is text, else its field. */
export function columnLabelText(column: NowListColumn): string {
  return typeof column.label === 'string' && column.label ? column.label : column.field;
}

/** Columns from the first row's fields, without `sys_id`, for a list given none. */
export function inferColumns(records: ListRecord[]): NowListColumn[] {
  const first = records[0];
  if (!first) return [];
  return Object.keys(first.fields)
    .filter((field) => field !== 'sys_id')
    .map((field) => ({ field }));
}

/** A reference column's display field as a dot-walk (`assignment_group.name`); nothing for any other column. */
export function referenceQueryField(column: NowListColumn): string | undefined {
  if (column.internalType !== 'reference' || !column.referenceDisplayField) return undefined;
  return `${column.field}.${column.referenceDisplayField}`;
}

/** A column `width` as CSS: a number is pixels. */
export function cssWidth(width: number | string | undefined): string | undefined {
  if (width == null) return undefined;
  return typeof width === 'number' ? `${width}px` : width;
}

/** What a cell shows. A column's own `render` wins over its type's. */
export function cellContent(
  record: ListRecord,
  column: NowListColumn,
  list: NowListCellContext,
  typeRenderers: NowListTypeRenderers | undefined,
): JSX.Element {
  if (column.render) return column.render(record, list);
  const byType = column.internalType ? typeRenderers?.[column.internalType] : undefined;
  if (byType) return byType(record, column, list);
  const cell = record.fields[column.field];
  if (!cell) return '';
  return column.raw ? cell.value : cell.displayValue || cell.value;
}

/** Whether a cell is drawn by the caller, and so is not ours to colour as a link. */
export function customRendered(column: NowListColumn, typeRenderers: NowListTypeRenderers | undefined): boolean {
  return !!column.render || !!(column.internalType && typeRenderers?.[column.internalType]);
}

/**
 * The columns table mode shows. `declared` (the caller's, or the user's
 * saved selection) keeps its order and anything it sets, and takes its
 * label, type and what it allows from the layout. With none declared, the
 * layout's columns are the columns.
 */
export function mergeColumns(declared: NowListColumn[] | undefined, layout: ListColumn[]): NowListColumn[] | undefined {
  if (declared?.length) {
    const byField = new Map(layout.map((column) => [column.name, column]));
    return declared.map((column) => {
      const known = byField.get(column.field);
      if (!known) return column;
      return {
        ...column,
        label: column.label ?? known.label,
        sortable: column.sortable ?? known.sortable,
        groupable: column.groupable ?? known.groupable,
        internalType: known.internalType,
        isChoice: known.isChoice,
        referenceDisplayField: known.referenceDisplayField ?? column.referenceDisplayField,
      };
    });
  }
  if (!layout.length) return undefined;
  return layout.map((column) => ({
    field: column.name,
    label: column.label,
    sortable: column.sortable,
    groupable: column.groupable,
    internalType: column.internalType,
    isChoice: column.isChoice,
    referenceDisplayField: column.referenceDisplayField,
  }));
}

/** Whether two lists hold the same strings in the same order. */
export function sameList(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((value, i) => value === b[i]);
}

/**
 * Whether two sets of columns say the same thing. Every load builds its
 * columns again, and a memo that compares with this keeps the ones it had,
 * so headers and their filter inputs are not rebuilt under the user.
 */
export function sameColumns(a: NowListColumn[] | undefined, b: NowListColumn[] | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((column, i) => {
    const other = b[i];
    if (column === other) return true;
    const keys = new Set([...Object.keys(column), ...Object.keys(other)]) as Set<keyof NowListColumn>;
    for (const key of keys) if (column[key] !== other[key]) return false;
    return true;
  });
}

/**
 * The pager's items: every page up to 7, else the first, the last, the
 * current one and its neighbours, with `gap` between. Pages count from 0.
 * A plain loop, not `Array.from({ length }, …)`: classic UI pages load
 * Prototype.js, whose `Array.from` ignores the map function.
 */
export function pageItems(current: number, totalPages: number): (number | 'gap')[] {
  const items: (number | 'gap')[] = [];
  if (totalPages <= 7) {
    for (let i = 0; i < totalPages; i++) items.push(i);
    return items;
  }
  const last = totalPages - 1;
  const lo = Math.max(1, current - 1);
  const hi = Math.min(last - 1, current + 1);
  items.push(0);
  if (lo > 1) items.push('gap');
  for (let i = lo; i <= hi; i++) items.push(i);
  if (hi < last - 1) items.push('gap');
  items.push(last);
  return items;
}

/**
 * Moves each field in `moving` up or down past its nearest neighbour among
 * `visibleFields` (those the search has not hidden), in one pass, so a run
 * of moving fields travels together. The field is put next to that
 * neighbour in `fullOrder`, so hidden fields between the two move out of
 * the way and don't stay wedged between them.
 */
export function reorderVisible(
  fullOrder: string[],
  visibleFields: string[],
  moving: ReadonlySet<string>,
  direction: 'up' | 'down',
): string[] {
  const next = [...fullOrder];
  const visible = [...visibleFields];
  const moveNextTo = (field: string, anchor: string, after: boolean) => {
    next.splice(next.indexOf(field), 1);
    const at = next.indexOf(anchor);
    next.splice(after ? at + 1 : at, 0, field);
  };
  if (direction === 'up') {
    for (let i = 1; i < visible.length; i++) {
      if (moving.has(visible[i]) && !moving.has(visible[i - 1])) {
        moveNextTo(visible[i], visible[i - 1], false);
        [visible[i - 1], visible[i]] = [visible[i], visible[i - 1]];
      }
    }
  } else {
    for (let i = visible.length - 2; i >= 0; i--) {
      if (moving.has(visible[i]) && !moving.has(visible[i + 1])) {
        moveNextTo(visible[i], visible[i + 1], true);
        [visible[i], visible[i + 1]] = [visible[i + 1], visible[i]];
      }
    }
  }
  return next;
}
