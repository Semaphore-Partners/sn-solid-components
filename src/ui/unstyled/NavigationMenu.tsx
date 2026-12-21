import { createContext, createEffect, createSignal, createUniqueId, omit, onSettled, Show, useContext } from 'solid-js';
import { Portal } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { createControllable, eventTarget, focusedIn } from './controllable';
import { Icon } from './icons';
import * as paths from './iconPaths';

type NavContext = {
  open: () => string | null;
  setOpen: (value: string | null) => void;
  /** Open, or close with `null`, after the pointer has rested. */
  schedule: (value: string | null) => void;
  cancel: () => void;
  /** The shared panel, when the menu has a `NavigationMenuViewport`. */
  viewport: () => HTMLElement | undefined;
  setViewport: (element: HTMLElement | undefined) => void;
};
const NavigationMenuContext = createContext<NavContext | null>(null);
const NavigationItemContext = createContext<{ value: string; contentId: string; triggerId: string } | null>(null);

function useNav(part: string): NavContext {
  const context = useContext(NavigationMenuContext);
  if (!context) throw new Error(`${part} must be inside a NavigationMenu`);
  return context;
}
function useItem(part: string) {
  const context = useContext(NavigationItemContext);
  if (!context) throw new Error(`${part} must be inside a NavigationMenuItem`);
  return context;
}

type Handler<E extends Event> = ((event: E) => void) | undefined;

export type NavigationMenuProps = Omit<JSX.HTMLAttributes<HTMLElement>, 'onChange'> & {
  /** The `value` of the item whose panel is open, or `null`. */
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  /** How long the pointer rests on a trigger before its panel opens. Default 200ms. */
  delay?: number;
};

/**
 * A bar of links, some opening a panel of more links. The panels are plain
 * disclosures, not menus: Tab moves through them like the rest of the page.
 */
export function NavigationMenu(props: NavigationMenuProps): JSX.Element {
  const rest = omit(props, 'class', 'value', 'defaultValue', 'onChange', 'delay', 'onKeyDown', 'onFocusOut');
  const [open, setOpen] = createControllable<string | null>(
    () => props.value,
    () => props.defaultValue ?? null,
    (next) => props.onChange?.(next),
  );
  const [viewport, setViewport] = createSignal<HTMLElement | undefined>(undefined);
  let root: HTMLElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => clearTimeout(timer);
  // A hover still waiting must not open a menu that has gone.
  onSettled(() => cancel);
  const schedule = (value: string | null) => {
    cancel();
    // Moving between panels is immediate; only the first one waits.
    const wait = value === null ? 150 : open() === null ? (props.delay ?? 200) : 0;
    timer = setTimeout(() => setOpen(value), wait);
  };

  createEffect(
    () => open() !== null,
    (isOpen) => {
      if (!isOpen) return;
      const onPointerDown = (event: PointerEvent) => {
        if (!root?.contains(eventTarget(event))) setOpen(null);
      };
      document.addEventListener('pointerdown', onPointerDown, true);
      return () => document.removeEventListener('pointerdown', onPointerDown, true);
    },
  );

  return (
    <NavigationMenuContext value={{ open, setOpen, schedule, cancel, viewport, setViewport }}>
      <nav
        {...rest}
        ref={(element) => {
          root = element;
        }}
        class={['ds-nav-root', props.class]}
        onKeyDown={(event) => {
          (props.onKeyDown as Handler<KeyboardEvent>)?.(event);
          const current = open();
          if (event.key !== 'Escape' || current === null) return;
          setOpen(null);
          root?.querySelector<HTMLElement>(`[data-nav-trigger="${current}"]`)?.focus();
        }}
        onFocusOut={(event) => {
          (props.onFocusOut as Handler<FocusEvent>)?.(event);
          // Focus going nowhere (a press on the panel's own text or padding)
          // is not focus leaving: a press outside is handled where it lands.
          const to = event.relatedTarget as Node | null;
          if (to) {
            if (!event.currentTarget.contains(to)) setOpen(null);
            return;
          }
          // Nowhere yet. If it turns out to have left the page (the browser's
          // own controls, a frame), that is leaving too.
          const nav = event.currentTarget;
          requestAnimationFrame(() => {
            if (nav.contains(focusedIn(nav))) return;
            if (document.activeElement !== document.body || !document.hasFocus()) setOpen(null);
          });
        }}
      />
    </NavigationMenuContext>
  );
}

export function NavigationMenuList(props: JSX.HTMLAttributes<HTMLUListElement>): JSX.Element {
  return <ul {...omit(props, 'class')} class={['ds-nav-list', props.class]} />;
}

export type NavigationMenuItemProps = JSX.LiHTMLAttributes<HTMLLIElement> & {
  /** A name for the item, for a controlled menu. One is made up if you give none. */
  value?: string;
};

/** One entry in the bar: a link, or a trigger with its content. */
export function NavigationMenuItem(props: NavigationMenuItemProps): JSX.Element {
  const id = createUniqueId();
  // Read once: an item's name does not change.
  const value = (props as { value?: string }).value ?? id;
  return (
    <NavigationItemContext value={{ value, contentId: `${id}-content`, triggerId: `${id}-trigger` }}>
      <li {...omit(props, 'class', 'value')} class={['ds-nav-item', props.class]} />
    </NavigationItemContext>
  );
}

/** The button that opens its item's content, on click or on a rested hover. */
export function NavigationMenuTrigger(props: JSX.ButtonHTMLAttributes<HTMLButtonElement>): JSX.Element {
  const nav = useNav('NavigationMenuTrigger');
  const item = useItem('NavigationMenuTrigger');
  const isOpen = () => nav.open() === item.value;
  const rest = omit(props, 'class', 'children', 'onClick', 'onPointerEnter', 'onPointerLeave');
  return (
    <button
      type="button"
      id={item.triggerId}
      {...rest}
      class={['ds-nav-trigger', props.class]}
      data-nav-trigger={item.value}
      data-state={isOpen() ? 'open' : 'closed'}
      aria-expanded={isOpen() ? 'true' : 'false'}
      aria-controls={isOpen() ? item.contentId : undefined}
      onClick={(event) => {
        (props.onClick as Handler<MouseEvent>)?.(event);
        nav.cancel();
        nav.setOpen(isOpen() ? null : item.value);
      }}
      onPointerEnter={(event) => {
        (props.onPointerEnter as Handler<PointerEvent>)?.(event);
        if (event.pointerType === 'mouse' && !isOpen()) nav.schedule(item.value);
      }}
      onPointerLeave={(event) => {
        (props.onPointerLeave as Handler<PointerEvent>)?.(event);
        if (event.pointerType === 'mouse') isOpen() ? nav.schedule(null) : nav.cancel();
      }}
    >
      {props.children}
      <Icon path={paths.chevronDown} class="ds-nav-trigger__caret" />
    </button>
  );
}

/**
 * The panel under a trigger. It is only in the page while open. In a menu
 * with a `NavigationMenuViewport` it is drawn inside that instead.
 */
export function NavigationMenuContent(props: JSX.HTMLAttributes<HTMLDivElement>): JSX.Element {
  const nav = useNav('NavigationMenuContent');
  const item = useItem('NavigationMenuContent');
  const rest = omit(props, 'class', 'onPointerEnter', 'onPointerLeave');
  const panel = () => (
    <div
      id={item.contentId}
      aria-labelledby={item.triggerId}
      {...rest}
      class={['ds-nav-content', props.class]}
      data-state="open"
      onPointerEnter={(event) => {
        (props.onPointerEnter as Handler<PointerEvent>)?.(event);
        nav.cancel();
      }}
      onPointerLeave={(event) => {
        (props.onPointerLeave as Handler<PointerEvent>)?.(event);
        if (event.pointerType === 'mouse') nav.schedule(null);
      }}
    />
  );
  return (
    <Show when={nav.open() === item.value}>
      <Show when={nav.viewport()} fallback={panel()}>
        {(mount) => <Portal mount={mount()}>{panel()}</Portal>}
      </Show>
    </Show>
  );
}

/**
 * One panel shared by every item, placed under the bar: each item's content
 * is drawn in it, and it takes the size of whichever is open, so moving
 * between items resizes one panel where there would be one panel closing
 * and another opening. Put it in the `NavigationMenu`, after the list.
 */
export function NavigationMenuViewport(props: JSX.HTMLAttributes<HTMLDivElement>): JSX.Element {
  const nav = useNav('NavigationMenuViewport');
  let element!: HTMLDivElement;
  createEffect(
    () => true,
    () => {
      nav.setViewport(element);
      // The stylesheet sizes the viewport from these, as Radix sets them.
      const measure = () => {
        const content = element.querySelector<HTMLElement>('.ds-nav-content');
        if (!content) return;
        element.style.setProperty('--radix-navigation-menu-viewport-width', `${content.offsetWidth}px`);
        element.style.setProperty('--radix-navigation-menu-viewport-height', `${content.offsetHeight}px`);
      };
      const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
      const changed = new MutationObserver(() => {
        resized?.disconnect();
        const content = element.querySelector<HTMLElement>('.ds-nav-content');
        if (content) resized?.observe(content);
        measure();
      });
      changed.observe(element, { childList: true, subtree: true });
      return () => {
        changed.disconnect();
        resized?.disconnect();
        nav.setViewport(undefined);
      };
    },
  );
  return (
    <div
      {...omit(props, 'class')}
      ref={(node) => {
        element = node;
      }}
      class={['ds-nav-viewport', props.class]}
      data-state={nav.open() === null ? 'closed' : 'open'}
      hidden={nav.open() === null}
    />
  );
}

export type NavigationMenuLinkProps = JSX.AnchorHTMLAttributes<HTMLAnchorElement> & {
  /** This link is the current page. */
  active?: boolean;
};

/** A link, in the bar or in a panel. Following one closes the open panel. */
export function NavigationMenuLink(props: NavigationMenuLinkProps): JSX.Element {
  const nav = useNav('NavigationMenuLink');
  return (
    <a
      {...omit(props, 'class', 'active', 'onClick')}
      class={['ds-nav-link', props.class]}
      data-active={props.active ? '' : undefined}
      aria-current={props.active ? 'page' : undefined}
      onClick={(event) => {
        (props.onClick as Handler<MouseEvent>)?.(event);
        nav.cancel();
        nav.setOpen(null);
      }}
    />
  );
}
