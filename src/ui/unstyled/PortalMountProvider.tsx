import { createContext, useContext } from 'solid-js';
import type { JSX } from '@solidjs/web';

// `null` is the default, so a read with no provider above it is allowed:
// Solid 2 throws for a context whose default is `undefined`.
const PortalMountContext = createContext<(() => Element | ShadowRoot | undefined) | null>(null);

export interface PortalMountProviderProps {
  /**
   * The element the components below put their popups in: dialogs, menus,
   * popovers, select and typeahead lists, tooltips, hover cards and toasts.
   * Left out, they go in `document.body`.
   */
  mount?: Element | ShadowRoot;
  children?: JSX.Element;
}

/**
 * Sets where the popups of a subtree are mounted. It adds no element.
 *
 * Inside a shadow root (a Seismic component), give it an element in that
 * shadow root. A popup in `document.body` is outside the shadow root's
 * stylesheets, and its trigger's ARIA references cannot reach it.
 */
export function PortalMountProvider(props: PortalMountProviderProps): JSX.Element {
  return <PortalMountContext value={() => props.mount}>{props.children}</PortalMountContext>;
}

/**
 * The mount of the nearest `PortalMountProvider`, as an accessor, so a popup
 * follows a provider whose `mount` is set after it first renders. Returns
 * `undefined`, for `document.body`, when there is no provider or it sets none.
 */
export function usePortalMount(): () => Element | ShadowRoot | undefined {
  const mount = useContext(PortalMountContext);
  return () => mount?.();
}
