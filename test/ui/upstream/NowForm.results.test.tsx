/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowForm.test.tsx
 * at 201bb4d: the describes "NowForm — onSuccess", "NowForm — onError", "NowForm — widgetMap" and "NowForm — allowDangerousMarkup".
 * See ./README.md.
 *
 * Changed for Solid: as NowForm.test.tsx and NowForm.table.test.tsx list
 * (the confirm dialog's button is found by its text). The two
 * `allowDangerousMarkup` tests that are not about its console warning call
 * `expectConsole()`, since the warning is logged in them too.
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
  GlideWriteFailure,
  type WidgetContext,
} from '@servicenow/ui-sdk';
import { resolveWidget } from '../../../src/ui/unstyled/form/widgets';
import { NowField } from '../../../src/ui/unstyled/NowField';
import { NowForm } from '../../../src/ui/unstyled/NowForm';
import {
  dialogButton,
  fireEvent,
  makeFormResult,
  renderLoaded,
  required,
  settle,
  simpleSchema,
  submitForm,
  submitResult,
  textWidget,
  useGlideDelete,
  useGlideForm,
  useGlideSubmit,
  wireHooks,
} from './NowForm.helpers';

beforeEach(() => {
  vi.mocked(resolveWidget).mockReset().mockReturnValue(textWidget);
  wireHooks(sdk);
});

/* ─── onSuccess / onError ─── */

describe('NowForm — onSuccess', () => {
  it('fires with operation:"submit" after a successful onSubmit', async () => {
    const onSuccess = vi.fn();
    const { container } = render(() => (
      <NowForm
        schema={simpleSchema}
        data={{ name: 'Ada', email: '' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit: vi.fn() }, onSuccess }}
      />
    ));
    submitForm(container);
    await waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ operation: 'submit' }),
      ),
    );
  });

  it('does not fire when onSubmit calls preventDefault, in schema mode too', async () => {
    const onSuccess = vi.fn();
    const onSubmit = vi.fn((e: { preventDefault: () => void }) =>
      e.preventDefault(),
    );
    const { container } = render(() => (
      <NowForm
        schema={simpleSchema}
        data={{ name: 'Ada', email: '' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit }, onSuccess }}
      />
    ));
    submitForm(container);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    await settle();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('does not fire when validation blocks the submit', async () => {
    const onSuccess = vi.fn();
    const onSubmit = vi.fn();
    const requiredSchema = {
      type: 'object' as const,
      required: ['name'],
      properties: { name: { type: 'string' as const, title: 'Name' } },
    };
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: '' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit }, onSuccess }}
      />
    ));
    submitForm(container);
    await waitFor(() =>
      expect(screen.getByText('This field is required')).toBeInTheDocument(),
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('does not fire when onSubmit throws', async () => {
    const onSuccess = vi.fn();
    const onSubmit = vi.fn().mockRejectedValue(new Error('boom'));
    const { container } = render(() => (
      <NowForm
        schema={simpleSchema}
        data={{ name: 'Ada', email: '' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit }, onSuccess }}
      />
    ));
    submitForm(container);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('fires with operation:"submit" after the auto-wired Glide save resolves, with no onSubmit needed', async () => {
    const onSuccess = vi.fn();
    const submit = vi.fn().mockResolvedValue(submitResult());
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada', email: '' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = await renderLoaded(() => (
      <NowForm table="incident" sysId="abc123" actions={{ onSuccess }} />
    ));
    submitForm(container);
    await waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ operation: 'submit' }),
      ),
    );
  });

  it("suppresses the default 'replaced fields' caution banner when preventDefault is called", async () => {
    const submit = vi.fn().mockResolvedValue(
      submitResult({
        status: 'partial',
        fieldWriteErrors: [
          { field: 'name', message: 'replaced', value: 'Bob' },
        ],
      }),
    );
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const onSuccess = vi.fn(
      (e: { operation: string; preventDefault: () => void }) => {
        e.preventDefault();
      },
    );
    const { container } = await renderLoaded(() => (
      <NowForm table="incident" sysId="abc123" actions={{ onSuccess }} />
    ));
    submitForm(container);
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(screen.queryByText(/the server replaced/i)).not.toBeInTheDocument();
  });

  it("still shows the default 'replaced fields' caution banner when onSuccess itself throws", async () => {
    const errorSpy = expectConsole().error;
    const submit = vi.fn().mockResolvedValue(
      submitResult({
        status: 'partial',
        fieldWriteErrors: [
          { field: 'name', message: 'replaced', value: 'Bob' },
        ],
      }),
    );
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = await renderLoaded(() => (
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
    submitForm(container);
    await waitFor(() =>
      expect(screen.getByText(/the server replaced/i)).toBeInTheDocument(),
    );
    expect(errorSpy).toHaveBeenCalled();
  });

  it('does not report a submit failure when onSuccess itself throws (the save already succeeded)', async () => {
    const errorSpy = expectConsole().error;
    const submit = vi.fn().mockResolvedValue(submitResult());
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const onError = vi.fn();
    const { container } = await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{
          onSuccess: () => {
            throw new Error('boom in onSuccess');
          },
          onError,
        }}
      />
    ));
    submitForm(container);
    await waitFor(() => expect(submit).toHaveBeenCalled());
    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    // The throw is a bug in the consumer's callback, not a failed save — it
    // must not be re-reported through onError or the negative save banner.
    expect(onError).not.toHaveBeenCalled();
  });
});

describe('NowForm — onError', () => {
  it('fires with operation:"submit" and the normalized error when the default save fails', async () => {
    const onError = vi.fn();
    const submit = vi.fn().mockRejectedValue(
      new GlideWriteFailure({
        kind: 'business-rule-abort',
        message: 'This change was blocked by a rule on the server.',
        status: 403,
        cause: new Error('boom'),
      }),
    );
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = await renderLoaded(() => (
      <NowForm table="incident" sysId="abc123" actions={{ onError }} />
    ));
    submitForm(container);
    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          operation: 'submit',
          error: expect.objectContaining({
            message: 'This change was blocked by a rule on the server.',
          }),
        }),
      ),
    );
  });

  it('suppresses the default negative banner when preventDefault is called', async () => {
    const submit = vi.fn().mockRejectedValue(
      new GlideWriteFailure({
        kind: 'business-rule-abort',
        message: 'This change was blocked by a rule on the server.',
        status: 403,
        cause: new Error('boom'),
      }),
    );
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const onError = vi.fn(
      (e: { operation: string; preventDefault: () => void }) => {
        e.preventDefault();
      },
    );
    const { container } = await renderLoaded(() => (
      <NowForm table="incident" sysId="abc123" actions={{ onError }} />
    ));
    submitForm(container);
    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(
      screen.queryByText('This change was blocked by a rule on the server.'),
    ).not.toBeInTheDocument();
  });

  it('still shows the default negative banner when onError itself throws', async () => {
    const errorSpy = expectConsole().error;
    const submit = vi.fn().mockRejectedValue(
      new GlideWriteFailure({
        kind: 'business-rule-abort',
        message: 'This change was blocked by a rule on the server.',
        status: 403,
        cause: new Error('boom'),
      }),
    );
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({ data: { name: 'Ada' } }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{
          onError: () => {
            throw new Error('boom in onError');
          },
        }}
      />
    ));
    submitForm(container);
    await waitFor(() =>
      expect(
        screen.getByText('This change was blocked by a rule on the server.'),
      ).toBeInTheDocument(),
    );
    expect(errorSpy).toHaveBeenCalled();
  });

  it('fires with operation:"delete" when the default delete fails', async () => {
    const onError = vi.fn();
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
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" actions={{ onError }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(dialogButton(dialog, 'Delete'));
    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ operation: 'delete' }),
      ),
    );
  });

  it('does not report a delete failure when onSuccess itself throws (the delete already succeeded)', async () => {
    const errorSpy = expectConsole().error;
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
    const onError = vi.fn();
    await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{
          onSuccess: () => {
            throw new Error('boom in onSuccess');
          },
          onError,
        }}
      />
    ));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(dialogButton(dialog, 'Delete'));
    await waitFor(() => expect(remove).toHaveBeenCalled());
    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    expect(onError).not.toHaveBeenCalled();
  });

  it('still shows the default negative banner for a failed delete when onError itself throws', async () => {
    const errorSpy = expectConsole().error;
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
    await renderLoaded(() => (
      <NowForm
        table="incident"
        sysId="abc123"
        actions={{
          onError: () => {
            throw new Error('boom in onError');
          },
        }}
      />
    ));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(dialogButton(dialog, 'Delete'));
    await waitFor(() =>
      expect(
        screen.getByText('This change was blocked by a rule on the server.'),
      ).toBeInTheDocument(),
    );
    expect(errorSpy).toHaveBeenCalled();
  });
});

/* ─── widgetMap ─── */

describe('NowForm — widgetMap', () => {
  it("uses widgetMap by schema type instead of the built-ins when the field's type matches", () => {
    const customWidget = (ctx: WidgetContext) => (
      <div data-testid={`custom-${ctx.name}`} />
    );
    const schema = {
      type: 'object' as const,
      properties: { active: { type: 'boolean' as const, title: 'Active' } },
    };
    render(() => <NowForm schema={schema} widgetMap={{ boolean: customWidget }} />);
    expect(screen.getByTestId('custom-active')).toBeInTheDocument();
    expect(vi.mocked(resolveWidget)).not.toHaveBeenCalled();
  });

  it('prefers a format match over a type match when both are present', () => {
    const byFormat = (ctx: WidgetContext) => (
      <div data-testid={`format-${ctx.name}`} />
    );
    const byType = (ctx: WidgetContext) => (
      <div data-testid={`type-${ctx.name}`} />
    );
    const schema = {
      type: 'object' as const,
      properties: {
        start: { type: 'string' as const, format: 'date', title: 'Start' },
      },
    };
    render(() => (
      <NowForm
        schema={schema}
        widgetMap={{ date: byFormat, string: byType }}
      />
    ));
    expect(screen.getByTestId('format-start')).toBeInTheDocument();
    expect(screen.queryByTestId('type-start')).not.toBeInTheDocument();
  });

  it('falls back to the built-ins when no widgetMap entry matches the field', () => {
    const schema = {
      type: 'object' as const,
      properties: { name: { type: 'string' as const, title: 'Name' } },
    };
    render(() => <NowForm schema={schema} widgetMap={{ boolean: () => null }} />);
    expect(screen.getByTestId('field-name')).toBeInTheDocument();
  });

  it('still lets a <NowField render> override win over widgetMap', () => {
    const schema = {
      type: 'object' as const,
      properties: { name: { type: 'string' as const, title: 'Name' } },
    };
    render(() => (
      <NowForm
        schema={schema}
        selective
        widgetMap={{ string: () => <div data-testid="mapped" /> }}
      >
        <NowField name="name" render={() => <div data-testid="rendered" />} />
      </NowForm>
    ));
    expect(screen.getByTestId('rendered')).toBeInTheDocument();
    expect(screen.queryByTestId('mapped')).not.toBeInTheDocument();
  });

  it('lets an explicit <NowField widget> win over a matching widgetMap entry', () => {
    const mapped = () => <div data-testid="mapped" />;
    render(() => (
      <NowForm schema={simpleSchema} selective widgetMap={{ string: mapped }}>
        <NowField name="name" widget="textarea" />
      </NowForm>
    ));
    expect(screen.queryByTestId('mapped')).not.toBeInTheDocument();
    expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ 'ui:widget': 'textarea' }),
    );
  });

  it("looks up a field's ui:widget name in widgetMap", () => {
    const rating = (ctx: WidgetContext) => (
      <div data-testid={`rating-${ctx.name}`} />
    );
    render(() => (
      <NowForm
        schema={simpleSchema}
        selective
        widgetMap={{ rating, string: () => <div data-testid="mapped" /> }}
      >
        <NowField name="name" widget="rating" />
      </NowForm>
    ));
    expect(screen.getByTestId('rating-name')).toBeInTheDocument();
    expect(screen.queryByTestId('mapped')).not.toBeInTheDocument();
    expect(vi.mocked(resolveWidget)).not.toHaveBeenCalled();
  });

  it.each([
    'toString',
    '__proto__',
    'constructor',
  ])('ignores inherited Object.prototype keys like %s', (name) => {
    const rating = () => <div data-testid="rating" />;
    render(() => (
      <NowForm schema={simpleSchema} selective widgetMap={{ rating }}>
        <NowField name="name" widget={name} />
      </NowForm>
    ));
    expect(screen.getByTestId('field-name')).toBeInTheDocument();
    expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ 'ui:widget': name }),
    );
  });
});

/* ─── allowDangerousMarkup ─── */

describe('NowForm — allowDangerousMarkup', () => {
  it("keeps a rule's markup characters verbatim when set", async () => {
    expectConsole(); // the warning the last test here is about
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
    await renderLoaded(() => <NowForm table="incident" sysId="abc123" allowDangerousMarkup />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(dialogButton(dialog, 'Delete'));
    await waitFor(() =>
      expect(screen.getByText('<b>Linked</b> tasks')).toBeInTheDocument(),
    );
  });

  it('lets an explicit messageOptions.session.stripMarkup win over allowDangerousMarkup', async () => {
    expectConsole(); // the warning the last test here is about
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
        allowDangerousMarkup
        messageOptions={{ session: { stripMarkup: true } }}
      />
    ));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(dialogButton(dialog, 'Delete'));
    await waitFor(() =>
      expect(screen.getByText('Linked tasks')).toBeInTheDocument(),
    );
  });

  it('logs a console warning once when enabled', () => {
    const warn = expectConsole().warn;
    render(() => <NowForm schema={simpleSchema} allowDangerousMarkup />);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('allowDangerousMarkup'),
    );
  });
});
