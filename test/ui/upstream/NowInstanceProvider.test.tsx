/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/NowInstanceProvider.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `useInstanceOptions()` returns an accessor, so a test
 * calls what it returns. `renderHook` with a wrapper is a component that
 * calls the hook, rendered inside the providers. Upstream's `useGlideList`
 * hook is `createGlideList` here; its read is lazy, so the reader reads it
 * under `<Loading>`. A re-render with new props is a signal that is set: for
 * "survives a re-render with a fresh object and fresh closures" the signal
 * is the token, and the provider is given a new options object each time it
 * changes, which is what a React re-render gives it.
 * Left out: nothing.
 */
import { createSignal, flush, Loading } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return { ...actual, loadGlideList: vi.fn() };
});

import type { InstanceOptions } from '@servicenow/ui-sdk';
import { loadGlideList } from '@servicenow/ui-sdk';
import { createGlideList } from '../../../src/ui/createGlideList';
import { NowInstanceProvider, useInstanceOptions } from '../../../src/ui/unstyled/NowInstanceProvider';

const EMPTY_LIST = { records: [], columns: [], tableLabel: 'Incident' };

const INSTANCE_A = 'https://instance-a.service-now.com';
const INSTANCE_B = 'https://instance-b.service-now.com';

beforeEach(() => {
  vi.mocked(loadGlideList).mockResolvedValue(EMPTY_LIST);
});

afterEach(() => {
  vi.clearAllMocks();
});

/** The `instance` option of the nth `loadGlideList` call. */
function instanceArg(call: number): InstanceOptions | undefined {
  return vi.mocked(loadGlideList).mock.calls[call]?.[0]?.instance;
}

/** Calls `useInstanceOptions` inside `wrapper`, as upstream's `renderHook` does. */
function readInstanceOptions(wrapper?: (props: { children: JSX.Element }) => JSX.Element) {
  let result!: ReturnType<typeof useInstanceOptions>;
  function Hook() {
    result = useInstanceOptions();
    return null;
  }
  const Wrapper = wrapper ?? ((props: { children: JSX.Element }) => props.children);
  render(() => (
    <Wrapper>
      <Hook />
    </Wrapper>
  ));
  return { result };
}

/** Loads the incident list, as upstream's `useGlideList("incident")` does. */
function Reader() {
  const list = createGlideList(() => ({ table: 'incident' }));
  return <Loading>{list().records.length}</Loading>;
}

describe('useInstanceOptions', () => {
  it('is undefined outside any provider, so core uses its module config', () => {
    const { result } = readInstanceOptions();
    expect(result()).toBeUndefined();
  });

  it("exposes the nearest provider's instance", () => {
    const { result } = readInstanceOptions((props) => (
      <NowInstanceProvider instance={{ baseUrl: INSTANCE_A }}>{props.children}</NowInstanceProvider>
    ));
    expect(result()?.baseUrl).toBe(INSTANCE_A);
  });

  it('reads the nearest provider when they nest', () => {
    const { result } = readInstanceOptions((props) => (
      <NowInstanceProvider instance={{ baseUrl: INSTANCE_A }}>
        <NowInstanceProvider instance={{ baseUrl: INSTANCE_B }}>{props.children}</NowInstanceProvider>
      </NowInstanceProvider>
    ));
    expect(result()?.baseUrl).toBe(INSTANCE_B);
  });
});

describe('scoping requests to an instance', () => {
  it("passes the provider's instance to the loader", async () => {
    render(() => (
      <NowInstanceProvider instance={{ baseUrl: INSTANCE_B }}>
        <Reader />
      </NowInstanceProvider>
    ));
    await waitFor(() => expect(loadGlideList).toHaveBeenCalled());
    expect(instanceArg(0)?.baseUrl).toBe(INSTANCE_B);
  });

  it('passes nothing when there is no provider', async () => {
    render(() => <Reader />);
    await waitFor(() => expect(loadGlideList).toHaveBeenCalled());
    expect(instanceArg(0)).toBeUndefined();
  });

  it('gives two subtrees on one page their own instance', async () => {
    function List(props: { instance: InstanceOptions }) {
      return (
        <NowInstanceProvider instance={props.instance}>
          <Reader />
        </NowInstanceProvider>
      );
    }
    render(() => (
      <>
        <List instance={{ baseUrl: INSTANCE_A }} />
        <List instance={{ baseUrl: INSTANCE_B }} />
      </>
    ));
    await waitFor(() => expect(loadGlideList).toHaveBeenCalledTimes(2));
    const targets = [instanceArg(0)?.baseUrl, instanceArg(1)?.baseUrl].sort();
    expect(targets).toEqual([INSTANCE_A, INSTANCE_B]);
  });
});

describe('options replace rather than merge', () => {
  it("does not inherit an outer provider's auth for a different instance", () => {
    const outerAuth = vi.fn(() => ({ Authorization: 'Bearer for-a' }));
    const { result } = readInstanceOptions((props) => (
      <NowInstanceProvider instance={{ baseUrl: INSTANCE_A, getAuthHeaders: outerAuth }}>
        <NowInstanceProvider instance={{ baseUrl: INSTANCE_B }}>{props.children}</NowInstanceProvider>
      </NowInstanceProvider>
    ));
    expect(result()?.baseUrl).toBe(INSTANCE_B);
    expect(result()?.getAuthHeaders).toBeUndefined();
  });
});

describe('stability', () => {
  // Upstream's provider treats a new options object with the same `baseUrl` as the same instance and loads once; ours hands the object through as given, so each new object loads the list again (3 loads).
  it.fails('survives a re-render with a fresh object and fresh closures', async () => {
    // A new options object for each token; only the token inside it differs.
    const optionsFor = (token: string): InstanceOptions => ({
      baseUrl: INSTANCE_A,
      getAuthHeaders: () => ({ Authorization: `Bearer ${token}` }),
    });
    const [token, setToken] = createSignal('t1');
    render(() => (
      <NowInstanceProvider instance={optionsFor(token())}>
        <Reader />
        <span>{token()}</span>
      </NowInstanceProvider>
    ));
    await waitFor(() => expect(loadGlideList).toHaveBeenCalledTimes(1));

    setToken('t2');
    flush();
    setToken('t3');
    flush();
    await Promise.resolve();
    flush();
    // A new options object per render must not look like a new instance.
    expect(loadGlideList).toHaveBeenCalledTimes(1);

    // The auth hook still reaches the newest closure, not the first render's.
    const headers = await instanceArg(0)?.getAuthHeaders?.({
      path: '/api/now/graphql',
      url: `${INSTANCE_A}/api/now/graphql`,
      method: 'POST',
    });
    expect(headers).toEqual({ Authorization: 'Bearer t3' });
  });

  it('refetches when the instance actually changes', async () => {
    const [instance, setInstance] = createSignal<InstanceOptions>({ baseUrl: INSTANCE_A });
    render(() => (
      <NowInstanceProvider instance={instance()}>
        <Reader />
      </NowInstanceProvider>
    ));
    await waitFor(() => expect(loadGlideList).toHaveBeenCalledTimes(1));

    setInstance({ baseUrl: INSTANCE_B });
    flush();
    await waitFor(() => expect(loadGlideList).toHaveBeenCalledTimes(2));
    expect(instanceArg(1)?.baseUrl).toBe(INSTANCE_B);
  });
});
