import { createContext, createMemo, useContext } from 'solid-js';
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
  // Options written inline are a new object whenever anything they read
  // changes (a token, say), and every request below would run again for it.
  // So what goes down is one object for as long as it names the same
  // instance, whose hooks call the newest ones given.
  const options = createMemo<InstanceOptions | undefined>((before) => {
    const given = props.instance;
    if (!given) return undefined;
    const next: InstanceOptions = {
      ...(given.baseUrl === undefined ? {} : { baseUrl: given.baseUrl }),
      ...(given.withCredentials === undefined ? {} : { withCredentials: given.withCredentials }),
      ...(given.httpClient ? { httpClient: given.httpClient } : {}),
      ...(given.getAuthHeaders ? { getAuthHeaders: (request) => props.instance?.getAuthHeaders?.(request) } : {}),
      ...(given.getUserToken ? { getUserToken: () => props.instance?.getUserToken?.() } : {}),
    };
    return before && sameInstance(before, next) ? before : next;
  });
  return <InstanceContext value={options}>{props.children}</InstanceContext>;
}

function sameInstance(a: InstanceOptions, b: InstanceOptions): boolean {
  return (
    a.baseUrl === b.baseUrl &&
    a.withCredentials === b.withCredentials &&
    a.httpClient === b.httpClient &&
    !a.getAuthHeaders === !b.getAuthHeaders &&
    !a.getUserToken === !b.getUserToken
  );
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
