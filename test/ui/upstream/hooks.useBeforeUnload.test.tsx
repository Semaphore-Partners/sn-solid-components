/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useBeforeUnload.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: there is no `useBeforeUnload` to call. The guard is an
 * effect inside `NowForm`, on while the form has unsaved edits, so each test
 * renders a one-field `NowForm` and `active` is whether that field holds
 * something other than what it opened with. `rerender({ active })` is typing
 * a new value, or the first one back.
 * Left out: nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { flush } from 'solid-js';
import { render } from './harness';
import { NowForm } from '../../../src/ui/unstyled/NowForm';

const schema = {
  type: 'object' as const,
  properties: { title: { type: 'string' as const, title: 'Title' } },
};

/** `renderHook(({ active }) => useBeforeUnload(active), { initialProps: { active } })`. */
function beforeUnload(active: boolean) {
  const view = render(() => <NowForm schema={schema} defaultData={{ title: 'First' }} />);
  flush();
  const rerender = (next: { active: boolean }) => {
    const input = view.container.querySelector('[data-field="title"] input') as HTMLInputElement;
    input.value = next.active ? 'Second' : 'First';
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    flush();
  };
  if (active) rerender({ active });
  return { rerender, unmount: view.unmount };
}

let addSpy: MockInstance;
let removeSpy: MockInstance;

beforeEach(() => {
  addSpy = vi.spyOn(window, 'addEventListener');
  removeSpy = vi.spyOn(window, 'removeEventListener');
});

afterEach(() => {
  addSpy.mockRestore();
  removeSpy.mockRestore();
});

describe('useBeforeUnload', () => {
  it('registers a beforeunload listener when active', () => {
    beforeUnload(true);
    expect(addSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));
  });

  it('does not register a listener when inactive', () => {
    beforeUnload(false);
    expect(addSpy).not.toHaveBeenCalledWith('beforeunload', expect.any(Function));
  });

  it('removes the listener on unmount', () => {
    const { unmount } = beforeUnload(true);
    unmount();
    expect(removeSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));
  });

  it('removes and re-adds the listener when active flips false then true', () => {
    const { rerender } = beforeUnload(true);
    rerender({ active: false });
    expect(removeSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));
    addSpy.mockClear();
    rerender({ active: true });
    expect(addSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));
  });

  it('calls preventDefault when the event fires, cancelling it', () => {
    beforeUnload(true);
    const event = new Event('beforeunload', {
      cancelable: true,
    }) as BeforeUnloadEvent;
    const preventDefault = vi.spyOn(event, 'preventDefault');
    window.dispatchEvent(event);
    expect(preventDefault).toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });
});
