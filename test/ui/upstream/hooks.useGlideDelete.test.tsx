/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useGlideDelete.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: there is no `useGlideDelete` to call. The delete is
 * inside `NowForm`'s table mode, so each test renders `<NowForm table sysId>`
 * over a mocked `loadGlideForm` and reads the delete from outside it:
 * - `remove()` is pressing the form's Delete and confirming in its dialog
 * - `status` is `"deleting"` while `useFormActions()`'s `busyAction` is
 *   `"delete"`, `"error"` once `actions.onError` has been told of a failed
 *   delete and no later one has worked, `"idle"` otherwise
 * - `error` is the error of that `onError` event; the form keeps none itself
 * - the messages `remove()` resolves with are what the form publishes to its
 *   `session` messages, seen through `messageOptions.onMessage`
 * - "clears a prior error" reads the form's own account of the failure: the
 *   message it shows for a refused delete, which the next delete takes away
 * Left out: nothing.
 * Not reachable:
 * - "re-throws so the caller can handle it": the form catches the failure
 *   and reports it. An exported `createGlideDelete(() => ({ table, sysId }))`
 *   returning `{ remove, status, error }` would let it run.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { render, waitFor } from './harness';

/**
 * `toGlideWriteError` stays real — normalizing a rejection into a
 * {@link GlideWriteError} is part of the form's contract, so mocking it would
 * remove what these tests check.
 */
const sdk = vi.hoisted(() => ({ loadGlideForm: vi.fn(), deleteRecord: vi.fn() }));
vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return { ...actual, ...sdk };
});

import { deleteRecord, type GlideWriteError, GlideWriteFailure, type LoadGlideFormResult } from '@servicenow/ui-sdk';
import { NowForm, NowFormProvider, useFormActions } from '../../../src/ui/unstyled/NowForm';
import type { FormErrorEvent, FormMessageEvent } from '../../../src/ui/unstyled/NowForm';

// jsdom has no scrolling, and says so each time the confirm dialog's scroll lock asks for it.
window.scrollTo = () => {};

/** A delete blocked by a business rule, as core normalizes it. */
function blockedDelete(serverMessages?: GlideWriteError['serverMessages']): GlideWriteFailure {
  return new GlideWriteFailure({
    kind: 'business-rule-abort',
    message: 'This change was blocked by a rule on the server.',
    detail:
      "Operation against file 'incident' was aborted by Business Rule 'Block delete^abc'. Business Rule Stack:Block delete",
    businessRule: 'Block delete',
    status: 403,
    ...(serverMessages ? { serverMessages } : {}),
    cause: new Error('Request failed with status code 403'),
  });
}

/** The record the form loads. */
const record = (): LoadGlideFormResult => ({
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
    encodedRecord: '',
  },
  formMessages: [],
  fieldMessages: [],
  dataLookupFields: [],
  actions: { buttons: [], links: [], contextMenu: [] },
});

/** Let what was asked for arrive, and what it wrote land. */
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
};

/** `renderHook(() => useGlideDelete(table, sysId))`, once the form it is in has loaded. */
async function glideDelete(table: string, sysId: string) {
  let actions!: ReturnType<typeof useFormActions>;
  const Probe = () => {
    actions = useFormActions();
    return null;
  };
  const onMessage = vi.fn<(event: FormMessageEvent) => void>();
  let failed: GlideWriteError | null = null;
  const view = render(() => (
    <NowFormProvider>
      <Probe />
      <NowForm
        table={table}
        sysId={sysId}
        actions={{
          onError: (event: FormErrorEvent) => {
            if (event.operation === 'delete') failed = event.error;
          },
          onSuccess: (event) => {
            if (event.operation === 'delete') failed = null;
          },
        }}
        messageOptions={{ onMessage }}
      />
    </NowFormProvider>
  ));
  await settle();
  const sessionMessages = () =>
    onMessage.mock.calls
      .map(([event]) => event)
      .filter((event) => event.bucket === 'session')
      .map((event) => ({ level: event.level, message: event.text }));
  const result = {
    get status(): 'idle' | 'deleting' | 'error' {
      if (actions()?.busyAction === 'delete') return 'deleting';
      return failed ? 'error' : 'idle';
    },
    get error(): GlideWriteError | null {
      return failed;
    },
    /** Press Delete and confirm. Resolves, once the delete has settled, with what the rules said. */
    async remove() {
      const said = sessionMessages().length;
      (view.container.querySelector('[data-action="delete"]') as HTMLButtonElement).click();
      await settle();
      const dialog = document.querySelector('[role="alertdialog"]') as HTMLElement;
      [...dialog.querySelectorAll('button')].find((button) => button.textContent === 'Delete')!.click();
      await settle();
      return sessionMessages().slice(said);
    },
  };
  /** The form's own account of a refused delete. */
  const failureShown = () => view.container.querySelector('.ds-notification--negative') !== null;
  return { result, failureShown };
}

beforeEach(() => {
  sdk.loadGlideForm.mockReset();
  sdk.deleteRecord.mockReset();
  sdk.loadGlideForm.mockImplementation(async () => record());
  vi.mocked(deleteRecord).mockResolvedValue({ messages: [] });
});

describe('useGlideDelete', () => {
  it('starts with status = idle and error = null', async () => {
    const { result } = await glideDelete('incident', 'abc123');
    expect(result.status).toBe('idle');
    expect(result.error).toBeNull();
  });

  it('calls deleteRecord with the given table and sysId', async () => {
    const { result } = await glideDelete('incident', 'abc123');
    await result.remove();
    expect(vi.mocked(deleteRecord)).toHaveBeenCalledWith(
      expect.objectContaining({
        table: 'incident',
        sysId: 'abc123',
        instance: undefined,
      }),
    );
  });

  it('sets status to deleting then back to idle', async () => {
    let resolve!: () => void;
    vi.mocked(deleteRecord).mockReturnValue(
      new Promise((res) => {
        resolve = () => res({ messages: [] });
      }),
    );
    const { result } = await glideDelete('incident', 'abc123');
    void result.remove();
    await waitFor(() => expect(result.status).toBe('deleting'));
    resolve();
    await waitFor(() => expect(result.status).toBe('idle'));
  });

  /**
   * A rule can block a delete just as it can block a save. This used to arrive
   * as "Request failed with status code 403".
   */
  it('exposes a blocked delete as a structured failure', async () => {
    vi.mocked(deleteRecord).mockRejectedValue(blockedDelete());
    const { result } = await glideDelete('incident', 'abc123');
    void result.remove();
    await waitFor(() => expect(result.status).toBe('error'));
    const error = result.error as unknown as GlideWriteError;
    expect(error.kind).toBe('business-rule-abort');
    expect(error.message).toBe('This change was blocked by a rule on the server.');
    expect(error.businessRule).toBe('Block delete');
    expect(error.message).not.toContain('403');
  });

  it("normalizes a rejection that never reached core's helpers", async () => {
    vi.mocked(deleteRecord).mockRejectedValue('boom');
    const { result } = await glideDelete('incident', 'abc123');
    void result.remove();
    await waitFor(() => expect(result.error).not.toBeNull());
    // Unrecognized, so its own message survives — see errors.ts.
    expect((result.error as unknown as GlideWriteError).kind).toBe('unknown');
  });

  it('clears a prior error on a successful delete', async () => {
    vi.mocked(deleteRecord).mockRejectedValueOnce(blockedDelete());
    const { result, failureShown } = await glideDelete('incident', 'abc123');
    void result.remove();
    await waitFor(() => expect(failureShown()).toBe(true));
    await settle();
    await result.remove();
    expect(failureShown()).toBe(false);
    expect(result.status).toBe('idle');
  });

  describe('server messages', () => {
    it('resolves with what a rule said while allowing the delete', async () => {
      // The record is gone, so this response is the only place they exist.
      vi.mocked(deleteRecord).mockResolvedValue({
        messages: [{ level: 'neutral', message: 'Linked tasks were reassigned.' }],
      });
      const { result } = await glideDelete('incident', 'abc123');
      const messages = await result.remove();
      expect(messages).toEqual([{ level: 'neutral', message: 'Linked tasks were reassigned.' }]);
    });

    it('resolves with an empty list when the server sent none', async () => {
      const { result } = await glideDelete('incident', 'abc123');
      const messages = await result.remove();
      expect(vi.mocked(deleteRecord)).toHaveBeenCalledOnce();
      expect(messages).toEqual([]);
    });

    it('exposes them on error when a rule refused the delete', async () => {
      vi.mocked(deleteRecord).mockRejectedValue(
        blockedDelete([{ level: 'neutral', message: 'an approved claim may not be deleted' }]),
      );
      const { result } = await glideDelete('incident', 'abc123');
      await result.remove();
      expect(result.error?.serverMessages).toEqual([
        { level: 'neutral', message: 'an approved claim may not be deleted' },
      ]);
    });
  });
});
