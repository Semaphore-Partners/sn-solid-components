import { createContext, useContext } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { InstanceOptions } from '@servicenow/ui-sdk';

// `null` is the default, so a read with no provider above it is allowed:
// Solid 2 throws for a context whose default is `undefined`.
const InstanceContext = createContext<(() => InstanceOptions | undefined) | null>(null);

export interface NowInstanceProviderProps {
  /**
   * Which instance the components and hooks below talk to: its base URL, auth
   * and transport. Left out, requests go to the page's own origin with the
   * session's `window.g_ck`, which is right inside a ServiceNow page.
   */
  instance?: InstanceOptions;
  children?: JSX.Element;
}

/**
 * Sets the ServiceNow instance for the components and hooks in a subtree.
 * It adds no element.
 */
export function NowInstanceProvider(props: NowInstanceProviderProps): JSX.Element {
  return <InstanceContext value={() => props.instance}>{props.children}</InstanceContext>;
}

/**
 * The instance options of the nearest `NowInstanceProvider`, as an accessor,
 * so a hook follows a provider whose `instance` changes. Returns `undefined`
 * when there is no provider or it sets none.
 */
export function useInstanceOptions(): () => InstanceOptions | undefined {
  const read = useContext(InstanceContext);
  return () => read?.();
}
