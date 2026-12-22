/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowForm.save.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: an edit is an `input` event (React's `onChange` is one
 * too; Solid's `change` is the native, on-commit event), followed by `flush()`
 * as Solid applies a write at the end of the turn.
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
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

const loadedRecord = {
  short_description: 'Original title',
  description: 'Original description',
  integer: 43,
  decimal: 2.5,
  long_integer: '9007199254740993',
  date: '2026-12-01',
  date_time: '2026-12-01T09:30:00',
  time: '10:15:00',
};

function loadedForm(sysId: string): LoadGlideFormResult {
  return {
    schema: {
      type: 'object',
      properties: {
        short_description: { type: 'string', title: 'Short description' },
        description: { type: 'string', title: 'Description' },
        integer: { type: 'integer', title: 'Integer' },
        decimal: { type: 'number', title: 'Decimal' },
        long_integer: { type: 'integer', title: 'Long integer' },
        date: { type: 'string', format: 'date', title: 'Date' },
        date_time: { type: 'string', format: 'date-time', title: 'Date-time' },
        time: { type: 'string', format: 'time', title: 'Time' },
      },
    },
    ui: {},
    data: loadedRecord,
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

async function renderLoadedRecord(sysId?: string) {
  const view = render(() => <NowForm table="incident" sysId={sysId} />);
  await waitFor(() => expect(screen.getByLabelText('Description')).toHaveValue(loadedRecord.description));
  return view;
}

function savedPayload(): Record<string, unknown> {
  return vi.mocked(saveRecord).mock.calls[0][0].payload;
}

describe('NowForm: what Save sends', () => {
  beforeEach(() => {
    vi.mocked(loadGlideForm).mockImplementation(async ({ sysId }) => loadedForm(sysId ?? '-1'));
    vi.mocked(saveRecord).mockReset().mockResolvedValue(saved);
  });

  it('sends only the fields the user changed when it updates a record', async () => {
    const { container } = await renderLoadedRecord('abc');
    edit(screen.getByLabelText('Description'), 'I only changed the description');
    fireEvent.submit(getForm(container));

    await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(1));
    expect(savedPayload()).toEqual({ description: 'I only changed the description' });
  });

  it('sends an emptied number, date, date-time or time field as blank so the server clears it', async () => {
    const { container } = await renderLoadedRecord('abc');
    for (const label of ['Integer', 'Decimal', 'Date', 'Date-time', 'Time']) {
      edit(screen.getByLabelText(label), '');
    }
    fireEvent.submit(getForm(container));

    await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(1));
    expect(savedPayload()).toEqual({ integer: '', decimal: '', date: '', date_time: '', time: '' });
  });

  it('sends a plain string field whose edit only looks like the same time of day', async () => {
    vi.mocked(loadGlideForm).mockResolvedValue({
      ...loadedForm('abc'),
      data: { ...loadedRecord, short_description: '01:30' },
    });
    const { container } = await renderLoadedRecord('abc');
    edit(screen.getByLabelText('Short description'), '01:30:00');
    fireEvent.submit(getForm(container));

    await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(1));
    expect(savedPayload()).toEqual({ short_description: '01:30:00' });
  });

  it('does not send a time field re-entered as the same time of day', async () => {
    const { container } = await renderLoadedRecord('abc');
    edit(screen.getByLabelText('Time'), '10:15');
    edit(screen.getByLabelText('Description'), 'Edited');
    fireEvent.submit(getForm(container));

    await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(1));
    expect(savedPayload()).toEqual({ description: 'Edited' });
  });

  // Upstream sends a number field's text as typed; ours parses it to a JS number first (so 9007199254740995 goes out as 9007199254740996).
  it.fails.each([
    ['Decimal', 'decimal', '9999999.99'],
    ['Decimal', 'decimal', '10000000.5'],
    ['Decimal', 'decimal', '0.001'],
    ['Decimal', 'decimal', '0.0005'],
    ['Decimal', 'decimal', '0.0000012345678901234567'],
    ['Integer', 'integer', '12345678'],
    ['Long integer', 'long_integer', '9007199254740995'],
  ])('sends the %s %s exactly as the user typed it', async (label, field, typed) => {
    const { container } = await renderLoadedRecord('abc');
    edit(screen.getByLabelText(label), typed);
    fireEvent.submit(getForm(container));

    await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(1));
    expect(savedPayload()).toEqual({ [field]: typed });
  });

  // Upstream sends an untouched integer of a new record as text ("43"); ours sends the number 43.
  it.fails('sends every field when it creates a record', async () => {
    vi.mocked(saveRecord).mockResolvedValue({ ...saved, sysId: 'new1' });
    const { container } = await renderLoadedRecord();
    edit(screen.getByLabelText('Description'), 'New description');
    fireEvent.submit(getForm(container));

    await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(1));
    expect(savedPayload()).toMatchObject({
      short_description: 'Original title',
      description: 'New description',
      integer: '43',
    });
  });
});
