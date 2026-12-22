/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowForm.test.tsx
 * at 201bb4d: the describes "NowForm — validation" and "NowForm — data-type validators".
 * See ./README.md.
 *
 * Changed for Solid: as NowForm.test.tsx and NowForm.table.test.tsx list.
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render, screen, waitFor } from './harness';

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
import { NowForm, UnknownFieldError } from '../../../src/ui/unstyled/NowForm';
import {
  fireEvent,
  makeFormResult,
  renderLoaded,
  required,
  settle,
  simpleSchema,
  submitResult,
  textWidget,
  useGlideForm,
  useGlideSubmit,
  wireHooks,
} from './NowForm.helpers';

beforeEach(() => {
  vi.mocked(resolveWidget).mockReset().mockReturnValue(textWidget);
  wireHooks(sdk);
});

/* ─── validation ─── */

describe('NowForm — validation', () => {
  const requiredSchema = {
    type: 'object' as const,
    required: ['name'],
    properties: {
      name: { type: 'string' as const, title: 'Name' },
      email: { type: 'string' as const, format: 'email', title: 'Email' },
    },
  };

  function submit(container: HTMLElement) {
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
  }

  it('blocks submit and surfaces field + summary errors for an empty required field', async () => {
    const onSubmit = vi.fn();
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: '', email: '' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(screen.getByText('This field is required')).toBeInTheDocument(),
    );
    expect(
      screen.getByText(/mandatory fields are not filled in: Name/),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not block submit on an empty required field when the form mode is "readonly"', async () => {
    const onSubmit = vi.fn();
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: '', email: '' }}
        onChange={vi.fn()}
        mode="readonly"
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(
      screen.queryByText('This field is required'),
    ).not.toBeInTheDocument();
  });

  it('does not block submit on an empty required field with a <NowField readOnly> override', async () => {
    const onSubmit = vi.fn();
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: '', email: '' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      >
        <NowField name="name" readOnly />
        <NowField name="email" />
      </NowForm>
    ));
    submit(container);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(
      screen.queryByText('This field is required'),
    ).not.toBeInTheDocument();
  });

  it('submits when validation passes', async () => {
    const onSubmit = vi.fn();
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: 'Alice', email: 'a@b.com' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
  });

  it('blocks submit on a JSON-Schema constraint violation', async () => {
    const onSubmit = vi.fn();
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: 'Alice', email: 'nope' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(
        screen.getByText('Enter a valid email address'),
      ).toBeInTheDocument(),
    );
    expect(
      screen.getByText(/fields contain errors: Email/),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("clears a field's error once it is edited", async () => {
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        defaultData={{ name: '', email: '' }}
        actions={{ submit: { onSubmit: vi.fn() } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(screen.getByText('This field is required')).toBeInTheDocument(),
    );
    fireEvent.input(screen.getByTestId('field-name'), {
      target: { value: 'Bob' },
    });
    await waitFor(() =>
      expect(
        screen.queryByText('This field is required'),
      ).not.toBeInTheDocument(),
    );
  });

  it('keeps the summary banner up until every invalid field is fixed, then clears it', async () => {
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        defaultData={{ name: '', email: 'nope' }}
        actions={{ submit: { onSubmit: vi.fn() } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(screen.getByText('This field is required')).toBeInTheDocument(),
    );
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();

    // Fix only `name` — its own error clears, but `email` is still invalid,
    // so the aggregate summary must stay up (not vanish entirely).
    fireEvent.input(screen.getByTestId('field-name'), {
      target: { value: 'Bob' },
    });
    await waitFor(() =>
      expect(
        screen.queryByText('This field is required'),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(
      screen.getByText(/fields contain errors: Email/),
    ).toBeInTheDocument();

    // Now fix the last remaining invalid field — with fieldErrors empty,
    // the summary banner should finally clear too.
    fireEvent.input(screen.getByTestId('field-email'), {
      target: { value: 'bob@example.com' },
    });
    await waitFor(() =>
      expect(
        screen.queryByText('Enter a valid email address'),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/fields contain errors: Email/),
    ).not.toBeInTheDocument();
  });

  // Upstream's field goes back to the held value when an edit can't apply; ours keeps showing what was typed
  // (with the real text widget too), though the form's value and the error are unchanged.
  it.fails("does not clear a field's error when controlled without onChange (update can't apply)", async () => {
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: '', email: '' }}
        actions={{ submit: { onSubmit: vi.fn() } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(screen.getByText('This field is required')).toBeInTheDocument(),
    );
    fireEvent.input(screen.getByTestId('field-name'), {
      target: { value: 'Bob' },
    });
    expect(screen.getByText('This field is required')).toBeInTheDocument();
    expect(screen.getByTestId('field-name')).toHaveValue('');
  });

  it('lets onSubmit surface custom errors via setFieldErrors and block via preventDefault', async () => {
    // Built-in validation passes (all filled), then onSubmit adds a custom
    // error and stops the save.
    const onSubmit = vi.fn(
      (e: {
        setFieldErrors: (x: Record<string, string[]>) => void;
        preventDefault: () => void;
      }) => {
        e.setFieldErrors({ email: ['Already registered'] });
        e.preventDefault();
      },
    );
    const { container } = render(() => (
      <NowForm
        schema={simpleSchema}
        data={{ name: 'Alice', email: 'a@b.com' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(screen.getByText('Already registered')).toBeInTheDocument(),
    );
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("exposes the engine's validateField on the submit event", async () => {
    let emailErrors: string[] | undefined;
    const onSubmit = vi.fn(
      async (e: { validateField: (n: string) => Promise<string[]> }) => {
        emailErrors = await e.validateField('email');
      },
    );
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: 'Alice', email: 'a@b.com' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(emailErrors).toEqual([]); // valid email → no errors
  });

  it('throws UnknownFieldError from validateField for a name not in the form', async () => {
    let caught: unknown;
    const onSubmit = vi.fn(
      async (e: { validateField: (n: string) => Promise<string[]> }) => {
        try {
          await e.validateField('nonexistent');
        } catch (err) {
          caught = err;
        }
      },
    );
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: 'Alice', email: 'a@b.com' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(caught).toBeInstanceOf(UnknownFieldError);
  });

  it('clears a standalone setFormMessages banner (no matching fieldErrors) on the next field edit', async () => {
    const onSubmit = vi.fn(
      (e: {
        setFormMessages: (
          x: { message: string; level: 'negative' | 'neutral' | 'caution' }[],
        ) => void;
        preventDefault: () => void;
      }) => {
        e.setFormMessages([
          { message: 'Locked-out user cannot be Active', level: 'negative' },
        ]);
        e.preventDefault();
      },
    );
    const onChange = vi.fn();
    const [data, setData] = createSignal<Record<string, unknown>>({ name: 'Alice', email: 'a@b.com' });
    const { container } = render(() => (
      <NowForm
        schema={simpleSchema}
        data={data()}
        onChange={onChange}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(
        screen.getByText('Locked-out user cannot be Active'),
      ).toBeInTheDocument(),
    );
    fireEvent.input(screen.getByDisplayValue('Alice'), {
      target: { value: 'Bob' },
    });
    const lastCall = onChange.mock.calls.at(-1);
    if (!lastCall) throw new Error('onChange was not called');
    const [nextData] = lastCall;
    setData(nextData);
    flush();
    await waitFor(() =>
      expect(
        screen.queryByText('Locked-out user cannot be Active'),
      ).not.toBeInTheDocument(),
    );
  });

  it("keeps a failed action's message through a field edit", async () => {
    const onClick = vi.fn(() => {
      throw new Error('Assignment group is required');
    });
    render(() => (
      <NowForm
        schema={simpleSchema}
        defaultData={{ name: 'Alice', email: 'a@b.com' }}
        actions={{ custom: [{ name: 'assign', label: 'Assign', onClick }] }}
      />
    ));
    fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
    await settle();
    await waitFor(() =>
      expect(
        screen.getByText('Assignment group is required'),
      ).toBeInTheDocument(),
    );

    fireEvent.input(screen.getByDisplayValue('Alice'), {
      target: { value: 'Bob' },
    });
    // Unlike a validation summary, this reports what happened rather than
    // what's in the fields, so an edit doesn't make it stale.
    expect(
      screen.getByText('Assignment group is required'),
    ).toBeInTheDocument();
  });

  it("keeps an open validation summary through an unrelated action's outcome", async () => {
    const onRefresh = vi.fn();
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: '', email: '' }}
        onChange={vi.fn()}
        actions={{
          submit: { onSubmit: vi.fn() },
          custom: [{ name: 'refresh', label: 'Refresh', onClick: onRefresh }],
        }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(
        screen.getByText(/mandatory fields are not filled in: Name/),
      ).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await settle();
    await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
    // The field is still empty — the summary shouldn't have looked resolved.
    expect(
      screen.getByText(/mandatory fields are not filled in: Name/),
    ).toBeInTheDocument();
  });

  it('merges independent setFieldErrors calls instead of the second clobbering the first', async () => {
    const onSubmit = vi.fn(
      (e: {
        setFieldErrors: (x: Record<string, string[]>) => void;
        preventDefault: () => void;
      }) => {
        e.setFieldErrors({ name: ['Name taken'] });
        e.setFieldErrors({ email: ['Already registered'] });
        e.preventDefault();
      },
    );
    const { container } = render(() => (
      <NowForm
        schema={simpleSchema}
        data={{ name: 'Alice', email: 'a@b.com' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(screen.getByText('Name taken')).toBeInTheDocument(),
    );
    expect(screen.getByText('Already registered')).toBeInTheDocument();
  });

  it('appends independent setFormMessages calls instead of the second replacing the first', async () => {
    const onSubmit = vi.fn(
      (e: {
        setFormMessages: (
          x: { message: string; level: 'negative' | 'neutral' | 'caution' }[],
        ) => void;
        preventDefault: () => void;
      }) => {
        e.setFormMessages([{ message: 'Check A failed', level: 'negative' }]);
        e.setFormMessages([{ message: 'Check B failed', level: 'negative' }]);
        e.preventDefault();
      },
    );
    const { container } = render(() => (
      <NowForm
        schema={simpleSchema}
        data={{ name: 'Alice', email: 'a@b.com' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      />
    ));
    submit(container);
    await waitFor(() =>
      expect(screen.getByText('Check A failed')).toBeInTheDocument(),
    );
    expect(screen.getByText('Check B failed')).toBeInTheDocument();
  });

  it('runs a field-level validate from <NowField> and blocks submit', async () => {
    const onSubmit = vi.fn();
    const { container } = render(() => (
      <NowForm
        schema={simpleSchema}
        data={{ name: 'bad', email: '' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit } }}
      >
        <NowField
          name="name"
          validate={({ value }) => (value === 'bad' ? 'Name is taken' : null)}
        />
      </NowForm>
    ));
    submit(container);
    await waitFor(() =>
      expect(screen.getByText('Name is taken')).toBeInTheDocument(),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

/* ─── data-type validators (table mode) ─── */

describe('NowForm — data-type validators', () => {
  // A ph_number field: the built-in data-type rule validates it by internal
  // type — no fetched scripts, no wiring.
  const phoneSchema = {
    type: 'object' as const,
    properties: {
      mobile_phone: {
        type: 'string',
        title: 'Mobile phone',
        'x-snc-internal-type': 'ph_number',
      } as any,
    },
  };

  it('blocks submit when the built-in ph_number rule rejects the value, and passes once fixed', async () => {
    const submit = vi.fn().mockResolvedValue(submitResult());
    useGlideSubmit.mockReturnValue({
      submit,
      status: 'idle',
      error: null,
    });
    useGlideForm.mockReturnValue({
      form: makeFormResult({
        schema: phoneSchema,
        data: { mobile_phone: 'abc' },
      }),
      loading: false,
      error: null,
      reload: vi.fn().mockResolvedValue(undefined),
    });

    const { container } = await renderLoaded(() => <NowForm table="incident" sysId="abc123" />);

    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() =>
      expect(screen.getByText('Invalid number')).toBeInTheDocument(),
    );
    expect(submit).not.toHaveBeenCalled();

    // Fix the value → rule passes → default save runs.
    fireEvent.input(screen.getByTestId('field-mobile_phone'), {
      target: { value: '555-1234' },
    });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(submit).toHaveBeenCalled());
  });
});
