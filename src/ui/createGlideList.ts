import { createDeferred } from 'solid-js';
import { loadGlideList } from '@servicenow/ui-sdk';
import type { LoadGlideListOptions, LoadGlideListResult } from '@servicenow/ui-sdk';
import { useInstanceOptions } from './unstyled/NowInstanceProvider';

/** An async read of one page of a table's list, which `refresh` and `isPending` accept. */
export type GlideList = ReturnType<typeof createDeferred<LoadGlideListResult>>;

/**
 * One page of a table's list, loaded through `loadGlideList` from
 * `@servicenow/ui-sdk`: its rows, the layout's columns, the total, the order
 * the instance applied and, when grouped, the groups.
 *
 * Like `createGlideForm` it returns the read itself, but as a deferred memo
 * (`createDeferred`), because a list is a result that may lag what asked for
 * it:
 *
 * - reading `list()` waits under `<Loading>` for the first page only, and a
 *   failed load reaches `<Errored>`
 * - after that a new page, order or filter holds nothing back: the page
 *   number, the sort arrow and the rest of the screen move at once, the rows
 *   already shown stay until the new ones are in, and
 *   `isPending(() => list())` is true meanwhile
 * - `refresh(list)` asks the instance again
 *
 * `request` is read inside the memo, so paging, sorting and filtering are
 * signals the request reads: set one and the list follows.
 *
 * ```tsx
 * const [offset, setOffset] = createSignal(0);
 * const list = createGlideList(() => ({ table: 'incident', query: 'active=true', limit: 20, offset: offset() }));
 * <Loading fallback="Loading…"><For each={list().records}>{(record) => …}</For></Loading>
 * ```
 *
 * A `query` business rule on the table filters rows on the instance with
 * nothing in the answer to say so: the rows and the total are what this user
 * may see, not what the table holds.
 */
export function createGlideList(request: () => LoadGlideListOptions): GlideList {
  const provided = useInstanceOptions();
  return createDeferred<LoadGlideListResult>(() => {
    const options = request();
    const instance = options.instance ?? provided();
    return loadGlideList(instance ? { ...options, instance } : options);
  });
}
