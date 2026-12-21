import { createSignal, onSettled, untrack } from 'solid-js';

/**
 * A value its owner may or may not control: the given value while there is
 * one, otherwise the component's own, starting from `initial`. Setting it
 * always reports the change.
 */
export function createControllable<T>(
  controlled: () => T | undefined,
  initial: () => T,
  onChange: (value: T) => void,
): [() => T, (value: T) => void] {
  // Boxed, so a T that is itself a function is stored and not called.
  const [own, setOwn] = createSignal({ value: untrack(initial) });
  const value = () => {
    const given = controlled();
    return given === undefined ? own().value : given;
  };
  return [
    value,
    (next) => {
      setOwn({ value: next });
      onChange(next);
    },
  ];
}

/**
 * For the native input that stands in for a custom control in a form. Not
 * `hidden`: a required input the browser cannot place blocks the submit and
 * says nothing. Unseen and out of the way instead, where its message can show.
 */
export const BUBBLE_INPUT_STYLE = {
  position: 'absolute',
  'pointer-events': 'none',
  opacity: 0,
  margin: 0,
  width: '1px',
  height: '1px',
} as const;

/**
 * For a control that keeps its own state beside a native input: follows a
 * reset of the form around `element`. The browser resets the input by
 * itself, so once it has, `resync` puts the input back in step with the
 * control (Solid then has no stray edit to write over) and `reset` takes the
 * control back to how it started.
 */
export function onFormReset(element: () => HTMLElement | undefined, reset: () => void, resync: () => void): void {
  onSettled(() => {
    const form = element()?.closest('form');
    if (!form) return;
    const listener = (event: Event) =>
      queueMicrotask(() => {
        // A reset the form's owner refused resets nothing.
        if (event.defaultPrevented) return;
        resync();
        reset();
      });
    form.addEventListener('reset', listener);
    return () => form.removeEventListener('reset', listener);
  });
}

/**
 * The element with focus in the same tree as `node`. `document.activeElement`
 * stops at a shadow host, so inside a shadow root (a Seismic component, say)
 * it never names the focused control.
 */
export function focusedIn(node: Node): Element | null {
  const root = node.getRootNode() as Document | ShadowRoot;
  return root.activeElement ?? null;
}

/**
 * What an event was really aimed at. A listener on the document sees the
 * shadow host as the target of anything that happened inside a shadow root.
 */
export function eventTarget(event: Event): Node | null {
  return (event.composedPath?.()[0] ?? event.target) as Node | null;
}

/** `getElementById` in the tree `node` is in, which may be a shadow root. */
export function elementById(node: Node | null | undefined, id: string): HTMLElement | null {
  const root = (node?.getRootNode() ?? document) as Document | ShadowRoot;
  return root.getElementById?.(id) ?? null;
}
