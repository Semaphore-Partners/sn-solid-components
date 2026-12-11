import { describe, it, expect, vi } from 'vitest';
import { render } from '@solidjs/testing-library';
import { createSignal, flush, Show } from 'solid-js';
import { createNowComponent } from '../src/utils/createNowComponent';

interface TestProps {
  label?: string;
  config?: { a: number };
  disabled?: boolean;
  onClicked?: (payload: any, e: CustomEvent) => void;
}

const TestButton = createNowComponent<TestProps>({
  tagName: 'now-test-button',
  eventMap: { onClicked: 'NOW_TEST_BUTTON#CLICKED' },
});

const q = (c: HTMLElement) => c.querySelector('now-test-button') as HTMLElement & Record<string, any>;

describe('createNowComponent', () => {
  it('renders the custom element tag', () => {
    const { container } = render(() => <TestButton />);
    expect(q(container)).toBeTruthy();
  });

  it('sets props as JS properties, not attributes', () => {
    const { container } = render(() => <TestButton label="hi" config={{ a: 1 }} disabled={false} />);
    const el = q(container);
    expect(el.label).toBe('hi');
    expect(el.config).toEqual({ a: 1 });
    expect(el.disabled).toBe(false);
    expect(el.getAttribute('config')).toBeNull();
  });

  it('updates properties reactively when a signal changes', () => {
    const [label, setLabel] = createSignal('a');
    const { container } = render(() => <TestButton label={label()} />);
    expect(q(container).label).toBe('a');
    setLabel('b');
    flush(); // writes apply on the next microtask batch
    expect(q(container).label).toBe('b');
  });

  it('invokes eventMap handlers payload-first for #-containing ServiceNow events', () => {
    const spy = vi.fn();
    const { container } = render(() => <TestButton onClicked={spy} />);
    q(container).dispatchEvent(
      new CustomEvent('NOW_TEST_BUTTON#CLICKED', { detail: { payload: { x: 1 } } })
    );
    expect(spy).toHaveBeenCalledOnce();
    expect(spy.mock.calls[0][0]).toEqual({ x: 1 });                    // payload first
    expect(spy.mock.calls[0][1]).toBeInstanceOf(CustomEvent);          // raw event second
  });

  it('swaps listeners when the handler prop changes', () => {
    const first = vi.fn();
    const second = vi.fn();
    // Solid 2: createSignal(fn) is the derived-signal form, so a function
    // *value* must be seeded via an updater-style wrapper.
    const [handler, setHandler] = createSignal<(payload: any, e: CustomEvent) => void>(() => first);
    const { container } = render(() => <TestButton onClicked={handler()} />);
    setHandler(() => second);
    flush(); // writes apply on the next microtask batch
    q(container).dispatchEvent(new CustomEvent('NOW_TEST_BUTTON#CLICKED'));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

  it('renders reactive children inside the element', () => {
    const [show, setShow] = createSignal(false);
    const { container } = render(() => (
      <TestButton>
        <Show when={show()}>
          <span>inner</span>
        </Show>
      </TestButton>
    ));
    expect(q(container).querySelector('span')).toBeNull();
    setShow(true);
    flush(); // writes apply on the next microtask batch
    expect(q(container).querySelector('span')!.textContent).toBe('inner');
  });

  it('forwards class, style, and ref', () => {
    let ref: HTMLElement | undefined;
    const { container } = render(() => (
      <TestButton class="c1" style={{ color: 'red' }} ref={(el) => (ref = el)} />
    ));
    const el = q(container);
    expect(el.className).toBe('c1');
    expect(el.style.color).toBe('red');
    expect(ref).toBe(el);
  });
});
