import { type Component, createRenderEffect, omit, onCleanup } from 'solid-js';
import { className, insert, ref, style } from '@solidjs/web';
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
 * The element is created directly rather than through <Dynamic>: <Dynamic>
 * brings Solid's spread runtime (attribute and property tables, delegated
 * events) into every consuming app, which costs more than the wrappers do.
 *
 * - web-component props are assigned as JS **properties** (SN components
 *   expect properties, not attributes) by a render effect: first during
 *   render, so the element is configured before it connects and the SN
 *   runtime upgrades it, then on change, writing only the values that changed
 * - event listeners are attached once with exact SN event-name strings; each
 *   listener reads the *current* handler prop at dispatch time, so swapping a
 *   handler never rebinds a listener
 * - class, style, children and ref go through Solid's own DOM helpers.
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
    const el = document.createElement(tagName) as HTMLElement & Record<string, any>;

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

    let applied: Record<string, unknown> = {};
    const assignProps = (values: Record<string, unknown>) => {
      for (const key of Object.keys(values)) {
        if (applied[key] !== values[key]) el[key] = values[key];
      }
      applied = values;
    };

    let appliedClass: string | undefined;
    const assignClass = (value: string | undefined) => {
      className(el, value, appliedClass);
      appliedClass = value;
    };

    let appliedStyle: any;
    const assignStyle = (value: HostProps['style']) => {
      style(el, value as any, appliedStyle);
      appliedStyle = value;
    };

    // Render effects apply during render, before the element is returned and
    // connected, so it is configured before the SN runtime upgrades it. Each
    // helper diffs against what it last applied.
    createRenderEffect(readProps, assignProps);
    createRenderEffect(() => props.class, assignClass);
    createRenderEffect(() => props.style, assignStyle);

    for (const [propName, eventName] of eventEntries) {
      const listener = (e: Event) => {
        const handler = (props as Record<string, NowHandler | undefined>)[propName];
        handler?.((e as CustomEvent).detail?.payload, e as CustomEvent);
      };
      el.addEventListener(eventName, listener);
      onCleanup(() => el.removeEventListener(eventName, listener));
    }

    insert(el, () => props.children);
    ref(() => props.ref as (element: Element) => void, el);

    return el;
  };
}
