/*
 * What the NowList ports share. Upstream mocks its `useGlideList` hook and
 * hands the list a ready answer; our list has no such hook to replace, and
 * loads through `loadGlideList` from `@servicenow/ui-sdk`, which each test
 * file mocks. So an upstream `mockReturnValue(makeUseGlideListResult(…))`
 * is `serve(…)` here, and what upstream reads from the hook's last call is
 * read from the loader's last request.
 */
import { expect, vi } from 'vitest';
import { flush } from 'solid-js';
import {
  fetchAvailableColumns,
  fetchListFilterChoiceOptionsBatch,
  isListFilterActive,
  loadGlideList,
  saveListColumns,
} from '@servicenow/ui-sdk';
import type { ListFilters, ListRecord, LoadGlideListOptions, LoadGlideListResult } from '@servicenow/ui-sdk';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, userEvent, within } from './harness';

/** Upstream's `makeRecord`. */
export function makeRecord(sysId: string, fields: Record<string, { value: string; displayValue: string }>): ListRecord {
  return { sysId, fields };
}

/**
 * Upstream's `assertElement`: a queried element exists before it is narrowed,
 * so a selector that stops matching fails with a clear assertion.
 */
export function assertElement(el: Element | null | undefined): HTMLElement {
  expect(el).toBeTruthy();
  return el as HTMLElement;
}

/** Upstream's `makeUseGlideListResult`, less the hook's own `loading`, `error` and `reload`. */
export function makeResult(overrides: Partial<LoadGlideListResult> = {}): LoadGlideListResult {
  return { records: [], total: 0, columns: [], tableLabel: 'Incident', ...overrides };
}

/** Every load from now on answers with this page. */
export function serve(overrides: Partial<LoadGlideListResult> = {}): void {
  vi.mocked(loadGlideList).mockResolvedValue(makeResult(overrides));
}

/** Every load from now on stays unanswered until `resolve` or `reject` is called: upstream's `records: null`. */
export function hold(): { resolve: (overrides?: Partial<LoadGlideListResult>) => void; reject: (reason: unknown) => void } {
  let resolve!: (value: LoadGlideListResult) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<LoadGlideListResult>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  // A rejection nobody has read yet is not an unhandled one.
  promise.catch(() => {});
  vi.mocked(loadGlideList).mockReturnValue(promise);
  return { resolve: (overrides) => resolve(makeResult(overrides)), reject };
}

/** Every load from now on fails: upstream's `error: "…"`. */
export function fail(message: string): void {
  vi.mocked(loadGlideList).mockRejectedValue(new Error(message));
}

/** The defaults upstream's `beforeEach` sets. */
export function resetSdk(): void {
  vi.clearAllMocks();
  serve();
  // No real choice options, so filter cells fall back to a text input
  // unless a test resolves a choice list.
  vi.mocked(fetchListFilterChoiceOptionsBatch).mockReset().mockResolvedValue({});
  vi.mocked(fetchAvailableColumns).mockReset().mockResolvedValue([]);
  vi.mocked(saveListColumns).mockReset().mockResolvedValue(undefined);
}

/** Lets pending loads answer and Solid apply what follows. */
export async function settle(rounds = 6): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
}

/** Renders, and waits for the first load to answer: upstream's hook mock answers at once. */
export async function mount(view: () => JSX.Element): Promise<ReturnType<typeof render>> {
  const result = render(view);
  await settle();
  return result;
}

export const requests = () => vi.mocked(loadGlideList).mock.calls.length;
export const lastRequest = () => vi.mocked(loadGlideList).mock.calls.at(-1)![0] as LoadGlideListOptions;
export const lastFilters = () => lastRequest().filters;

/**
 * Upstream's `expect(useGlideList).toHaveBeenLastCalledWith(table, expect.objectContaining(options))`:
 * our loader takes the table as one of its options.
 */
export function expectLastRequest(table: string, options: Partial<LoadGlideListOptions>): void {
  expect(vi.mocked(loadGlideList)).toHaveBeenLastCalledWith(expect.objectContaining({ table, ...options }));
}

/* Events, each applied before it returns. Solid holds writes until a flush, where React's test `act` applied them. */

export function click(element: Element, init?: MouseEventInit): void {
  fireEvent.click(element, init);
  flush();
}

/** Upstream's `fireEvent.change(input, { target: { value } })`: Solid's `onInput` is the native `input` event. */
export function change(input: Element, value: string): void {
  fireEvent.input(input, { target: { value } });
  flush();
}

export function keyDown(element: Element, init: KeyboardEventInit): void {
  fireEvent.keyDown(element, init);
  flush();
}

export function blur(element: Element, init?: FocusEventInit): void {
  fireEvent.blur(element, init);
  flush();
}

/**
 * The filters the loader was last asked for, against the ones upstream's
 * hook was handed. Upstream hands its hook every filter the row holds, among
 * them one with no value yet (an operator just picked, a checklist emptied),
 * which its core then leaves out of the query. Ours leaves those out before
 * it asks, so that such a change is not a request. What reaches the instance
 * is the same, so `expected` is compared less its filters with no value.
 */
export function expectLastFilters(expected: ListFilters): void {
  const applied = Object.fromEntries(Object.entries(expected).filter(([, filter]) => isListFilterActive(filter)));
  expect(lastFilters()).toEqual(applied);
}

/**
 * Upstream's `userEvent.click(within(cell).getByRole("button", { name: /cell actions/i }))`.
 * Our list builds a cell's menu when the pointer or focus first reaches its
 * button, and the menu's trigger takes the button's place. user-event's
 * click keeps hold of the node it began on, so the pointer is moved there
 * first and the button found again, as a person's click would find it.
 */
export async function openCellActions(cell: HTMLElement): Promise<void> {
  const trigger = () => within(cell).getByRole('button', { name: /cell actions/i });
  await userEvent.hover(trigger());
  await userEvent.click(trigger());
}
