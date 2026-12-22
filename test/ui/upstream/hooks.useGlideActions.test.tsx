/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useGlideActions.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: there is no `useGlideActions` to call. `NowForm`'s table
 * mode asks `fetchFormActions` itself, in an effect, and only for a record
 * that came without its actions (an older instance). So each test renders
 * `<NowForm table sysId>` over a mocked `loadGlideForm` whose record has
 * `actions: null`:
 * - `enabled: false` is the form's `hidePlatformActions`
 * - `encodedRecord` is the loaded record's `meta.encodedRecord`, so a new one
 *   arrives by the record being loaded again, here after a save
 * - `actions` being `null` is the form showing none of the record's actions
 * Left out: nothing.
 * Not reachable (fourteen tests). The form keeps what it fetched to itself:
 * it exposes no `actions`, `loading`, `error` or `reload`, drops a failed
 * fetch without a word, never sends `query`, and sends `"-1"` for a record
 * with no sysId. An exported
 * `createGlideActions(() => ({ table, sysId, view, query, encodedRecord, enabled }))`
 * returning the read (for `refresh`, `isPending` and `<Errored>`) would let
 * them run:
 * - "fetches on mount and exposes the actions"
 * - "starts loading when enabled, and idle when not"
 * - "surfaces an error when the fetch rejects"
 * - "coerces a non-Error mount rejection to a string"
 * - "reload() refetches on demand"
 * - "reload() surfaces an Error message"
 * - "reload() coerces a non-Error rejection to a string"
 * - "reload() passes an omitted sysId through"
 * - "ignores a stale resolved fetch after deps change"
 * - "ignores a stale rejected fetch after deps change"
 * - "ignores a reload captured before the sysId changed"
 * - "ignores a reload captured before the hook was disabled"
 * - "reload() clears actions instead of fetching when disabled"
 * - "passes an omitted sysId through"
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { render, waitFor } from './harness';

const sdk = vi.hoisted(() => ({ loadGlideForm: vi.fn(), saveRecord: vi.fn(), fetchFormActions: vi.fn() }));
vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return { ...actual, ...sdk };
});

import { fetchFormActions, type LoadGlideFormResult } from '@servicenow/ui-sdk';
import { NowForm } from '../../../src/ui/unstyled/NowForm';

const RESULT = { buttons: [], links: [], contextMenu: [] };

/** The record the form loads, as an instance that does not send the actions with it. */
const record = (encodedRecord: string): LoadGlideFormResult => ({
  schema: {
    type: 'object',
    properties: { short_description: { type: 'string', title: 'Short description' } },
  },
  ui: {},
  data: { short_description: 'Printer on fire' },
  displayValues: {},
  meta: {
    sysId: 'abc123',
    modCount: 0,
    baseTable: 'incident',
    canRead: true,
    isValid: true,
    lastErrorMessage: '',
    encodedRecord,
  },
  formMessages: [],
  fieldMessages: [],
  dataLookupFields: [],
  actions: null,
});

/** Let what was asked for arrive, and what it wrote land. */
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
};

beforeEach(() => {
  for (const mock of Object.values(sdk)) mock.mockReset();
  vi.mocked(fetchFormActions).mockResolvedValue(RESULT);
});

describe('useGlideActions', () => {
  it('does not fetch when enabled is false', async () => {
    sdk.loadGlideForm.mockImplementation(async () => record('enc-1'));
    const view = render(() => <NowForm table="incident" sysId="abc123" hidePlatformActions />);
    await settle();
    expect(vi.mocked(fetchFormActions)).not.toHaveBeenCalled();
    expect(view.container.querySelector('[data-action^="platform:"]')).toBeNull();
  });

  it('refetches when encodedRecord changes (conditions re-evaluate)', async () => {
    sdk.loadGlideForm.mockResolvedValueOnce(record('enc-1')).mockImplementation(async () => record('enc-2'));
    sdk.saveRecord.mockResolvedValue({ status: 'success', fieldErrors: [], serverValues: {}, serverMessages: [] });
    const view = render(() => <NowForm table="incident" sysId="abc123" />);
    await waitFor(() => expect(vi.mocked(fetchFormActions)).toHaveBeenCalledTimes(1));
    // A save reads the record back, and with it the record's new encoded state.
    view.container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await waitFor(() => expect(vi.mocked(fetchFormActions)).toHaveBeenCalledTimes(2));
    expect(vi.mocked(fetchFormActions).mock.calls[1][0]).toMatchObject({
      encodedRecord: 'enc-2',
    });
    await settle();
  });
});
