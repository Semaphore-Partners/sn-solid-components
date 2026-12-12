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

  it('configures the element before it is connected', () => {
    let labelAtConnect: unknown = 'never connected';
    class Probe extends HTMLElement {
      label?: string;
      connectedCallback() {
        labelAtConnect = this.label;
      }
    }
    customElements.define('now-test-probe', Probe);
    const TestProbe = createNowComponent<{ label?: string }>({ tagName: 'now-test-probe' });
    render(() => <TestProbe label="ready" />);
    expect(labelAtConnect).toBe('ready');
  });

  it('updates class and style reactively, including string styles', () => {
    const [cls, setCls] = createSignal('c1');
    const [css, setCss] = createSignal<string | { color: string }>({ color: 'red' });
    const { container } = render(() => <TestButton class={cls()} style={css()} />);
    const el = q(container);
    setCls('c2');
    setCss('color: blue; margin: 1px');
    flush();
    expect(el.className).toBe('c2');
    expect(el.style.color).toBe('blue');
    expect(el.style.margin).toBe('1px');
    setCss({ color: 'green' });
    flush();
    expect(el.style.color).toBe('green');
    expect(el.style.margin).toBe('');
  });

  it('stops calling handlers once the component is unmounted', () => {
    const spy = vi.fn();
    const { container, unmount } = render(() => <TestButton onClicked={spy} />);
    const el = q(container);
    unmount();
    el.dispatchEvent(new CustomEvent('NOW_TEST_BUTTON#CLICKED'));
    expect(spy).not.toHaveBeenCalled();
  });

  it('renders and updates without Solid development warnings', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const [label, setLabel] = createSignal('a');
    const { container, unmount } = render(() => (
      <TestButton label={label()} class="c" style={{ color: 'red' }} onClicked={() => {}} ref={() => {}}>
        <span>child</span>
      </TestButton>
    ));
    setLabel('b');
    flush();
    q(container).dispatchEvent(new CustomEvent('NOW_TEST_BUTTON#CLICKED'));
    unmount();
    const reported = [...warn.mock.calls, ...error.mock.calls].map((c) => String(c[0]));
    warn.mockRestore();
    error.mockRestore();
    expect(reported).toEqual([]);
  });
});
