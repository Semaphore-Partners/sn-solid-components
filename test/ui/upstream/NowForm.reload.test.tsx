/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowForm.reload.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `rerender` with a new `sysId` is a signal read in JSX,
 * set and flushed; `act` around resolving a promise is the resolve, then a
 * turn of the event loop; an edit is an `input` event followed by `flush()`.
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return {
    ...actual,
    loadGlideForm: vi.fn(),
    saveRecord: vi.fn(),
    fetchFormActions: vi.fn().mockResolvedValue(null),
  };
});

import { type LoadGlideFormResult, loadGlideForm, saveRecord } from '@servicenow/ui-sdk';
import { NowForm } from '../../../src/ui/unstyled/NowForm';

function formFor(sysId: string, shortDescription: string): LoadGlideFormResult {
  return {
    schema: {
      type: 'object',
      properties: { short_description: { type: 'string', title: 'Summary' } },
    },
    ui: {},
    data: { short_description: shortDescription },
    displayValues: {},
    meta: {
      sysId,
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
    actions: null,
  };
}

const saved = {
  status: 'success' as const,
  fieldErrors: [],
  serverValues: {},
  serverMessages: [],
};

/** An edit, and the turn a browser takes before the next event. */
function edit(control: HTMLElement, value: string) {
  fireEvent.input(control, { target: { value } });
  flush();
}

function getForm(container: HTMLElement): HTMLFormElement {
  const form = container.querySelector('form');
  if (!form) throw new Error('expected a <form> to be rendered');
  return form;
}

/** What `act(async () => …)` gave upstream: the work done, and what it set off settled. */
async function settle() {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
}

async function editAndSaveA(container: HTMLElement) {
  edit(await screen.findByLabelText('Summary'), 'A edited');
  fireEvent.submit(getForm(container));
}

async function expectSaveOfBWithItsOwnValues(container: HTMLElement) {
  edit(screen.getByLabelText('Summary'), 'B edited');
  fireEvent.submit(getForm(container));
  await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(2));
  expect(vi.mocked(saveRecord).mock.calls[1][0]).toMatchObject({
    table: 'incident',
    sysId: 'B',
    payload: { short_description: 'B edited' },
  });
}

describe('NowForm: post-save reload', () => {
  beforeEach(() => {
    vi.mocked(loadGlideForm).mockReset().mockImplementation(async ({ sysId }) =>
      sysId === 'A' ? formFor('A', 'A original') : formFor('B', 'B original'),
    );
    vi.mocked(saveRecord).mockReset().mockResolvedValue(saved);
  });

  it("does not write record A's values to record B when A's reload lands after the switch", async () => {
    const [sysId, setSysId] = createSignal('A');
    const { container } = render(() => <NowForm table="incident" sysId={sysId()} />);
    await screen.findByLabelText('Summary');
    vi.mocked(loadGlideForm).mockClear();
    let resolveReloadOfA!: (form: LoadGlideFormResult) => void;
    vi.mocked(loadGlideForm).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveReloadOfA = resolve;
      }),
    );
    await editAndSaveA(container);
    await waitFor(() => expect(loadGlideForm).toHaveBeenCalledTimes(1));

    setSysId('B');
    flush();
    await waitFor(() => expect(screen.getByLabelText('Summary')).toHaveValue('B original'));
    resolveReloadOfA(formFor('A', 'A edited'));
    await settle();
    expect(screen.getByLabelText('Summary')).toHaveValue('B original');
    await expectSaveOfBWithItsOwnValues(container);
  });

  it('tracks and saves record B against its own values when the switch happens while A is still saving', async () => {
    let resolveSave!: (result: typeof saved) => void;
    vi.mocked(saveRecord).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSave = resolve;
      }),
    );
    const [sysId, setSysId] = createSignal('A');
    const { container } = render(() => <NowForm table="incident" sysId={sysId()} />);
    await editAndSaveA(container);
    await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(1));

    setSysId('B');
    flush();
    await waitFor(() => expect(screen.getByLabelText('Summary')).toHaveValue('B original'));
    vi.mocked(loadGlideForm).mockImplementation(async () => formFor('A', 'A edited'));
    resolveSave(saved);
    await settle();
    expect(screen.getByLabelText('Summary')).toHaveValue('B original');
    edit(screen.getByLabelText('Summary'), 'A edited');
    flush();
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    vi.mocked(loadGlideForm).mockImplementation(async () => formFor('B', 'B original'));
    await expectSaveOfBWithItsOwnValues(container);
  });
});
