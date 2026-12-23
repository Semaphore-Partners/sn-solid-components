import { createMemo } from 'solid-js';
import { loadGlideForm } from '@servicenow/ui-sdk';
import type { LoadGlideFormOptions, LoadGlideFormResult } from '@servicenow/ui-sdk';
import { useInstanceOptions } from './unstyled/NowInstanceProvider';

/** An async read of one record's form, which `refresh` and `isPending` accept. */
export type GlideForm = ReturnType<typeof createMemo<LoadGlideFormResult>>;

/**
 * One record's form, loaded through `loadGlideForm` from `@servicenow/ui-sdk`:
 * its JSON Schema, layout, values and display values.
 *
 * It returns the read itself, an async memo, so Solid's own tools apply to it
 * and there is no loading or error state to carry around:
 *
 * - reading `form()` waits under `<Loading>`, and a failed load reaches `<Errored>`
 * - `isPending(() => form())` is true while another record loads
 * - `refresh(form)` asks the instance again, keeping what is shown meanwhile
 *
 * `request` is read inside the memo, so the form follows a `table`, `sysId`
 * or option that changes. The instance comes from the nearest
 * `NowInstanceProvider` unless the request names its own.
 *
 * ```tsx
 * const form = createGlideForm(() => ({ table: 'incident', sysId: props.sysId }));
 * <Loading fallback="Loading…">{form().data.short_description}</Loading>
 * ```
 */
export function createGlideForm(request: () => LoadGlideFormOptions): GlideForm {
  const provided = useInstanceOptions();
  return createMemo<LoadGlideFormResult>(() => {
    const options = request();
    const instance = options.instance ?? provided();
    return loadGlideForm(instance ? { ...options, instance } : options);
  });
}
