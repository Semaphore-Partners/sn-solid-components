import { type Component, createEffect, omit, onSettled, untrack } from 'solid-js';
import { Dynamic } from '@solidjs/web';
import type { JSX } from '@solidjs/web';

/**
 * Configuration for creating a Solid wrapper around a ServiceNow web component.
 */
export interface NowComponentConfig<TProps extends Record<string, any>> {
  /** Custom element tag name, e.g. 'now-button' */
  tagName: string;
  /**
   * Maps friendly handler prop names to ServiceNow event names,
   * e.g. { onClicked: 'NOW_BUTTON#CLICKED' }.
   *
   * SN event names contain '#' and must be exact-string matched, so they
   * are bound with addEventListener — Solid 2 removed the `on:` namespace,
   * and camelCase JSX handlers cannot express these names.
   */
  eventMap?: Record<string, string>;
}

type HostProps = {
  ref?: HTMLElement | ((el: HTMLElement) => void);
  children?: JSX.Element;
  class?: string;
  style?: JSX.CSSProperties | string;
};

type NowHandler = (payload: any, event: CustomEvent) => void;

/**
 * Creates a typed Solid component wrapping a ServiceNow custom element.
 *
 * Solid 2 removed the `prop:`/`on:` spread namespaces, so the wrapper works
 * imperatively against the element, in owned component scope:
 *
 * - web-component props are assigned as JS **properties** (SN components
 *   expect properties, not attributes) — initially in the ref callback,
 *   reactively via a split createEffect (compute reads every forwarded
 *   prop; apply writes only the ones that changed)
 * - event listeners are attached once in onSettled with exact SN event-name
 *   strings; each listener reads the *current* handler prop at dispatch
 *   time, so swapping a handler never rebinds a listener
 * - class/style/ref/children remain native Solid concerns on <Dynamic>.
 *
 * Handlers are invoked payload-first — handler(event.detail?.payload, event) —
 * normalizing SN's CustomEvent envelope into a plain Solid callback.
 */
export function createNowComponent<TProps extends Record<string, any>>(
  config: NowComponentConfig<TProps>
): Component<TProps & HostProps> {
  const { tagName, eventMap = {} } = config;
  const eventEntries = Object.entries(eventMap);
  const eventPropNames = Object.keys(eventMap);

  return (props) => {
    let el: (HTMLElement & Record<string, any>) | undefined;

    // Everything that isn't a host concern or a handler prop is a
    // web-component property to forward.
    const wcProps = omit(
      props as Record<string, any>,
      'ref',
      'children',
      'class',
      'style',
      ...eventPropNames
    );

    const readProps = () => {
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(wcProps)) out[key] = (wcProps as Record<string, unknown>)[key];
      return out;
    };

    const assignProps = (
      target: HTMLElement & Record<string, any>,
      values: Record<string, unknown>,
      prev?: Record<string, unknown>
    ) => {
      for (const [key, value] of Object.entries(values)) {
        if (!prev || prev[key] !== value) target[key] = value;
      }
    };

    // Reactive property forwarding: compute snapshots the forwarded props
    // (tracking them), apply writes changed values to the element.
    createEffect(readProps, (values, prev) => {
      if (el) assignProps(el, values, prev);
    });

    // Listener lifetime is owned by the component scope; the ref callback is
    // unowned in Solid 2, so attach/cleanup happens here instead.
    onSettled(() => {
      const target = el;
      if (!target) return;
      const bound = eventEntries.map(([propName, eventName]) => {
        const listener = (e: Event) => {
          const handler = untrack(
            () => (props as Record<string, NowHandler | undefined>)[propName]
          );
          handler?.((e as CustomEvent).detail?.payload, e as CustomEvent);
        };
        target.addEventListener(eventName, listener);
        return [eventName, listener] as const;
      });
      return () => {
        for (const [eventName, listener] of bound) target.removeEventListener(eventName, listener);
      };
    });

    // Apply phase: capture the element, assign the current property values so
    // the element is fully configured before the SN runtime upgrades it, and
    // forward the user's ref.
    const setRef = (nextEl: HTMLElement) => {
      el = nextEl as HTMLElement & Record<string, any>;
      assignProps(el, untrack(readProps));
      const userRef = props.ref;
      if (typeof userRef === 'function') (userRef as (el: HTMLElement) => void)(nextEl);
    };

    return (
      <Dynamic component={tagName} ref={setRef} class={props.class} style={props.style}>
        {props.children}
      </Dynamic>
    );
  };
}
