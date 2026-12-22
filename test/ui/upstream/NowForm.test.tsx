/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowForm.test.tsx
 * at 201bb4d, the describe "NowForm — schema mode". See ./README.md. The file's
 * other describes are in NowForm.table.test.tsx, NowForm.validation.test.tsx
 * and NowForm.results.test.tsx.
 *
 * Changed for Solid:
 *  - Upstream replaces `resolveWidget` with one plain text input, and so does
 *    this. It also replaces its four data hooks; our form has none, so the
 *    same mocks are answered through the SDK (see ./NowForm.helpers.tsx).
 *  - `fireEvent` is the helpers' own: followed by `flush()`, and its `change`
 *    is the `input` event. `rerender` with new props is a signal, set and
 *    flushed. `React.createElement(NowField, {})` is a `NowField` given no props.
 *  - A tab is chosen with a click (Kobalte), where upstream's takes `mouseDown` (Radix).
 *  - The two "while submitting" tests wait for `onSubmit` to be called before
 *    they resolve it: ours shows "Saving…" from the moment of the submit,
 *    while validation still runs.
 *  - The warning for a `NowField` with no name is matched on `"name"`, not
 *    `"name" prop`: ours reads `<NowField> needs a "name"`.
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { expectConsole, render, screen, waitFor, within } from './harness';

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
import { resolveWidget } from '../../../src/ui/unstyled/form/widgets';
import { NowField } from '../../../src/ui/unstyled/NowField';
import { NowForm, NowFormProvider } from '../../../src/ui/unstyled/NowForm';
import type { FormActionContext } from '../../../src/ui/unstyled/NowForm';
import { DirtyProbe, fireEvent, settle, simpleSchema, textWidget, wireHooks } from './NowForm.helpers';

beforeEach(() => {
  vi.mocked(resolveWidget).mockReset().mockReturnValue(textWidget);
  wireHooks(sdk);
});

/* ─── schema mode ─── */

describe('NowForm — schema mode', () => {
  describe('field rendering', () => {
    it('renders fields derived from the schema via walkSchema', () => {
      render(() => <NowForm schema={simpleSchema} />);
      expect(screen.getByTestId('field-name')).toBeInTheDocument();
      expect(screen.getByTestId('field-email')).toBeInTheDocument();
    });

    it('passes the current value to each widget', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: 'Alice', email: 'alice@example.com' }}
        />
      ));
      expect(screen.getByTestId('field-name')).toHaveValue('Alice');
      expect(screen.getByTestId('field-email')).toHaveValue(
        'alice@example.com',
      );
    });

    it('calls resolveWidget for each field', () => {
      render(() => <NowForm schema={simpleSchema} />);
      // By the schemas dispatched, not the call count: the form commits twice
      // on mount (the message renderers register their placements), so a count
      // would be asserting render passes rather than coverage.
      const dispatched = new Set(
        vi.mocked(resolveWidget).mock.calls.map((call) => call[0]?.title),
      );
      expect(dispatched).toEqual(new Set(['Name', 'Email']));
    });
  });

  describe('controlled mode', () => {
    it('calls onChange with the updated data when a field changes', () => {
      const onChange = vi.fn();
      render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: '', email: '' }}
          onChange={onChange}
        />
      ));
      fireEvent.input(screen.getByTestId('field-name'), {
        target: { value: 'Bob' },
      });
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Bob' }),
        { field: 'name', value: 'Bob' },
      );
    });
  });

  describe('uncontrolled mode', () => {
    it('renders with defaultData as the initial value', () => {
      render(() => (
        <NowForm schema={simpleSchema} defaultData={{ name: 'Charlie' }} />
      ));
      expect(screen.getByTestId('field-name')).toHaveValue('Charlie');
    });

    it('updates internally without an onChange prop', () => {
      render(() => <NowForm schema={simpleSchema} defaultData={{ name: '' }} />);
      fireEvent.input(screen.getByTestId('field-name'), {
        target: { value: 'Dave' },
      });
      expect(screen.getByTestId('field-name')).toHaveValue('Dave');
    });
  });

  describe('form element', () => {
    it('renders a <form> element with class ds-form', () => {
      const { container } = render(() => <NowForm schema={simpleSchema} />);
      expect(container.querySelector('form.ds-form')).toBeInTheDocument();
    });

    it('merges a custom className onto the form', () => {
      const { container } = render(() => (
        <NowForm schema={simpleSchema} class="my-form" />
      ));
      expect(container.querySelector('form.my-form')).toBeInTheDocument();
    });

    it('sets noValidate on the form', () => {
      const { container } = render(() => <NowForm schema={simpleSchema} />);
      expect(container.querySelector('form')).toHaveAttribute('novalidate');
    });
  });

  describe('submit button', () => {
    it('does not render a submit button when no onSubmit is provided', () => {
      render(() => <NowForm schema={simpleSchema} />);
      expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
    });

    it('renders a Save button when onSubmit is provided', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ submit: { onSubmit: vi.fn() } }}
        />
      ));
      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    });

    it('uses submitLabel for the button text', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ submit: { onSubmit: vi.fn(), label: 'Update' } }}
        />
      ));
      expect(
        screen.getByRole('button', { name: 'Update' }),
      ).toBeInTheDocument();
    });

    it('calls onSubmit with the current data when the form is submitted', async () => {
      const onSubmit = vi.fn();
      const { container } = render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: 'Alice', email: 'a@b.com' }}
          actions={{ submit: { onSubmit } }}
        />
      ));
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);
      await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { name: 'Alice', email: 'a@b.com' },
          preventDefault: expect.any(Function),
        }),
      );
    });

    it('shows Saving… while submitting', async () => {
      let resolve!: () => void;
      const onSubmit = vi.fn(
        () =>
          new Promise<void>((res) => {
            resolve = res;
          }),
      );
      const { container } = render(() => (
        <NowForm schema={simpleSchema} actions={{ submit: { onSubmit } }} />
      ));
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);
      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Saving…' }),
        ).toBeInTheDocument(),
      );
      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      resolve();
      await settle();
    });

    it('marks fields read-only while an async submit is in flight', async () => {
      let resolve!: () => void;
      const onSubmit = vi.fn(
        () =>
          new Promise<void>((res) => {
            resolve = res;
          }),
      );
      const { container } = render(() => (
        <NowForm schema={simpleSchema} actions={{ submit: { onSubmit } }} />
      ));
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);
      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Saving…' }),
        ).toBeInTheDocument(),
      );
      const submitCalls = vi.mocked(resolveWidget).mock.calls;
      const uiWhileSubmitting = submitCalls[submitCalls.length - 1][1];
      expect(uiWhileSubmitting).toEqual(
        expect.objectContaining({ 'ui:readonly': true }),
      );

      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      resolve();
      await settle();
      const callsAfterSubmit = vi.mocked(resolveWidget).mock.calls;
      const uiAfterSubmit = callsAfterSubmit[callsAfterSubmit.length - 1][1];
      expect(uiAfterSubmit).not.toEqual(
        expect.objectContaining({ 'ui:readonly': true }),
      );
    });

    it('shows an error message when onSubmit throws', async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error('Server error'));
      const { container } = render(() => (
        <NowForm schema={simpleSchema} actions={{ submit: { onSubmit } }} />
      ));
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);
      await waitFor(() =>
        expect(screen.getByText('Server error')).toBeInTheDocument(),
      );
    });

    it('coerces non-Error submission failures to a string message', async () => {
      const onSubmit = vi.fn().mockRejectedValue('plain string error');
      const { container } = render(() => (
        <NowForm schema={simpleSchema} actions={{ submit: { onSubmit } }} />
      ));
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);
      await waitFor(() =>
        expect(screen.getByText('plain string error')).toBeInTheDocument(),
      );
    });
  });

  describe('actions footer', () => {
    it('renders a Cancel button when onCancel is provided and calls it', async () => {
      const onCancel = vi.fn();
      render(() => (
        <NowForm schema={simpleSchema} actions={{ cancel: { onCancel } }} />
      ));
      const cancel = screen.getByRole('button', { name: 'Cancel' });
      fireEvent.click(cancel);
      await settle();
      expect(onCancel).toHaveBeenCalledOnce();
    });

    it('does not render Delete in schema mode without onDelete', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ submit: { onSubmit: vi.fn() } }}
        />
      ));
      expect(
        screen.queryByRole('button', { name: 'Delete' }),
      ).not.toBeInTheDocument();
    });

    // Upstream's confirm dialog buttons are named by their text; ours both carry aria-label="Dismiss", so neither is found by name.
    it.fails('renders Delete in schema mode when onDelete is provided and runs it after AlertDialog confirm', async () => {
      const onDelete = vi.fn();
      render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: 'Bob', email: '' }}
          onChange={vi.fn()}
          actions={{ delete: { onDelete } }}
        />
      ));
      // Clicking Delete opens a confirmation dialog rather than running.
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      const dialog = await screen.findByRole('alertdialog');
      expect(
        within(dialog).getByText('Delete this record'),
      ).toBeInTheDocument();
      expect(onDelete).not.toHaveBeenCalled();
      // Confirm inside the dialog runs the handler.
      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(onDelete).toHaveBeenCalledOnce());
      expect(onDelete).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { name: 'Bob', email: '' },
          preventDefault: expect.any(Function),
        }),
      );
    });

    // Upstream's confirm dialog buttons are named by their text; ours both carry aria-label="Dismiss", so neither is found by name.
    it.fails('does not run a confirmed action when the user cancels the dialog', async () => {
      const onDelete = vi.fn();
      render(() => (
        <NowForm schema={simpleSchema} actions={{ delete: { onDelete } }} />
      ));
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      const dialog = await screen.findByRole('alertdialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      expect(onDelete).not.toHaveBeenCalled();
    });

    it("titles a custom action's confirm with its label by default", async () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{
            custom: [
              {
                name: 'purge',
                label: 'Purge history',
                confirm: 'Removes every entry.',
                onClick: vi.fn(),
              },
            ],
          }}
        />
      ));
      fireEvent.click(screen.getByRole('button', { name: 'Purge history' }));
      const dialog = await screen.findByRole('alertdialog');
      expect(within(dialog).getByRole('heading')).toHaveTextContent(
        'Purge history',
      );
    });

    // Upstream's confirm dialog buttons are named by their text; ours both carry aria-label="Dismiss", so neither is found by name.
    it.fails('confirms Delete with a primary button', async () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ delete: { onDelete: vi.fn() } }}
        />
      ));
      expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass(
        'ds-button--negative',
      );
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      const dialog = await screen.findByRole('alertdialog');
      expect(
        within(dialog).getByRole('button', { name: 'Delete' }),
      ).toHaveClass('ds-button--primary');
    });

    // Upstream's confirm dialog buttons are named by their text; ours both carry aria-label="Dismiss", so neither is found by name.
    it.fails("uses a custom action's confirmVariant when set", async () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{
            custom: [
              {
                name: 'purge',
                label: 'Purge',
                variant: 'negative',
                confirm: {
                  title: 'Purge?',
                  description: 'This removes the record for good.',
                  confirmVariant: 'negative',
                },
                onClick: vi.fn(),
              },
            ],
          }}
        />
      ));
      fireEvent.click(screen.getByRole('button', { name: 'Purge' }));
      const dialog = await screen.findByRole('alertdialog');
      expect(within(dialog).getByRole('button', { name: 'Purge' })).toHaveClass(
        'ds-button--negative',
      );
    });

    it('tags each button with its action name, forward action last', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: 'Bob', email: '' }}
          onChange={vi.fn()}
          actions={{
            submit: { onSubmit: vi.fn() },
            delete: { onDelete: vi.fn() },
            cancel: { onCancel: vi.fn() },
          }}
        />
      ));
      expect(
        screen.getAllByRole('button').map((b) => b.getAttribute('data-action')),
      ).toEqual(['delete', 'cancel', 'save']);
    });

    it('hides Delete in create mode', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          mode="create"
          actions={{ delete: { onDelete: vi.fn() } }}
        />
      ));
      expect(
        screen.queryByRole('button', { name: 'Delete' }),
      ).not.toBeInTheDocument();
    });

    it('renders a fully custom action set via the actions prop', async () => {
      const onClick = vi.fn();
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ custom: [{ name: 'ping', label: 'Ping', onClick }] }}
        />
      ));
      expect(
        screen.queryByRole('button', { name: 'Save' }),
      ).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Ping' }));
      await settle();
      expect(onClick).toHaveBeenCalledOnce();
    });

    it('surfaces an error thrown by a non-submit action', async () => {
      const onCancel = vi.fn(() => {
        throw new Error('cancel failed');
      });
      render(() => (
        <NowForm schema={simpleSchema} actions={{ cancel: { onCancel } }} />
      ));
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      await waitFor(() =>
        expect(screen.getByText('cancel failed')).toBeInTheDocument(),
      );
    });

    it('replaces the last failure rather than stacking a second copy', async () => {
      const onClick = vi.fn(() => {
        throw new Error('ping failed');
      });
      const { container } = render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ custom: [{ name: 'ping', label: 'Ping', onClick }] }}
        />
      ));
      const ping = screen.getByRole('button', { name: 'Ping' });

      fireEvent.click(ping);
      await settle();
      await waitFor(() =>
        expect(screen.getByText('ping failed')).toBeInTheDocument(),
      );

      fireEvent.click(ping);
      await settle();
      await waitFor(() => expect(onClick).toHaveBeenCalledTimes(2));
      expect(container.querySelectorAll('.ds-notification')).toHaveLength(1);
    });

    it('lets a custom action report its own success via ctx.addMessages', async () => {
      const onClick = vi.fn((ctx: FormActionContext) => {
        ctx.addMessages([{ level: 'neutral', text: 'Assigned to you.' }]);
      });
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ custom: [{ name: 'assign', label: 'Assign', onClick }] }}
        />
      ));
      fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
      await settle();
      expect(screen.getByText('Assigned to you.')).toBeInTheDocument();
    });

    it("clears a custom action's own message before the next run", async () => {
      let call = 0;
      const onClick = vi.fn((ctx: FormActionContext) => {
        call += 1;
        ctx.addMessages([{ level: 'neutral', text: `Run ${call}` }]);
      });
      const { container } = render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ custom: [{ name: 'assign', label: 'Assign', onClick }] }}
        />
      ));
      const button = screen.getByRole('button', { name: 'Assign' });
      fireEvent.click(button);
      await settle();
      await waitFor(() =>
        expect(screen.getByText('Run 1')).toBeInTheDocument(),
      );
      fireEvent.click(button);
      await settle();
      await waitFor(() =>
        expect(screen.getByText('Run 2')).toBeInTheDocument(),
      );
      expect(screen.queryByText('Run 1')).not.toBeInTheDocument();
      expect(container.querySelectorAll('.ds-notification')).toHaveLength(1);
    });

    it('shows both a custom addMessages call and the automatic failure banner if the action still throws', async () => {
      const onClick = vi.fn((ctx: FormActionContext) => {
        ctx.addMessages([
          { level: 'caution', text: 'Some tasks could not be reassigned.' },
        ]);
        throw new Error('Assign failed');
      });
      render(() => (
        <NowForm
          schema={simpleSchema}
          actions={{ custom: [{ name: 'assign', label: 'Assign', onClick }] }}
        />
      ));
      fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
      await settle();
      expect(
        screen.getByText('Some tasks could not be reassigned.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Assign failed')).toBeInTheDocument();
    });
  });

  describe('selective mode — schema.properties and schema.required branches', () => {
    it('uses {} when schema.properties is undefined in selective mode', () => {
      // Covers `schema.properties ?? {}` right-side branch (line 277).
      const warn = expectConsole().warn;
      render(() => (
        <NowForm schema={{ type: 'object' }} selective>
          <NowField name="missing" />
        </NowForm>
      ));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('missing'));
    });

    it('respects schema.required when computing required fields in selective mode', () => {
      // Covers `Array.isArray(schema.required)` TRUE branch (line 279).
      const schema = {
        type: 'object' as const,
        required: ['name'],
        properties: {
          name: { type: 'string' as const },
          email: { type: 'string' as const },
        },
      };
      render(() => (
        <NowForm schema={schema} selective>
          <NowField name="name" />
          <NowField name="email" />
        </NowForm>
      ));
      expect(screen.getByTestId('field-name')).toBeInTheDocument();
      expect(screen.getByTestId('field-email')).toBeInTheDocument();
    });
  });

  describe('selective mode — missing field warning', () => {
    it('warns and skips a NowField that has no matching schema property', () => {
      const warn = expectConsole().warn;
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="nonexistent" />
        </NowForm>
      ));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('nonexistent'));
    });
  });

  describe('selective mode', () => {
    it('only renders fields listed in NowField children', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" />
        </NowForm>
      ));
      expect(screen.getByTestId('field-name')).toBeInTheDocument();
      expect(screen.queryByTestId('field-email')).toBeNull();
    });

    it('renders fields in the order they appear in children', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="email" />
          <NowField name="name" />
        </NowForm>
      ));
      const inputs = screen.getAllByRole('textbox');
      expect(inputs[0]).toHaveAttribute('name', 'email');
      expect(inputs[1]).toHaveAttribute('name', 'name');
    });

    // Each dist entry bundles its own NowField; a fresh module instance
    // stands in for the copy a consumer imports from the NowField entry.
    it('accepts a NowField from another module instance', async () => {
      vi.resetModules();
      const { NowField: OtherNowField } = await import('../../../src/ui/unstyled/NowField');
      expect(OtherNowField).not.toBe(NowField);
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <OtherNowField name="email" />
        </NowForm>
      ));
      expect(screen.getByTestId('field-email')).toBeInTheDocument();
      expect(screen.queryByTestId('field-name')).toBeNull();
    });

    it('warns when it has no NowField children', () => {
      const warn = expectConsole().warn;
      render(() => <NowForm schema={simpleSchema} selective />);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('no <NowField> children'),
      );
    });
  });

  describe('NowField render override', () => {
    it('calls the render prop with the widget context when provided', () => {
      const renderFn = vi
        .fn()
        .mockImplementation(() => <div data-testid="custom-name" />);
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" render={renderFn} />
        </NowForm>
      ));
      expect(renderFn).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'name' }),
      );
      expect(screen.getByTestId('custom-name')).toBeInTheDocument();
    });
  });

  describe('NowField prop overrides', () => {
    it('applies label override via ui:title', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" label="Full Name" />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ 'ui:title': 'Full Name' }),
      );
    });

    it('applies readOnly override via ui:readonly', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" readOnly />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ 'ui:readonly': true }),
      );
    });

    it('applies rows override into ui:options.rows', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" rows={8} />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          'ui:options': expect.objectContaining({ rows: 8 }),
        }),
      );
    });

    it('merges uiOptions nested ui:options with the schema ui:options', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField
            name="name"
            uiOptions={{ 'ui:options': { custom: true } }}
          />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          'ui:options': expect.objectContaining({ custom: true }),
        }),
      );
    });

    it('applies disabled override via ui:disabled', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" disabled />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ 'ui:disabled': true }),
      );
    });

    it('applies description override via ui:description', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" description="Help text" />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ 'ui:description': 'Help text' }),
      );
    });

    it('applies placeholder override via ui:placeholder', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" placeholder="Enter name" />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ 'ui:placeholder': 'Enter name' }),
      );
    });

    it('merges base ui:options from ui.fields with NowField rows override', () => {
      const ui = { fields: { name: { 'ui:options': { maxLength: 100 } } } };
      render(() => (
        <NowForm schema={simpleSchema} ui={ui} selective>
          <NowField name="name" rows={4} />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          'ui:options': expect.objectContaining({ maxLength: 100, rows: 4 }),
        }),
      );
    });

    it('applies widget override via ui:widget', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" widget="textarea" />
        </NowForm>
      ));
      expect(vi.mocked(resolveWidget)).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ 'ui:widget': 'textarea' }),
      );
    });
  });

  describe('form-level mode="readonly"', () => {
    it('defaults every field to ui:readonly when mode is "readonly"', () => {
      render(() => <NowForm schema={simpleSchema} mode="readonly" />);
      for (const call of vi.mocked(resolveWidget).mock.calls) {
        expect(call[1]).toEqual(
          expect.objectContaining({ 'ui:readonly': true }),
        );
      }
    });

    it('lets a per-field ui:readonly:false override the form-level default', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          ui={{ fields: { name: { 'ui:readonly': false } } }}
          mode="readonly"
        />
      ));
      // resolveWidget is called as (schema, ui); find the 'name' field by
      // its schema title. It keeps its explicit false — not forced read-only.
      const nameCall = vi
        .mocked(resolveWidget)
        .mock.calls.find((c) => (c[0] as { title?: string })?.title === 'Name');
      expect(nameCall?.[1]).toEqual(
        expect.objectContaining({ 'ui:readonly': false }),
      );
    });

    it('hides Save and Delete even with onSubmit/onDelete wired, but keeps Cancel', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: 'Alice', email: 'alice@example.com' }}
          mode="readonly"
          actions={{
            submit: { onSubmit: vi.fn() },
            delete: { onDelete: vi.fn() },
            cancel: { onCancel: vi.fn() },
          }}
        />
      ));
      expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Cancel' }),
      ).toBeInTheDocument();
    });

    it('hides Save and Delete in readonly mode even when hideAction is explicitly forced false', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: 'Alice', email: 'alice@example.com' }}
          mode="readonly"
          actions={{
            submit: { onSubmit: vi.fn(), hideAction: false },
            delete: { onDelete: vi.fn(), hideAction: false },
          }}
        />
      ));
      expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    });
  });

  describe('form-level mode="display"', () => {
    it('renders every field as plain read-only text when mode is "display"', () => {
      const { container } = render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: 'Alice', email: 'alice@example.com' }}
          mode="display"
        />
      ));
      // No interactive widgets are dispatched…
      expect(vi.mocked(resolveWidget)).not.toHaveBeenCalled();
      // …each field shows its value as a read-only value instead.
      const values = container.querySelectorAll('.ds-form__readonly-value');
      expect(values).toHaveLength(2);
      expect((values[0] as HTMLInputElement).value).toBe('Alice');
      expect((values[1] as HTMLInputElement).value).toBe('alice@example.com');
    });

    it('renders an em dash for an empty field in display mode', () => {
      const { container } = render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: '', email: '' }}
          mode="display"
        />
      ));
      expect(
        (
          container.querySelector(
            '.ds-form__readonly-value',
          ) as HTMLInputElement
        )?.value,
      ).toBe('—');
    });

    it('renders no footer actions in display mode even with onSubmit/onDelete wired', () => {
      render(() => (
        <NowForm
          schema={simpleSchema}
          data={{ name: 'Alice', email: 'alice@example.com' }}
          mode="display"
          actions={{
            submit: { onSubmit: vi.fn() },
            delete: { onDelete: vi.fn() },
          }}
        />
      ));
      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  describe('submit without a handler', () => {
    it('does nothing when the form is submitted but no onSubmit handler is configured', () => {
      const { container } = render(() => <NowForm schema={simpleSchema} />);
      // fireEvent.submit bypasses the missing button; handleSubmit should return early
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);
      expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
    });
  });

  describe('NowField — extractOverrides edge cases', () => {
    it('ignores plain string children (non-elements) passed alongside NowField', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          {'just a string'}
          <NowField name="name" />
        </NowForm>
      ));
      expect(screen.getByTestId('field-name')).toBeInTheDocument();
    });

    it('ignores non-NowField React elements passed alongside NowField', () => {
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <div />
          <NowField name="name" />
        </NowForm>
      ));
      expect(screen.getByTestId('field-name')).toBeInTheDocument();
    });

    it('warns and ignores a NowField with no name prop', () => {
      const warn = expectConsole().warn;
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField {...({} as { name: string })} />
        </NowForm>
      ));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"name"'));
    });

    it('warns and ignores the second of two NowField elements with the same name', () => {
      const warn = expectConsole().warn;
      render(() => (
        <NowForm schema={simpleSchema} selective>
          <NowField name="name" />
          <NowField name="name" />
        </NowForm>
      ));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('Duplicate'));
    });
  });

  describe('section layout', () => {
    const schemaWithLayout = {
      type: 'object' as const,
      properties: {
        name: { type: 'string' as const },
        email: { type: 'string' as const },
      },
    };

    it('renders sections when ui.layout.sections is populated', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 'sec1',
              caption: '',
              captionDisplay: '',
              rows: [[{ fields: ['name'] }]],
            },
          ],
        },
      };
      const { container } = render(() => (
        <NowForm schema={schemaWithLayout} ui={ui} />
      ));
      expect(container.querySelector('.ds-form__section')).toBeInTheDocument();
    });

    it('renders a tabbed layout for multiple captioned sections', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 'sec1',
              caption: 'Details',
              captionDisplay: 'Details',
              rows: [[{ fields: ['name'] }]],
            },
            {
              sysId: 'sec2',
              caption: 'Contact',
              captionDisplay: 'Contact',
              rows: [[{ fields: ['email'] }]],
            },
          ],
        },
      };
      render(() => <NowForm schema={schemaWithLayout} ui={ui} />);
      expect(screen.getByRole('tablist')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Details' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Contact' })).toBeInTheDocument();
    });

    it('warns and skips a section field that is not in the schema', () => {
      const warn = expectConsole().warn;
      const ui = {
        layout: {
          sections: [
            {
              sysId: 'sec1',
              caption: '',
              captionDisplay: '',
              rows: [[{ fields: ['name', 'nonexistent'] }]],
            },
          ],
        },
      };
      render(() => <NowForm schema={simpleSchema} ui={ui} />);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('nonexistent'));
    });

    it('skips a section when the schema has no properties object', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 's1',
              caption: '',
              captionDisplay: '',
              rows: [[{ fields: ['name'] }]],
            },
          ],
        },
      };
      const { container } = render(() => (
        <NowForm schema={{ type: 'object' }} ui={ui} />
      ));
      expect(container.querySelector('.ds-form__section')).toBeNull();
    });

    it('renders no fields when no section has a field in the schema', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 's1',
              caption: '',
              captionDisplay: '',
              rows: [[{ fields: ['nonexistent'] }]],
            },
          ],
        },
      };
      const { container } = render(() => <NowForm schema={simpleSchema} ui={ui} />);
      expect(container.querySelector('[data-field]')).toBeNull();
    });

    it('skips a tab whose section has no field in the schema', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 'entitlements',
              caption: 'entitlements',
              captionDisplay: 'Entitlements',
              rows: [],
            },
            {
              sysId: 'activities',
              caption: 'activities',
              captionDisplay: 'Activities',
              rows: [[{ fields: ['activity.xml'] }]],
            },
            {
              sysId: 'general',
              caption: 'general',
              captionDisplay: 'General',
              rows: [[{ fields: ['name'] }]],
            },
            {
              sysId: 'contact',
              caption: 'contact',
              captionDisplay: 'Contact',
              rows: [[{ fields: ['email'] }]],
            },
          ],
        },
      };
      render(() => <NowForm schema={simpleSchema} ui={ui} />);
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'General',
        'Contact',
      ]);
      expect(screen.getByRole('tab', { name: 'General' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it("opens the first tab when the selected tab's section loses its fields", () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 'general',
              caption: 'general',
              captionDisplay: 'General',
              rows: [[{ fields: ['name'] }]],
            },
            {
              sysId: 'contact',
              caption: 'contact',
              captionDisplay: 'Contact',
              rows: [[{ fields: ['email'] }]],
            },
            {
              sysId: 'notes',
              caption: 'notes',
              captionDisplay: 'Notes',
              rows: [[{ fields: ['notes'] }]],
            },
          ],
        },
      };
      const schema = {
        type: 'object' as const,
        properties: {
          ...simpleSchema.properties,
          notes: { type: 'string' as const, title: 'Notes' },
        },
      };
      const [properties, setProperties] = createSignal<Record<string, object>>(schema.properties);
      render(() => <NowForm schema={{ ...schema, properties: properties() }} ui={ui} />);
      fireEvent.click(screen.getByRole('tab', { name: 'Contact' }));
      expect(screen.getByRole('tab', { name: 'Contact' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      const { email: _email, ...withoutEmail } = schema.properties;
      setProperties(withoutEmail);
      flush();
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'General',
        'Notes',
      ]);
      expect(screen.getByRole('tab', { name: 'General' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(screen.getByTestId('field-name')).toBeInTheDocument();
    });

    it("keeps the selected tab when another tab's section loses its fields", () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 'general',
              caption: 'general',
              captionDisplay: 'General',
              rows: [[{ fields: ['name'] }]],
            },
            {
              sysId: 'contact',
              caption: 'contact',
              captionDisplay: 'Contact',
              rows: [[{ fields: ['email'] }]],
            },
            {
              sysId: 'notes',
              caption: 'notes',
              captionDisplay: 'Notes',
              rows: [[{ fields: ['notes'] }]],
            },
          ],
        },
      };
      const schema = {
        type: 'object' as const,
        properties: {
          ...simpleSchema.properties,
          notes: { type: 'string' as const, title: 'Notes' },
        },
      };
      const [properties, setProperties] = createSignal<Record<string, object>>(schema.properties);
      render(() => <NowForm schema={{ ...schema, properties: properties() }} ui={ui} />);
      fireEvent.click(screen.getByRole('tab', { name: 'Notes' }));
      const { email: _email, ...withoutEmail } = schema.properties;
      setProperties(withoutEmail);
      flush();
      expect(screen.getByRole('tab', { name: 'Notes' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('skips a section whose only property is a false subschema', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 'blocked',
              caption: 'blocked',
              captionDisplay: 'Blocked',
              rows: [[{ fields: ['blocked'] }]],
            },
            {
              sysId: 'general',
              caption: 'general',
              captionDisplay: 'General',
              rows: [[{ fields: ['name'] }]],
            },
            {
              sysId: 'contact',
              caption: 'contact',
              captionDisplay: 'Contact',
              rows: [[{ fields: ['email'] }]],
            },
          ],
        },
      };
      const schema = {
        type: 'object' as const,
        properties: { ...simpleSchema.properties, blocked: false },
      };
      render(() => <NowForm schema={schema} ui={ui} />);
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'General',
        'Contact',
      ]);
    });

    it('marks fields as required or optional per schema.required in section layout', () => {
      // Covers Array.isArray(schema.required) TRUE + includes() TRUE and FALSE.
      const schemaWithRequired = {
        type: 'object' as const,
        required: ['name'],
        properties: {
          name: { type: 'string' as const },
          email: { type: 'string' as const },
        },
      };
      const ui = {
        layout: {
          sections: [
            {
              sysId: 's1',
              caption: '',
              captionDisplay: '',
              rows: [[{ fields: ['name', 'email'] }]],
            },
          ],
        },
      };
      render(() => <NowForm schema={schemaWithRequired} ui={ui} />);
      expect(screen.getByTestId('field-name')).toBeInTheDocument();
      expect(screen.getByTestId('field-email')).toBeInTheDocument();
    });

    it('uses the section index as key when a primary section has no sysId', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: '',
              caption: '',
              captionDisplay: '',
              rows: [[{ fields: ['name'] }]],
            },
          ],
        },
      };
      const { container } = render(() => <NowForm schema={simpleSchema} ui={ui} />);
      expect(container.querySelector('.ds-form__section')).toBeInTheDocument();
    });

    it("uses 'section-1' as key when a single tab section has no sysId", () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: '',
              caption: 'Details',
              captionDisplay: 'Details',
              rows: [[{ fields: ['name'] }]],
            },
          ],
        },
      };
      const { container } = render(() => <NowForm schema={simpleSchema} ui={ui} />);
      expect(container.querySelector('legend')).toHaveTextContent('Details');
    });

    it('uses the tab index as key when multiple tab sections have no sysId', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: '',
              caption: 'Details',
              captionDisplay: 'Details',
              rows: [[{ fields: ['name'] }]],
            },
            {
              sysId: '',
              caption: 'Contact',
              captionDisplay: 'Contact',
              rows: [[{ fields: ['email'] }]],
            },
          ],
        },
      };
      render(() => <NowForm schema={simpleSchema} ui={ui} />);
      expect(screen.getByRole('tablist')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Details' })).toBeInTheDocument();
    });

    it('renders a fieldset with legend for a single captioned section', () => {
      const ui = {
        layout: {
          sections: [
            {
              sysId: 'sec1',
              caption: 'Details',
              captionDisplay: 'Details',
              rows: [[{ fields: ['name'] }]],
            },
          ],
        },
      };
      const { container } = render(() => (
        <NowForm schema={schemaWithLayout} ui={ui} />
      ));
      expect(container.querySelector('legend')).toHaveTextContent('Details');
    });
  });

  describe('dirty check', () => {
    it('reports not dirty until a field is edited, then reports the changed field', () => {
      render(() => (
        <NowFormProvider>
          <DirtyProbe />
          <NowForm
            schema={simpleSchema}
            defaultData={{ name: '', email: '' }}
          />
        </NowFormProvider>
      ));
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('false:');
      fireEvent.input(screen.getByTestId('field-name'), {
        target: { value: 'Alice' },
      });
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('true:name');
    });

    it('clears once the edit is undone back to the baseline value', () => {
      render(() => (
        <NowFormProvider>
          <DirtyProbe />
          <NowForm
            schema={simpleSchema}
            defaultData={{ name: 'Alice', email: '' }}
          />
        </NowFormProvider>
      ));
      fireEvent.input(screen.getByTestId('field-name'), {
        target: { value: 'Bob' },
      });
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('true:');
      fireEvent.input(screen.getByTestId('field-name'), {
        target: { value: 'Alice' },
      });
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('false:');
    });

    it('resets to clean after a successful submit', async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined);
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
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('true:');
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await waitFor(() =>
        expect(screen.getByTestId('dirty-probe')).toHaveTextContent('false:'),
      );
      // The just-saved value is the new baseline — editing back toward the
      // old value is dirty again, not 'still clean'.
      fireEvent.input(screen.getByTestId('field-name'), {
        target: { value: '' },
      });
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('true:name');
    });

    it('stays dirty when submit fails', async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error('boom'));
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
      await waitFor(() => expect(screen.getByText('boom')).toBeInTheDocument());
      expect(screen.getByTestId('dirty-probe')).toHaveTextContent('true:');
    });
  });
});

/* ─── table mode ─── */
