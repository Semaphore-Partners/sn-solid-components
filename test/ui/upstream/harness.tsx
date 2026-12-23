/*
 * What every test ported from @servicenow/ui-react shares: the testing
 * library's render and queries (Solid's build of them), user-event, the
 * jest-dom matchers, the stand-ins jsdom needs, and this repo's rule that
 * nothing in a test may trip a Solid development warning.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import { cleanup } from '@solidjs/testing-library';

export { render, screen, fireEvent, waitFor, within, cleanup } from '@solidjs/testing-library';
export { default as userEvent } from '@testing-library/user-event';

// jsdom has no layout and no Pointer Events, as upstream's own setup notes.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};

let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
let expected = false;

/**
 * Call inside a test that means to make the library warn or log an error,
 * then read what it said from the returned spies.
 */
export function expectConsole(): { warn: typeof warn; error: typeof error } {
  expected = true;
  return { warn, error };
}

beforeEach(() => {
  expected = false;
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  const said = [...warn.mock.calls, ...error.mock.calls].map((call) => call.map(String).join(' '));
  warn.mockRestore();
  error.mockRestore();
  if (!expected) expect(said).toEqual([]);
});

// Solid leaves empty text nodes as markers beside dynamic children, where
// React leaves none. A test that walks siblings means the next thing a reader
// would see, so these skip the markers and comments.
const blank = (node: Node) => node.nodeType === Node.COMMENT_NODE || (node.nodeType === Node.TEXT_NODE && node.textContent === '');
/** The next sibling that is not one of Solid's markers. */
export function nextContent(node: Node | null | undefined): Node | null {
  let next = node?.nextSibling ?? null;
  while (next && blank(next)) next = next.nextSibling;
  return next;
}
/** The previous sibling that is not one of Solid's markers. */
export function previousContent(node: Node | null | undefined): Node | null {
  let previous = node?.previousSibling ?? null;
  while (previous && blank(previous)) previous = previous.previousSibling;
  return previous;
}
