import { createMemo, For, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Icon } from '../icons';
import * as paths from '../iconPaths';
import { Select, SelectContent, SelectTrigger, SelectValue } from '../Select';
import type { SelectOption } from '../Select';
import { pageItems, sameList } from './columns';
import type { PaginationState } from './types';

/** The list's footer: what is shown of how many, the pages, and the size selector. */
export function Pager(props: { state: PaginationState }): JSX.Element {
  const state = () => props.state;
  const step = () => state().pageStep || state().pageSize;
  /** Counted from 0. */
  const current = () => Math.floor(state().offset / step());
  const totalPages = () => {
    const total = state().total;
    return total != null ? Math.max(1, Math.ceil(total / step())) : undefined;
  };
  const from = () => (state().count === 0 ? 0 : state().offset + 1);
  // A page past the end (the total shrank under it) shows nothing: 0-0, not 0-100.
  const to = () => (state().count === 0 ? 0 : state().offset + state().count);
  const canPrev = () => current() > 0;
  // With no total, a full page suggests there is another.
  const canNext = () => {
    const pages = totalPages();
    return pages != null ? current() < pages - 1 : state().count > 0 && state().count >= step();
  };
  // The current size is always offered, even when it is not one of the options.
  const sizes = createMemo<SelectOption[]>(
    () =>
      [state().pageSize]
        .concat(state().pageSizeOptions)
        .filter((size, i, all) => all.indexOf(size) === i)
        .sort((a, b) => a - b)
        .map((size) => ({ value: String(size), label: String(size) })),
    {
      equals: (a, b) =>
        sameList(
          a.map((option) => option.value),
          b.map((option) => option.value),
        ),
    },
  );
  // With nothing to page through, the buttons and the selector would do
  // nothing, and on an empty list would be its only controls. They return
  // for the one empty page the user has to leave: one past the end.
  const navigable = () => state().offset > 0 || (state().total ?? state().count) > 0;
  const items = createMemo(() => {
    const pages = totalPages();
    return pages != null ? pageItems(current(), pages) : [];
  });

  return (
    <div class="ds-list__footer">
      <span class="ds-list__count">
        Showing {from()}-{to()}
        {state().total != null ? ` of ${state().total}${state().grouped ? ' groups' : ''}` : ''}
      </span>

      <Show when={navigable()}>
        <nav class="ds-list__pages" aria-label="Pagination">
          <button
            type="button"
            class="ds-list__page"
            aria-label="First page"
            disabled={!canPrev()}
            onClick={() => state().goToPage(0)}
          >
            <Icon path={paths.doubleArrowLeft} />
          </button>
          <button
            type="button"
            class="ds-list__page"
            aria-label="Previous page"
            disabled={!canPrev()}
            onClick={() => state().goToPage(current() - 1)}
          >
            <Icon path={paths.chevronLeft} />
          </button>

          <For each={items()} keyed={false}>
            {(item) => (
              <Show
                when={item() !== 'gap'}
                fallback={
                  <span class="ds-list__gap" aria-hidden="true">
                    …
                  </span>
                }
              >
                <button
                  type="button"
                  class="ds-list__page"
                  aria-current={item() === current() ? 'page' : undefined}
                  onClick={() => state().goToPage(item() as number)}
                >
                  {(item() as number) + 1}
                </button>
              </Show>
            )}
          </For>

          <button
            type="button"
            class="ds-list__page"
            aria-label="Next page"
            disabled={!canNext()}
            onClick={() => state().goToPage(current() + 1)}
          >
            <Icon path={paths.chevronRight} />
          </button>
          <Show when={totalPages() != null}>
            <button
              type="button"
              class="ds-list__page"
              aria-label="Last page"
              disabled={!canNext()}
              onClick={() => state().goToPage((totalPages() ?? 1) - 1)}
            >
              <Icon path={paths.doubleArrowRight} />
            </button>
          </Show>
        </nav>

        <div class="ds-list__pagesize">
          <Select
            options={sizes()}
            value={String(state().pageSize)}
            onChange={(value) => {
              if (value != null && Number(value) !== state().pageSize) state().onPageSize(Number(value));
            }}
          >
            <SelectTrigger
              class="ds-list__pagesize-trigger"
              aria-label={state().grouped ? 'Rows per group' : 'Records per page'}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent class="ds-list__pagesize-content" />
          </Select>
          <span>{state().grouped ? 'rows per group' : 'rows per page'}</span>
        </div>
      </Show>
    </div>
  );
}
