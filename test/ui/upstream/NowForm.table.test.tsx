/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowForm.test.tsx
 * at 201bb4d: the describe "NowForm — table mode".
 * See ./README.md.
 *
 * Changed for Solid, besides what NowForm.test.tsx lists:
 *  - Upstream's mocked `useGlideForm` hands the form its record at once; ours
 *    loads it, so a form on a table is rendered with `renderLoaded`, which
 *    waits for the load.
 *  - Upstream checks the options its form gives `useGlideSubmit` at render
 *    (`inputDisplayValue`, `ignoreFields`). Ours passes them with the save, so
 *    those three tests save first and then check.
 *  - With `hidePlatformActions`, upstream's hook is still called, with
 *    `enabled: false`; ours makes no call, and that is what is checked.
 *  - Where upstream changes what `useGlideForm` returns and re-renders to
 *    stand for the reload after a save, the new answer is set before the save
 *    and the reload itself reads it.
 *  - The confirm dialog's button is found by its text (`dialogButton`), not by
 *    role and name. That is a real difference, recorded by the dialog's own
 *    tests in NowForm.test.tsx; see `dialogButton` in ./NowForm.helpers.tsx.
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectConsole, render, screen, waitFor } from './harness';

vi.mock('../../../src/ui/unstyled/form/widgets', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  resolveWidget: vi.fn(),
}));

// Keep the real core (walkSchema, serializeFormFields, …) but stub the calls
// that would hit the network.
vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return {
    ...actual,
    loadGlideForm: vi.fn(),
    saveRecord: vi.fn(),
    deleteRecord: vi.fn(),
    fetchFormActions: vi.fn(),
    executeFormAction: vi.fn().mockResolvedValue({}),
    runDataLookup: vi.fn().mockResolvedValue([]),
  };
});

import * as sdk from '@servicenow/ui-sdk';
import {
  executeFormAction,
  type FormActionsResult,
  GlideWriteFailure,
  type LoadGlideFormResult,
  runDataLookup,
} from '@servicenow/ui-sdk';
import { resolveWidget } from '../../../src/ui/unstyled/form/widgets';
import { NowForm, NowFormActions, NowFormProvider } from '../../../src/ui/unstyled/NowForm';
import {
  DirtyProbe,
  dialogButton,
  fireEvent,
  lookupSchema,
  makeFormResult,
  priorityLookupFields,
  renderLoaded,
  required,
  settle,
  simpleSchema,
  submitForm,
  submitResult,
  textWidget,
  useGlideActions,
  useGlideDelete,
  useGlideForm,
  useGlideSubmit,
  wireHooks,
} from './NowForm.helpers';

beforeEach(() => {
  vi.mocked(resolveWidget).mockReset().mockReturnValue(textWidget);
  wireHooks(sdk);
});

/* ─── table mode ─── */

describe('NowForm — table mode', () => {
  it('shows a skeleton and a Loading status while form is null', async () => {
    useGlideForm.mockReturnValue({
      form: null,
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Loading…');
    expect(status.closest('[aria-busy]')).toBeNull();
    expect(container.querySelector('.ds-form')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(container.querySelectorAll('.ds-skeleton')).toHaveLength(12);
    expect(container.querySelector('form')).toBeNull();
  });

  it('shows an error message when useGlideForm returns an error', async () => {
    useGlideForm.mockReturnValue({
      form: null,
      loading: false,
      error: 'Not found',
      reload: vi.fn().mockResolvedValue(undefined),
    });
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Not found/);
  });

  describe('a sys_id with no readable record', () => {
    const meta = makeFormResult().meta;

    it.each([
      ["doesn't exist", { isValid: false, canRead: false }],
      ["can't be read", { canRead: false }],
    ])('shows an error instead of the form when the record %s', async (_, flags) => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({ meta: { ...meta, ...flags } }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      expect(screen.getByRole('alert')).toHaveTextContent('Record not found');
      expect(screen.queryByTestId('field-name')).toBeNull();
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('renders no actions in a header <NowFormActions>', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({ meta: { ...meta, isValid: false } }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => (
        <NowFormProvider>
          <header data-testid="header">
            <NowFormActions />
          </header>
          <NowForm table="incident" sysId="abc123" />
        </NowFormProvider>
      ));
      expect(screen.getByTestId('header')).toBeEmptyDOMElement();
    });

    it('still renders the create form when the layout is flagged invalid', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          meta: { ...meta, sysId: '-1', isValid: false, canRead: false },
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" />);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Create' }),
      ).toBeInTheDocument();
    });
  });

  it('renders the form once the form data arrives', async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Loaded Name', email: '' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    expect(screen.getByTestId('field-name')).toHaveValue('Loaded Name');
  });

  it('calls useGlideForm with the given table and sysId', async () => {
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    expect(useGlideForm).toHaveBeenCalledWith(
      'incident',
      'abc123',
      undefined,
    );
  });

  it('passes the view option to useGlideForm when the view prop is set', async () => {
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" view="mobile" />);
    expect(useGlideForm).toHaveBeenCalledWith('incident', 'abc123', {
      view: 'mobile',
    });
  });

  it('renders a Save button in table mode (default save is wired)', async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('updates internal data when a field changes in table mode', async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: '', email: '' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    fireEvent.input(screen.getByTestId('field-name'), {
      target: { value: 'Alice' },
    });
    expect(screen.getByTestId('field-name')).toHaveValue('Alice');
  });

  it('calls submit then reload when the table-mode form is saved', async () => {
    const submit = vi.fn().mockResolvedValue(submitResult());
    const reload = vi.fn().mockResolvedValue(undefined);
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: '', email: '' } }),
      loading: false,
      error: null,
      reload,
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    fireEvent.input(screen.getByTestId('field-name'), {
      target: { value: 'Alice' },
    });
    fireEvent.submit(required(container, 'form') as HTMLFormElement);
    await waitFor(() => {
      expect(submit).toHaveBeenCalledWith({ name: 'Alice' });
      expect(reload).toHaveBeenCalled();
    });
  });

  it("tells the server the submitted date-times are in the user's zone", async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    // The options go with the save itself, not to a hook at render.
    submitForm(container);
    await waitFor(() =>
      expect(useGlideSubmit).toHaveBeenCalledWith(
        'incident',
        'abc123',
        expect.objectContaining({ inputDisplayValue: true }),
      ),
    );
  });

  it('writes date-times with seconds and times of day padded to seconds', async () => {
    const submit = vi.fn().mockResolvedValue(submitResult());
    useGlideForm.mockReturnValue({
      loading: false,
      form: makeFormResult({
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string', title: 'Name' },
            opened_at: { type: 'string', format: 'date-time' },
            start_time1: { type: 'string', format: 'time' },
            note: { type: 'string', title: 'Note' },
          },
        },
        data: { name: '', opened_at: '', start_time1: '', note: '' },
      }),
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    for (const [name, value] of [
      ['opened_at', '2025-10-20T09:00'],
      ['start_time1', '01:30'],
      ['note', '2025-10-20T09:00'],
    ]) {
      fireEvent.input(screen.getByTestId(`field-${name}`), {
        target: { value },
      });
    }
    fireEvent.submit(required(container, 'form') as HTMLFormElement);
    await waitFor(() =>
      expect(submit).toHaveBeenCalledWith({
        opened_at: '2025-10-20 09:00:00',
        start_time1: '01:30:00',
        // Not a date-time field: left as typed.
        note: '2025-10-20T09:00',
      }),
    );
  });

  it("writes a new record's date-times with seconds, as display values", async () => {
    const submit = vi.fn().mockResolvedValue(submitResult({ sysId: 'new1' }));
    const onCreated = vi.fn();
    useGlideForm.mockReturnValue({
      loading: false,
      form: makeFormResult({
        schema: {
          type: 'object',
          properties: {
            opened_at: { type: 'string', format: 'date-time' },
            start_time1: { type: 'string', format: 'time' },
          },
        },
        data: { opened_at: '2025-10-20T09:00', start_time1: '01:30' },
        meta: { ...makeFormResult().meta, sysId: '-1' },
      }),
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => (
      <NowForm table="incident" onCreated={onCreated} />
    ));
    fireEvent.submit(required(container, 'form') as HTMLFormElement);
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('new1'));
    // The options go with the save itself, not to a hook at render.
    expect(useGlideSubmit).toHaveBeenCalledWith(
      'incident',
      '-1',
      expect.objectContaining({ inputDisplayValue: true }),
    );
    expect(submit).toHaveBeenCalledWith({
      opened_at: '2025-10-20 09:00:00',
      start_time1: '01:30:00',
    });
  });

  const unsavedSchema: LoadGlideFormResult['schema'] = {
    type: 'object',
    properties: {
      name: { type: 'string', title: 'Name' },
      watchers: {
        type: 'string',
        readOnly: true,
        'x-snc-internal-type': 'glide_list',
      },
      secret: { type: 'string', 'x-snc-internal-type': 'password2' },
    } as Record<string, object>,
  };

  it('leaves out fields without a widget and an untouched password2 field on insert', async () => {
    const submit = vi.fn().mockResolvedValue(submitResult());
    useGlideForm.mockReturnValue({
      loading: false,
      form: makeFormResult({
        schema: unsavedSchema,
        data: { name: 'Lab', watchers: '6816f79c,3d826bf0' },
        displayValues: { secret: '**********' },
      }),
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" />);
    fireEvent.submit(required(container, 'form') as HTMLFormElement);
    await waitFor(() => expect(submit).toHaveBeenCalledWith({ name: 'Lab' }));
  });

  it("doesn't report a saved password2 value as discarded", async () => {
    useGlideForm.mockReturnValue({
      loading: false,
      form: makeFormResult({ schema: unsavedSchema }),
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    // The options go with the save itself, not to a hook at render.
    submitForm(container);
    await waitFor(() =>
      expect(useGlideSubmit).toHaveBeenCalledWith(
        'incident',
        'abc123',
        expect.objectContaining({ ignoreFields: ['secret'] }),
      ),
    );
  });

  it('runs onSubmit then the Glide save when onSubmit does not call preventDefault', async () => {
    const submit = vi.fn().mockResolvedValue(submitResult());
    const reload = vi.fn().mockResolvedValue(undefined);
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload,
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const onSubmit = vi.fn(); // does not call preventDefault
    const { container } = await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{ submit: { onSubmit } }}
      />
    ));
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalled();
      expect(submit).toHaveBeenCalled();
    });
  });

  it('skips the Glide save when onSubmit calls preventDefault', async () => {
    const submit = vi.fn().mockResolvedValue(submitResult());
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const onSubmit = vi.fn(
      ({ preventDefault }: { preventDefault: () => void }) => {
        preventDefault();
      },
    );
    const { container } = await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{ submit: { onSubmit } }}
      />
    ));
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(submit).not.toHaveBeenCalled();
  });

  it('preventDefault() blocks the submit: no onSuccess or onError', async () => {
    const submit = vi.fn().mockResolvedValue(submitResult());
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const onSubmit = vi.fn(
      ({ preventDefault }: { preventDefault: () => void }) => {
        preventDefault();
      },
    );
    const onSuccess = vi.fn();
    const onError = vi.fn();
    const { container } = await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{ submit: { onSubmit }, onSuccess, onError }}
      />
    ));
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    // Let the rest of handleSubmit settle before asserting what didn't run.
    await settle();
    expect(submit).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it('preventDefault() keeps the form dirty', async () => {
    const onSubmit = vi.fn(
      ({ preventDefault }: { preventDefault: () => void }) => {
        preventDefault();
      },
    );
    render(() => (
      <NowFormProvider>
        <DirtyProbe />
        <NowForm
          schema={simpleSchema}
          defaultData={{ name: '', email: '' }}
          actions={{ submit: { onSubmit } }}
        />
      </NowFormProvider>
    ));
    fireEvent.input(screen.getByTestId('field-name'), {
      target: { value: 'Alice' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    await settle();
    expect(screen.getByTestId('dirty-probe')).toHaveTextContent('true:name');
  });

  /* ─── business rules ─── */

  /**
   * A rule that aborts the write used to reach the user as
   * 'Request failed with status code 403' — the reported bug.
   */
  it('shows the friendly reason when a business rule blocks the save', async () => {
    const submit = vi.fn().mockRejectedValue(
      new GlideWriteFailure({
        kind: 'business-rule-abort',
        message: 'This change was blocked by a rule on the server.',
        detail:
          "Operation against file 'incident' was aborted by Business Rule 'Block save^abc123'. Business Rule Stack:Block save",
        businessRule: 'Block save',
        status: 403,
        cause: new Error('Request failed with status code 403'),
      }),
    );
    const reload = vi.fn().mockResolvedValue(undefined);
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload,
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() =>
      expect(
        screen.getByText('This change was blocked by a rule on the server.'),
      ).toBeInTheDocument(),
    );
    // The rule name and sys_id stay out of the UI unless asked for.
    expect(screen.queryByText(/Block save\^abc123/)).not.toBeInTheDocument();
    expect(screen.queryByText(/status code 403/)).not.toBeInTheDocument();
    // A rejected save must not re-read the record — the edits are still the
    // user's to fix.
    expect(reload).not.toHaveBeenCalled();
  });

  it("reveals the server's raw detail when action.showDetail is set", async () => {
    const detail =
      "Operation against file 'incident' was aborted by Business Rule 'Block save^abc123'. Business Rule Stack:Block save";
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit: vi.fn().mockRejectedValue(
        new GlideWriteFailure({
          kind: 'business-rule-abort',
          message: 'This change was blocked by a rule on the server.',
          detail,
          businessRule: 'Block save',
          status: 403,
          cause: new Error('boom'),
        }),
      ),
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        messageOptions={{ action: { showDetail: true } }}
      />
    ));
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(screen.getByText(detail)).toBeInTheDocument());
  });

  /**
   * The silent case: HTTP 200, but a before rule replaced what the user typed.
   * Nothing else tells them, so the form has to.
   */
  it('reports the fields a rule rewrote after an otherwise successful save', async () => {
    const submit = vi.fn().mockResolvedValue(
      submitResult({
        status: 'partial',
        fieldErrors: { name: ['The server saved a different value.'] },
        fieldWriteErrors: [
          {
            field: 'name',
            message: 'The server saved a different value.',
            value: 'SET BY RULE',
            submitted: 'Ada',
          },
        ],
        serverValues: { name: 'SET BY RULE' },
      }),
    );
    const reload = vi.fn().mockResolvedValue(undefined);
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload,
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    // The per-field reason renders under the field it belongs to.
    await waitFor(() =>
      expect(
        screen.getByText('The server saved a different value.'),
      ).toBeInTheDocument(),
    );
    // Plus a summary naming the field, using its label.
    expect(
      screen.getByText(/Saved, but the server replaced what you entered for/),
    ).toBeInTheDocument();
    // The row WAS written, so the form re-reads to show what is actually
    // stored (correctly typed, via the loader).
    expect(reload).toHaveBeenCalled();
    // A partial save is not a failure — no error banner.
    expect(
      screen.queryByText(/blocked by a rule|couldn't be saved/i),
    ).not.toBeInTheDocument();
  });

  it('keeps the replaced-fields warning through a field edit that clears the last field error', async () => {
    const submit = vi.fn().mockResolvedValue(
      submitResult({
        status: 'partial',
        fieldErrors: { name: ['The server saved a different value.'] },
        fieldWriteErrors: [
          {
            field: 'name',
            message: 'The server saved a different value.',
            value: 'SET BY RULE',
            submitted: 'Ada',
          },
        ],
        serverValues: { name: 'SET BY RULE' },
      }),
    );
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    submitForm(container);
    await waitFor(() =>
      expect(
        screen.getByText(/Saved, but the server replaced what you entered for/),
      ).toBeInTheDocument(),
    );

    // Editing the one field with an error empties fieldErrors, which is what
    // triggers setValue's edit-time clear.
    fireEvent.input(screen.getByTestId('field-name'), {
      target: { value: 'Ada again' },
    });
    expect(
      screen.getByText(/Saved, but the server replaced what you entered for/),
    ).toBeInTheDocument();
  });

  it('stays quiet when the server kept everything it was sent', async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit: vi.fn().mockResolvedValue(submitResult()),
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(screen.queryByText(/Saving/)).toBeNull());
    expect(
      screen.queryByText(/the server replaced what you entered/),
    ).not.toBeInTheDocument();
  });

  // A rule's message arrives on a save it allowed too, so a clean `status`
  // can't be the signal to skip it.
  it('shows a message a rule pushed during a successful save', async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit: vi.fn().mockResolvedValue(
        submitResult({
          serverMessages: [
            { level: 'neutral', message: 'claim queued for review' },
          ],
        }),
      ),
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    submitForm(container);

    await waitFor(() =>
      expect(screen.getByText('claim queued for review')).toBeInTheDocument(),
    );
    // It narrated a save it allowed — not a failure, and nothing was replaced.
    expect(
      screen.queryByText(/the server replaced what you entered/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/blocked by a rule|couldn't be saved/i),
    ).not.toBeInTheDocument();
  });

  // A refused write can now say why: the rule's reason shows alongside our
  // generic banner, not instead of it.
  it('shows a message a rule pushed while blocking the save', async () => {
    const blocked = new GlideWriteFailure({
      kind: 'business-rule-abort',
      message: 'This change was blocked by a rule on the server.',
      detail:
        "Operation against file 'x_1234_expense_claim' was aborted by Business Rule 'Claim — block save^c5e3'. Business Rule Stack:Claim — block save",
      businessRule: 'Claim — block save',
      status: 403,
      serverMessages: [
        {
          level: 'neutral',
          message: 'demo: this claim is locked and may not be saved',
        },
      ],
      cause: new Error('Request failed with status code 403'),
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit: vi.fn().mockRejectedValue(blocked),
      status: 'error',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    submitForm(container);

    await waitFor(() =>
      expect(
        screen.getByText('demo: this claim is locked and may not be saved'),
      ).toBeInTheDocument(),
    );
    // Alongside, not instead of: the banner still reports the failure.
    expect(
      screen.getByText('This change was blocked by a rule on the server.'),
    ).toBeInTheDocument();
  });

  /**
   * Server-reported field errors deliberately do NOT go through the validation
   * engine. `handleSubmit` blocks on `!validation.valid`, so routing them through
   * it would make a partial save poison every later attempt — the user could
   * never retry, even after changing something. They live in the same
   * `fieldErrors` state instead: rendered identically, cleared on edit, and
   * replaced by a fresh validation pass on the next submit.
   */
  it('lets the user retry after a partial save instead of blocking on the stale error', async () => {
    const submit = vi
      .fn()
      .mockResolvedValueOnce(
        submitResult({
          status: 'partial',
          fieldErrors: { name: ['The server saved a different value.'] },
          fieldWriteErrors: [
            {
              field: 'name',
              message: 'The server saved a different value.',
              value: 'SET BY RULE',
              submitted: 'Ada',
            },
          ],
        }),
      )
      .mockResolvedValueOnce(submitResult());
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    const form = container.querySelector('form') as HTMLFormElement;

    fireEvent.submit(form);
    await waitFor(() =>
      expect(
        screen.getByText('The server saved a different value.'),
      ).toBeInTheDocument(),
    );

    // Submitting again must reach the server, not be refused by validation.
    fireEvent.submit(form);
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        screen.queryByText('The server saved a different value.'),
      ).not.toBeInTheDocument(),
    );
  });

  it('clears a server-reported field error when that field is edited', async () => {
    // The other half of why no engine rule is needed: because these live in the
    // same `fieldErrors` state as validation output, `setValue`'s existing
    // clear-on-edit applies to them for free.
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideSubmit.mockReturnValue({
      submit: vi.fn().mockResolvedValue(
        submitResult({
          status: 'partial',
          fieldErrors: { name: ['The server saved a different value.'] },
          fieldWriteErrors: [
            {
              field: 'name',
              message: 'The server saved a different value.',
              value: 'SET BY RULE',
              submitted: 'Ada',
            },
          ],
        }),
      ),
      status: 'idle',
      error: null,
    });
    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() =>
      expect(
        screen.getByText('The server saved a different value.'),
      ).toBeInTheDocument(),
    );

    fireEvent.input(screen.getByTestId('field-name'), {
      target: { value: 'Ada Lovelace' },
    });
    await waitFor(() =>
      expect(
        screen.queryByText('The server saved a different value.'),
      ).not.toBeInTheDocument(),
    );
  });

  it('keeps the record on screen when a rule blocks the delete', async () => {
    const remove = vi.fn().mockRejectedValue(
      new GlideWriteFailure({
        kind: 'business-rule-abort',
        message: 'This change was blocked by a rule on the server.',
        detail: "aborted by Business Rule 'Block delete^x'",
        businessRule: 'Block delete',
        status: 403,
        cause: new Error('boom'),
      }),
    );
    const onSuccess = vi.fn();
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideDelete.mockReturnValue({
      remove,
      status: 'idle',
      error: null,
    });
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" actions={{ onSuccess }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await settle();
    // The built-in Delete confirms first.
    fireEvent.click(
      dialogButton(screen.getByRole('alertdialog'), 'Delete'),
    );
    await settle();
    await waitFor(() =>
      expect(
        screen.getByText('This change was blocked by a rule on the server.'),
      ).toBeInTheDocument(),
    );
    // Navigation away must not fire for a delete that did not happen.
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByTestId('field-name')).toBeInTheDocument();
  });

  it('renders a Delete button by default in table mode (existing record)', async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('suppresses the Delete button when actions.delete.hideAction is true', async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{ delete: { hideAction: true } }}
      />
    ));
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument();
  });

  it('runs the Glide delete then fires onSuccess with operation:"delete" when Delete is clicked', async () => {
    const remove = vi.fn().mockResolvedValue([]);
    const onSuccess = vi.fn();
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideDelete.mockReturnValue({
      remove,
      status: 'idle',
      error: null,
    });
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" actions={{ onSuccess }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(dialogButton(dialog, 'Delete'));
    await waitFor(() => {
      expect(remove).toHaveBeenCalledOnce();
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ operation: 'delete' }),
      );
    });
  });

  it('skips the Glide delete when onDelete calls preventDefault', async () => {
    const remove = vi.fn().mockResolvedValue([]);
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    useGlideDelete.mockReturnValue({
      remove,
      status: 'idle',
      error: null,
    });
    const onDelete = vi.fn(
      ({ preventDefault }: { preventDefault: () => void }) => {
        preventDefault();
      },
    );
    await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{ delete: { onDelete } }}
      />
    ));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(dialogButton(dialog, 'Delete'));
    await waitFor(() => expect(onDelete).toHaveBeenCalled());
    expect(remove).not.toHaveBeenCalled();
  });

  it("treats sysId '-1' as create mode and hides Delete", async () => {
    useGlideForm.mockReturnValue({
      form: makeFormResult(),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    await renderLoaded(() => <NowForm table="incident" sysId="-1" />);
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument();
  });

  /** Click Delete and confirm the dialog. */
  async function confirmDelete() {
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(dialogButton(dialog, 'Delete'));
    await settle();
  }

  /** Delete runs as a form action, so its messages take a separate path. */
  describe('delete — what the rules said', () => {
    it('shows a message a rule pushed while blocking the delete', async () => {
      const remove = vi.fn().mockRejectedValue(
        new GlideWriteFailure({
          kind: 'business-rule-abort',
          message: 'This change was blocked by a rule on the server.',
          detail:
            "Operation against file 'x_1234_expense_claim' was aborted by Business Rule 'Claim — block delete^d541'. Business Rule Stack:Claim — block delete",
          businessRule: 'Claim — block delete',
          status: 403,
          serverMessages: [
            {
              level: 'neutral',
              message: 'demo: an approved claim may not be deleted',
            },
          ],
          cause: new Error('Request failed with status code 403'),
        }),
      );
      const onSuccess = vi.fn();
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideDelete.mockReturnValue({
        remove,
        status: 'error',
        error: null,
      });
      await renderLoaded(() => (
        <NowForm table="incident" sysId="abc123" actions={{ onSuccess }} />
      ));
      await confirmDelete();

      await waitFor(() =>
        expect(
          screen.getByText('demo: an approved claim may not be deleted'),
        ).toBeInTheDocument(),
      );
      // Alongside the generic banner, and the record is still there.
      expect(
        screen.getByText('This change was blocked by a rule on the server.'),
      ).toBeInTheDocument();
      expect(onSuccess).not.toHaveBeenCalled();
    });

    it('shows a message a rule pushed while allowing the delete', async () => {
      const remove = vi
        .fn()
        .mockResolvedValue([
          { level: 'neutral', message: 'Linked tasks were reassigned.' },
        ]);
      const onSuccess = vi.fn();
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideDelete.mockReturnValue({
        remove,
        status: 'idle',
        error: null,
      });
      await renderLoaded(() => (
        <NowForm table="incident" sysId="abc123" actions={{ onSuccess }} />
      ));
      await confirmDelete();

      await waitFor(() =>
        expect(
          screen.getByText('Linked tasks were reassigned.'),
        ).toBeInTheDocument(),
      );
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ operation: 'delete' }),
      );
    });

    it("still shows a rule's success message when onSuccess itself throws", async () => {
      const errorSpy = expectConsole().error;
      const remove = vi
        .fn()
        .mockResolvedValue([
          { level: 'neutral', message: 'Linked tasks were reassigned.' },
        ]);
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideDelete.mockReturnValue({
        remove,
        status: 'idle',
        error: null,
      });
      await renderLoaded(() => (
        <NowForm
          table="incident"
          sysId="abc123"
          actions={{
            onSuccess: () => {
              throw new Error('boom in onSuccess');
            },
          }}
        />
      ));
      await confirmDelete();

      await waitFor(() =>
        expect(
          screen.getByText('Linked tasks were reassigned.'),
        ).toBeInTheDocument(),
      );
      expect(errorSpy).toHaveBeenCalled();
    });

    /** A rule may pass markup to `gs.addInfoMessage`; the form renders text. */
    it("strips markup from a rule's message by default", async () => {
      const remove = vi
        .fn()
        .mockResolvedValue([
          { level: 'neutral', message: '<b>Linked</b> tasks reassigned.' },
        ]);
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideDelete.mockReturnValue({
        remove,
        status: 'idle',
        error: null,
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      await confirmDelete();

      await waitFor(() =>
        expect(
          screen.getByText('Linked tasks reassigned.'),
        ).toBeInTheDocument(),
      );
    });

    it('keeps the text verbatim when stripMarkup is off', async () => {
      const remove = vi
        .fn()
        .mockResolvedValue([
          { level: 'neutral', message: '<b>Linked</b> tasks' },
        ]);
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideDelete.mockReturnValue({
        remove,
        status: 'idle',
        error: null,
      });
      await renderLoaded(() => (
        <NowForm
          table="incident"
          sysId="abc123"
          messageOptions={{ session: { stripMarkup: false } }}
        />
      ));
      await confirmDelete();

      await waitFor(() =>
        expect(screen.getByText('<b>Linked</b> tasks')).toBeInTheDocument(),
      );
    });

    it('drops a message that strips to nothing', async () => {
      const remove = vi
        .fn()
        .mockResolvedValue([{ level: 'neutral', message: '<b></b>' }]);
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideDelete.mockReturnValue({
        remove,
        status: 'idle',
        error: null,
      });
      const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      await confirmDelete();

      await waitFor(() => expect(remove).toHaveBeenCalledOnce());
      // No empty message element, and so no empty alert.
      expect(container.querySelector('.ds-form__message')).toBeNull();
    });

    /** `executeAction` runs every action, so it must not replace their wording. */
    it("keeps a consumer action's own error message", async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      const onDelete = vi.fn(() => {
        throw new Error('pick a reason before deleting');
      });
      await renderLoaded(() => (
        <NowForm
          table="incident"
          sysId="abc123"
          actions={{ delete: { onDelete } }}
        />
      ));
      await confirmDelete();

      await waitFor(() =>
        expect(
          screen.getByText('pick a reason before deleting'),
        ).toBeInTheDocument(),
      );
    });

    /** A delete failure is tagged 'delete', not 'ui-action' — see executeAction. */
    it('keeps a delete failure banner when an unrelated custom action runs afterward', async () => {
      const remove = vi.fn().mockRejectedValue(
        new GlideWriteFailure({
          kind: 'business-rule-abort',
          message: 'This change was blocked by a rule on the server.',
          status: 403,
          cause: new Error('boom'),
        }),
      );
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideDelete.mockReturnValue({
        remove,
        status: 'idle',
        error: null,
      });
      useGlideActions.mockReturnValue({
        actions: {
          buttons: [
            {
              id: 'a1',
              name: 'Resolve',
              actionName: 'resolve_incident',
              order: 1,
              formStyle: null,
            },
          ],
          links: [],
          contextMenu: [],
        },
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      await confirmDelete();
      await waitFor(() =>
        expect(
          screen.getByText('This change was blocked by a rule on the server.'),
        ).toBeInTheDocument(),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
      await waitFor(() => expect(executeFormAction).toHaveBeenCalled());
      expect(
        screen.getByText('This change was blocked by a rule on the server.'),
      ).toBeInTheDocument();
    });
  });

  /* ─── server form messages ─── */

  /**
   * Messages the server attached to the form load — scope conflicts and the
   * record's `lastErrorMessage`. The loader always returned these; the form
   * used to drop them. Not business-rule output (the platform can't send BR
   * messages down this channel — see toFormMessages in core).
   */
  describe('server form messages', () => {
    // Captured live: reading a scoped app's business rule from a global-scope
    // session. The application name arrives as an anchor.
    const scopeConflict = {
      message:
        'This record is in the <a href="sys_scope.do?sys_id=c714bfa067ac45519b1f8e55a9f461d4">incident-manager-app</a> application.',
      level: 'info',
    };

    it('renders a message the server sent with the record, as text', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({ formMessages: [scopeConflict] }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      expect(
        screen.getByText(
          'This record is in the incident-manager-app application.',
        ),
      ).toBeInTheDocument();
      // The markup is reduced, not shown.
      expect(screen.queryByText(/sys_scope\.do/)).not.toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it("renders the record's lastErrorMessage as an error", async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          meta: {
            ...makeFormResult().meta,
            lastErrorMessage: 'Read failed: no access to this record',
          },
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      // Inline, so the block is inside this render's container: what's under
      // test is the level → class mapping, not where the region sits.
      const { container } = await renderLoaded(() => (
        <NowForm
          table="incident"
          sysId="abc123"
          messageOptions={{ load: { display: 'top' } }}
        />
      ));
      const message = screen.getByText('Read failed: no access to this record');
      expect(message).toBeInTheDocument();
      // The level lands on the card, which is what carries the colour.
      expect(message.closest('.ds-notification')).toHaveClass(
        'ds-notification--negative',
      );
      expect(required(container, '.ds-form__messages')).toContainElement(
        message,
      );
    });

    /**
     * `lastErrorMessage` is a read failure or an ACL denial, which the submit
     * banner would announce assertively. Leaving the block polite would hold
     * that until the screen reader reached a gap.
     */
    it('announces an error-level message assertively, and context politely', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          meta: {
            ...makeFormResult().meta,
            lastErrorMessage: 'Read failed: no access to this record',
          },
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      // Inline in both renders: two portaled regions would share <body>, and
      // each assertion has to read its own form's block.
      const { container: withError } = await renderLoaded(() => (
        <NowForm
          table="incident"
          sysId="abc123"
          messageOptions={{ load: { display: 'top' } }}
        />
      ));
      expect(required(withError, '.ds-notification')).toHaveAttribute(
        'role',
        'alert',
      );

      useGlideForm.mockReturnValue({
        form: makeFormResult({ formMessages: [scopeConflict] }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      const { container: infoOnly } = await renderLoaded(() => (
        <NowForm
          table="incident"
          sysId="abc123"
          messageOptions={{ load: { display: 'top' } }}
        />
      ));
      expect(required(infoOnly, '.ds-notification')).toHaveAttribute(
        'role',
        'status',
      );
    });

    it('renders nothing when the server sent no messages', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      expect(
        container.querySelector('.ds-notification'),
      ).not.toBeInTheDocument();
    });

    /**
     * The distinction from validation output: a validation summary is a verdict
     * on what the user just typed and clears on the next edit, but a server
     * message describes the record's server-side state and stands until the
     * form reloads.
     */
    it("keeps the server's message when the user edits a field", async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          data: { name: 'Ada' },
          formMessages: [scopeConflict],
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      fireEvent.input(screen.getByTestId('field-name'), {
        target: { value: 'Grace' },
      });
      expect(
        screen.getByText(
          'This record is in the incident-manager-app application.',
        ),
      ).toBeInTheDocument();
    });
  });

  /**
   * Where each bucket's messages actually land once the form, the service and
   * the renderers are wired together. The service and <FormMessages> are unit
   * tested on their own; these cover the wiring between them.
   */
  describe('message placement', () => {
    const requiredSchema = {
      type: 'object' as const,
      required: ['name'],
      properties: { name: { type: 'string' as const, title: 'Name' } },
    };

    const blocked = new GlideWriteFailure({
      kind: 'business-rule-abort',
      message: 'This change was blocked by a rule on the server.',
      detail: "…aborted by Business Rule 'Block save^abc123'",
      businessRule: 'Block save',
      status: 403,
      serverMessages: [{ level: 'neutral', message: 'this claim is locked' }],
      cause: new Error('boom'),
    });

    function rejectingSave() {
      useGlideForm.mockReturnValue({
        form: makeFormResult({ data: { name: 'Ada' } }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideSubmit.mockReturnValue({
        submit: vi.fn().mockRejectedValue(blocked),
        status: 'error',
        error: null,
      });
    }

    /** The stack a message ended up in, by the placement renderer that owns it. */
    function placementOf(text: string): Element | null {
      return screen.getByText(text).closest('.ds-notification-stack');
    }

    it('puts what came back with the record at the top of the form', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          meta: {
            ...makeFormResult().meta,
            lastErrorMessage: 'Read failed: no access',
          },
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      const stack = placementOf('Read failed: no access');
      const form = required(container, 'form');
      expect(form.contains(stack)).toBe(true);
      // Ahead of the fields, and not in the action bar.
      expect(
        (stack?.compareDocumentPosition(screen.getByTestId('field-name')) ?? 0) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(stack?.closest('.ds-form__actions')).toBeNull();
    });

    it("puts a blocked save's reason in the action bar", async () => {
      rejectingSave();
      const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      submitForm(container);
      await waitFor(() =>
        expect(
          screen.getByText('This change was blocked by a rule on the server.'),
        ).toBeInTheDocument(),
      );
      expect(
        placementOf(
          'This change was blocked by a rule on the server.',
        )?.closest('.ds-form__actions'),
      ).toBeInTheDocument();
    });

    it('floats what a rule said, and lets the user close it', async () => {
      rejectingSave();
      const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      submitForm(container);
      await waitFor(() =>
        expect(screen.getByText('this claim is locked')).toBeInTheDocument(),
      );
      // Portaled out of the form, unlike the save's own outcome above.
      const toast = placementOf('this claim is locked');
      expect(toast).toHaveClass('ds-notification-stack--toast');
      expect(container.contains(toast)).toBe(false);

      fireEvent.click(screen.getByRole('button', { name: 'Dismiss message' }));
      expect(
        screen.queryByText('this claim is locked'),
      ).not.toBeInTheDocument();
      // The action-bar message is inline, so it has no close button and stays.
      expect(
        screen.getByText('This change was blocked by a rule on the server.'),
      ).toBeInTheDocument();
    });

    it('puts the validation summary in the action bar', async () => {
      const { container } = render(() => (
        <NowForm
          schema={requiredSchema}
          data={{ name: '' }}
          onChange={vi.fn()}
          actions={{ submit: { onSubmit: vi.fn() } }}
        />
      ));
      submitForm(container);
      await waitFor(() =>
        expect(
          screen.getByText(/mandatory fields are not filled in: Name/),
        ).toBeInTheDocument(),
      );
      expect(
        screen
          .getByText(/mandatory fields are not filled in: Name/)
          .closest('.ds-form__actions'),
      ).toBeInTheDocument();
    });

    // The option is applied by `toFormMessages` in core, not by the service, so
    // this is the test that the wiring reaches that far.
    it("keeps a load message's markup when load.stripMarkup is off", async () => {
      const raw =
        'This record is in the <a href="sys_scope.do?sys_id=c714">app</a>.';
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          formMessages: [{ message: raw, level: 'info' }],
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => (
        <NowForm
          table="incident"
          sysId="abc123"
          messageOptions={{ load: { stripMarkup: false } }}
        />
      ));
      expect(screen.getByText(raw)).toBeInTheDocument();
    });

    it('reduces a load message to text by default', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          formMessages: [
            {
              message:
                'This record is in the <a href="sys_scope.do?sys_id=c714">app</a>.',
              level: 'info',
            },
          ],
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      expect(
        screen.getByText('This record is in the app.'),
      ).toBeInTheDocument();
    });

    it("honours a bucket's display option", async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          meta: {
            ...makeFormResult().meta,
            lastErrorMessage: 'Read failed: no access',
          },
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      const { container } = await renderLoaded(() => (
        <NowForm
          table="incident"
          sysId="abc123"
          messageOptions={{ load: { display: 'toast' } }}
        />
      ));
      const stack = placementOf('Read failed: no access');
      expect(stack).toHaveClass('ds-notification-stack--toast');
      expect(container.contains(stack)).toBe(false);
    });

    describe('onMessage', () => {
      it("suppresses the validation summary a consumer doesn't want", async () => {
        const { container } = render(() => (
          <NowForm
            schema={requiredSchema}
            data={{ name: '' }}
            onChange={vi.fn()}
            messageOptions={{
              onMessage: (e) => {
                if (e.operation === 'validate') e.preventDefault();
              },
            }}
            actions={{ submit: { onSubmit: vi.fn() } }}
          />
        ));
        submitForm(container);
        // The field error still shows — only the summary was suppressed.
        await waitFor(() =>
          expect(
            screen.getByText('This field is required'),
          ).toBeInTheDocument(),
        );
        expect(
          screen.queryByText(/mandatory fields are not filled in/),
        ).not.toBeInTheDocument();
      });

      it('retargets a single message without touching the rest', async () => {
        rejectingSave();
        const { container } = await renderLoaded(() => (
          <NowForm
            table="incident"
            sysId="abc123"
            messageOptions={{
              onMessage: (e) => {
                if (e.operation === 'save') e.setDisplay('top');
              },
            }}
          />
        ));
        submitForm(container);
        await waitFor(() =>
          expect(
            screen.getByText(
              'This change was blocked by a rule on the server.',
            ),
          ).toBeInTheDocument(),
        );
        const moved = placementOf(
          'This change was blocked by a rule on the server.',
        );
        expect(moved?.closest('.ds-form__actions')).toBeNull();
        expect(required(container, 'form').contains(moved)).toBe(true);
        // The rule's own message was not in that bucket, so it still floats.
        expect(placementOf('this claim is locked')).toHaveClass(
          'ds-notification-stack--toast',
        );
      });
    });

    describe('when the action bar is elsewhere', () => {
      /** `hideActions` with no external bar leaves nobody offering `actionbar`. */
      it('falls back into the form when no action bar is mounted', async () => {
        rejectingSave();
        const { container } = await renderLoaded(() => (
          <NowForm
            table="incident"
            sysId="abc123"
            actions={{ hideActions: true }}
          />
        ));
        submitForm(container);
        await waitFor(() =>
          expect(
            screen.getByText(
              'This change was blocked by a rule on the server.',
            ),
          ).toBeInTheDocument(),
        );
        const stack = placementOf(
          'This change was blocked by a rule on the server.',
        );
        expect(required(container, 'form').contains(stack)).toBe(true);
      });

      // The bar is a sibling of the form, so it reads the service through the
      // provider rather than through the form's own context.
      it('delivers them to an action bar mounted outside the form', async () => {
        rejectingSave();
        await renderLoaded(() => (
          <NowFormProvider>
            <header data-testid="header">
              <NowFormActions />
            </header>
            <NowForm
              table="incident"
              sysId="abc123"
              actions={{ hideActions: true }}
            />
          </NowFormProvider>
        ));
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));
        await waitFor(() =>
          expect(
            screen.getByText(
              'This change was blocked by a rule on the server.',
            ),
          ).toBeInTheDocument(),
        );
        expect(
          screen
            .getByText('This change was blocked by a rule on the server.')
            .closest("[data-testid='header']"),
        ).toBeInTheDocument();
      });
    });
  });

  describe('create mode (no sysId)', () => {
    it('renders a Create button (not Save) and no Delete', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" />);
      expect(
        screen.getByRole('button', { name: 'Create' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Save' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Delete' }),
      ).not.toBeInTheDocument();
    });

    it("loads the create layout via the '-1' sentinel", async () => {
      await renderLoaded(() => <NowForm table="incident" />);
      expect(useGlideForm).toHaveBeenCalledWith(
        'incident',
        '-1',
        undefined,
      );
    });

    it('inserts then calls onCreated with the new sysId, without reloading', async () => {
      const reload = vi.fn().mockResolvedValue(undefined);
      const submit = vi
        .fn()
        .mockResolvedValue(submitResult({ sysId: 'new99' }));
      const onCreated = vi.fn();
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload,
      });
      useGlideSubmit.mockReturnValue({
        submit,
        status: 'idle',
        error: null,
      });
      const { container } = await renderLoaded(() => (
        <NowForm table="incident" onCreated={onCreated} />
      ));
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);
      await waitFor(() => {
        expect(submit).toHaveBeenCalled();
        expect(onCreated).toHaveBeenCalledWith('new99');
      });
      expect(reload).not.toHaveBeenCalled();
    });

    /**
     * A before rule fires on insert as much as on update, so a create can also
     * come back `partial`. Create is where discarded input is least
     * recoverable — there's no saved record on screen to compare against — so
     * it has to report the same way an edit does.
     */
    it('reports the fields a rule rewrote on insert, and still hands over the sysId', async () => {
      const reload = vi.fn().mockResolvedValue(undefined);
      const submit = vi.fn().mockResolvedValue(
        submitResult({
          sysId: 'new99',
          status: 'partial',
          fieldErrors: { name: ['The server saved a different value.'] },
          fieldWriteErrors: [
            {
              field: 'name',
              message: 'The server saved a different value.',
              value: 'SET BY RULE',
              submitted: 'Ada',
            },
          ],
          serverValues: { name: 'SET BY RULE' },
        }),
      );
      const onCreated = vi.fn();
      useGlideForm.mockReturnValue({
        form: makeFormResult({ data: { name: 'Ada' } }),
        loading: false,
        error: null,
        reload,
      });
      useGlideSubmit.mockReturnValue({
        submit,
        status: 'idle',
        error: null,
      });
      const { container } = await renderLoaded(() => (
        <NowForm table="incident" onCreated={onCreated} />
      ));
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);

      await waitFor(() =>
        expect(
          screen.getByText('The server saved a different value.'),
        ).toBeInTheDocument(),
      );
      expect(
        screen.getByText(/Saved, but the server replaced what you entered for/),
      ).toBeInTheDocument();
      // The row exists: withholding its sys_id would leave the form in create
      // mode, where saving again would insert a second record.
      expect(onCreated).toHaveBeenCalledWith('new99');
      // Still no reload — the draft form is thrown away, not re-read.
      expect(reload).not.toHaveBeenCalled();
    });
  });

  describe('dirty check', () => {
    it('is dirty after an edit and clean again once save reloads the record', async () => {
      const submit = vi.fn().mockResolvedValue(submitResult());
      const reload = vi.fn().mockResolvedValue(undefined);
      useGlideForm.mockReturnValue({
        form: makeFormResult({ data: { name: 'Alice', email: '' } }),
        loading: false,
        error: null,
        reload,
      });
      useGlideSubmit.mockReturnValue({
        submit,
        status: 'idle',
        error: null,
      });
      await renderLoaded(() => (
        <NowFormProvider>
          <DirtyProbe />
          <NowForm table="incident" sysId="abc123" />
        </NowFormProvider>
      ));
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('false:');
      fireEvent.input(screen.getByTestId('field-name'), {
        target: { value: 'Bob' },
      });
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('true:name');

      // The Glide reload returns the saved value as the new baseline.
      useGlideForm.mockReturnValue({
        form: makeFormResult({ data: { name: 'Bob', email: '' } }),
        loading: false,
        error: null,
        reload,
      });
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(submit).toHaveBeenCalled());
      await waitFor(() =>
        expect(screen.getByTestId('dirty-probe')).toHaveTextContent('false:'),
      );
    });

    it('reports a field a data lookup recomputed, which bypasses setValue', async () => {
      vi.mocked(runDataLookup).mockResolvedValue([
        { name: 'priority', value: '1', displayValue: '1 - Critical' },
      ]);
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          schema: lookupSchema,
          data: { impact: '3', priority: '5' },
          dataLookupFields: priorityLookupFields,
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => (
        <NowFormProvider>
          <DirtyProbe />
          <NowForm table="incident" sysId="abc123" />
        </NowFormProvider>
      ));
      fireEvent.input(screen.getByTestId('field-impact'), {
        target: { value: '1' },
      });
      await waitFor(() =>
        expect(screen.getByTestId('dirty-probe')).toHaveTextContent(
          /^true:impact,priority$/,
        ),
      );
    });

    it('clears a recomputed field again once a later lookup lands back on the loaded value', async () => {
      vi.mocked(runDataLookup)
        .mockResolvedValueOnce([
          { name: 'priority', value: '1', displayValue: '1 - Critical' },
        ])
        .mockResolvedValueOnce([
          { name: 'priority', value: '5', displayValue: '5 - Planning' },
        ]);
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          schema: lookupSchema,
          data: { impact: '3', priority: '5' },
          dataLookupFields: priorityLookupFields,
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => (
        <NowFormProvider>
          <DirtyProbe />
          <NowForm table="incident" sysId="abc123" />
        </NowFormProvider>
      ));
      fireEvent.input(screen.getByTestId('field-impact'), {
        target: { value: '1' },
      });
      await waitFor(() =>
        expect(screen.getByTestId('dirty-probe')).toHaveTextContent(
          /^true:impact,priority$/,
        ),
      );
      // Back to the loaded impact: the lookup recomputes the loaded priority
      // too, so neither field is dirty anymore.
      fireEvent.input(screen.getByTestId('field-impact'), {
        target: { value: '3' },
      });
      await waitFor(() =>
        expect(screen.getByTestId('dirty-probe')).toHaveTextContent(/^false:$/),
      );
    });
  });

  describe('platform UI actions', () => {
    function actionsResult(
      buttons: FormActionsResult['buttons'],
    ): FormActionsResult {
      return { buttons, links: [], contextMenu: [] };
    }

    it('renders fetched platform actions and filters the platform save verb', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideActions.mockReturnValue({
        actions: actionsResult([
          {
            id: 'a2',
            name: 'Save',
            actionName: 'sysverb_update_and_stay',
            order: 0,
            formStyle: 'primary',
          },
          {
            id: 'a1',
            name: 'Resolve',
            actionName: 'resolve_incident',
            order: 100,
            formStyle: null,
          },
        ]),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      expect(
        screen.getByRole('button', { name: 'Resolve' }),
      ).toBeInTheDocument();
      // The platform's own save verb is filtered; only the built-in Save remains.
      expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
    });

    it('executes a server action then reloads the record and the action set', async () => {
      const reload = vi.fn().mockResolvedValue(undefined);
      const reloadActions = vi.fn().mockResolvedValue(undefined);
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload,
      });
      useGlideActions.mockReturnValue({
        actions: actionsResult([
          {
            id: 'a1',
            name: 'Resolve',
            actionName: 'resolve_incident',
            order: 1,
            formStyle: null,
          },
        ]),
        loading: false,
        error: null,
        reload: reloadActions,
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
      await waitFor(() => {
        expect(vi.mocked(executeFormAction)).toHaveBeenCalledWith(
          expect.objectContaining({
            actionId: 'a1',
            table: 'incident',
            sysId: 'abc123',
          }),
        );
        expect(reload).toHaveBeenCalled();
        expect(reloadActions).toHaveBeenCalled();
      });
    });

    it('leaves fields without a widget out of a server action', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          schema: unsavedSchema,
          data: { name: 'Lab', watchers: '6816f79c,3d826bf0' },
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideActions.mockReturnValue({
        actions: actionsResult([
          {
            id: 'a1',
            name: 'Resolve',
            actionName: 'resolve_incident',
            order: 1,
            formStyle: null,
          },
        ]),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
      await waitFor(() =>
        expect(vi.mocked(executeFormAction)).toHaveBeenCalledWith(
          expect.objectContaining({
            fields: [{ name: 'name', value: 'Lab', displayValue: 'Lab' }],
          }),
        ),
      );
    });

    async function renderCreateWithAction(
      // `messages` is upstream's (@servicenow/ui-sdk 1.0.1); the SDK this library is on has no such field yet.
      result: Awaited<ReturnType<typeof executeFormAction>> & { messages?: unknown[] },
    ) {
      const reload = vi.fn().mockResolvedValue(undefined);
      const onCreated = vi.fn();
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload,
      });
      useGlideActions.mockReturnValue({
        actions: actionsResult([
          {
            id: 'a1',
            name: 'Assign to me',
            actionName: 'assign_to_me',
            order: 1,
            formStyle: null,
          },
        ]),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      vi.mocked(executeFormAction).mockResolvedValueOnce(result);
      await renderLoaded(() => <NowForm table="incident" sysId="-1" onCreated={onCreated} />);
      fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
      return { reload, onCreated };
    }

    it('hands over the new sys_id when an action on a create form inserts', async () => {
      const { reload, onCreated } = await renderCreateWithAction({
        operation: 'insert',
        record: { sys_id: 'new123', table: 'incident' },
        messages: [],
      });
      await waitFor(() => expect(onCreated).toHaveBeenCalledWith('new123'));
      expect(onCreated).toHaveBeenCalledTimes(1);
      expect(reload).not.toHaveBeenCalled();
    });

    it("reloads the draft when an action on a create form doesn't insert", async () => {
      const { reload, onCreated } = await renderCreateWithAction({
        record: { sys_id: 'new123', table: 'incident' },
        messages: [],
      });
      await waitFor(() => expect(reload).toHaveBeenCalled());
      expect(onCreated).not.toHaveBeenCalled();
    });

    async function renderEditWithAssignToMe() {
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      useGlideActions.mockReturnValue({
        actions: actionsResult([
          {
            id: 'a1',
            name: 'Assign to me',
            actionName: 'ws_assign_incident_to_me',
            order: 1,
            formStyle: null,
          },
        ]),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);
      fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
    }

    // Upstream shows the messages a UI action's run returns (`result.messages`, new in @servicenow/ui-sdk 1.0.1);
    // ours, on SDK 1.0.0 whose result has no such field, shows nothing for a run that did not throw.
    it.fails("shows the message an action's script pushed while refusing", async () => {
      vi.mocked(executeFormAction).mockResolvedValueOnce({
        record: { sys_id: 'abc123', table: 'incident' },
        messages: [
          {
            level: 'negative',
            message: 'Select one group as Assignment group',
          },
        ],
      } as never);
      await renderEditWithAssignToMe();
      await waitFor(() =>
        expect(
          screen.getByText('Select one group as Assignment group'),
        ).toBeInTheDocument(),
      );
    });

    it('shows the messages that come with a failed action', async () => {
      vi.mocked(executeFormAction).mockRejectedValueOnce(
        new GlideWriteFailure({
          kind: 'unknown',
          message: '[ui] Invalid update',
          serverMessages: [{ level: 'negative', message: 'Add close notes' }],
          cause: null,
        }),
      );
      await renderEditWithAssignToMe();
      await waitFor(() =>
        expect(screen.getByText('Add close notes')).toBeInTheDocument(),
      );
    });

    it('skips fetching platform actions when hidePlatformActions is set', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult(),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" hidePlatformActions />);
      // Upstream's hook is always called, with `enabled: false`; ours makes no call at all.
      expect(useGlideActions).not.toHaveBeenCalled();
    });

    it('also hides actions that rode along with the combined form response when hidePlatformActions is set', async () => {
      useGlideForm.mockReturnValue({
        form: makeFormResult({
          actions: actionsResult([
            {
              id: 'a1',
              name: 'Resolve',
              actionName: 'resolve_incident',
              order: 1,
              formStyle: null,
            },
          ]),
        }),
        loading: false,
        error: null,
        reload: vi.fn().mockResolvedValue(undefined),
      });
      await renderLoaded(() => <NowForm table="incident" sysId="abc123" hidePlatformActions />);
      expect(
        screen.queryByRole('button', { name: 'Resolve' }),
      ).not.toBeInTheDocument();
    });
  });
});
