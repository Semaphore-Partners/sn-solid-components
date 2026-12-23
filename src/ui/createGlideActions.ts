import { createMemo } from 'solid-js';
import { fetchFormActions } from '@servicenow/ui-sdk';
import type { FetchFormActionsOptions, FormActionsResult } from '@servicenow/ui-sdk';
import { useInstanceOptions } from './unstyled/NowInstanceProvider';

export type GlideActionsRequest = FetchFormActionsOptions & {
  /** `false` asks for nothing, and the read is `null`. Default `true`. */
  enabled?: boolean;
};

/** An async read of a record's UI actions, which `refresh` and `isPending` accept. */
export type GlideActions = ReturnType<typeof createMemo<FormActionsResult | null>>;

/**
 * A record's UI actions (its form buttons, links and context menu), loaded
 * through `fetchFormActions` from `@servicenow/ui-sdk`. A newer instance
 * sends them with the form, as `createGlideForm`'s `actions`; this is for
 * one that does not, and for actions with no form on the page.
 *
 * Like `createGlideForm` it returns the read itself:
 *
 * - reading `actions()` waits under `<Loading>`, and a failed load reaches `<Errored>`
 * - `isPending(() => actions())` is true while another record's load
 * - `refresh(actions)` asks the instance again
 *
 * `request` is read inside the memo, so the actions follow a `table`, `sysId`
 * or option that changes, and an answer for an earlier request is dropped.
 * The instance comes from the nearest `NowInstanceProvider` unless the
 * request names its own.
 *
 * ```tsx
 * const actions = createGlideActions(() => ({ table: 'incident', sysId: props.sysId }));
 * <Loading><For each={actions()?.buttons}>{(action) => <Button>{action().name}</Button>}</For></Loading>
 * ```
 */
export function createGlideActions(request: () => GlideActionsRequest): GlideActions {
  const provided = useInstanceOptions();
  return createMemo<FormActionsResult | null>(() => {
    const { enabled = true, ...options } = request();
    if (!enabled) return null;
    const instance = options.instance ?? provided();
    return fetchFormActions(instance ? { ...options, instance } : options);
  });
}
