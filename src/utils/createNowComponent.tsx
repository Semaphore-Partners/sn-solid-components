import { type Component, type JSX, createRenderEffect, onCleanup, splitProps, untrack } from 'solid-js';
import { className, insert, style } from 'solid-js/web';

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
   * SN event names contain '#', which is invalid in a JSX attribute name,
   * so they are bound with addEventListener against the exact string.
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
 * pulls in Solid's whole spread runtime (attribute/property alias tables,
 * delegated-event machinery), which costs more than every wrapper put together.
 *
 * - web-component props are assigned as JS **properties** (SN components
 *   expect properties, not attributes), reactively, writing only changed values
 * - event listeners are attached once with exact SN event-name strings; each
 *   reads the *current* handler prop at dispatch, so swapping a handler never
 *   rebinds a listener
 * - class/style/children use Solid's own DOM helpers; ref is called once.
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
    const [handlers, local, wcProps] = splitProps(
      props,
      eventPropNames as (keyof typeof props)[],
      ['ref', 'children', 'class', 'style'] as (keyof typeof props)[]
    );

    const el = document.createElement(tagName) as HTMLElement & Record<string, any>;

    // Assign before anything is inserted, so the element is fully configured
    // before the SN runtime upgrades it; afterwards write only what changed.
    let prev: Record<string, unknown> = {};
    createRenderEffect(() => {
      const next: Record<string, unknown> = {};
      for (const key of Object.keys(wcProps)) {
        const value = (wcProps as Record<string, unknown>)[key];
        next[key] = value;
        if (prev[key] !== value) el[key] = value;
      }
      prev = next;
    });

    createRenderEffect(() => className(el, (local.class as string | undefined) ?? ''));
    let prevStyle: any;
    createRenderEffect(() => (prevStyle = style(el, local.style as any, prevStyle)));

    for (const [propName, eventName] of eventEntries) {
      const listener = (e: Event) => {
        const handler = untrack(() => (handlers as Record<string, NowHandler | undefined>)[propName]);
        handler?.((e as CustomEvent).detail?.payload, e as CustomEvent);
      };
      el.addEventListener(eventName, listener);
      onCleanup(() => el.removeEventListener(eventName, listener));
    }

    insert(el, () => local.children as JSX.Element);

    const userRef = local.ref;
    if (typeof userRef === 'function') (userRef as (el: HTMLElement) => void)(el);

    return el;
  };
}
