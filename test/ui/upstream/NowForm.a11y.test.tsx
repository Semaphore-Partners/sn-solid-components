/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowForm.a11y.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * End-to-end field accessibility, with the real widgets: the id,
 * aria-describedby and aria-invalid wiring the form publishes and
 * `FieldWrapper` and `Input` consume together.
 *
 * Changed for Solid: an edit is an `input` event (React's `onChange` is one
 * too; Solid's `change` is the native, on-commit event), followed by `flush()`
 * as Solid applies a write at the end of the turn.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from './harness';
import { NowForm } from '../../../src/ui/unstyled/NowForm';

const requiredSchema = {
  type: 'object' as const,
  required: ['name'],
  properties: {
    name: { type: 'string' as const, title: 'Name' },
    email: { type: 'string' as const, format: 'email', title: 'Email' },
  },
};

/** An edit, and the turn a browser takes before the next event. */
function edit(control: HTMLElement, value: string) {
  fireEvent.input(control, { target: { value } });
  flush();
}

function submit(container: HTMLElement) {
  const form = container.querySelector('form');
  if (!form) throw new Error('expected a <form> to be rendered');
  fireEvent.submit(form);
}

describe('NowForm — field accessibility (real widgets)', () => {
  it("associates each field's label with its control via id/htmlFor", () => {
    render(() => <NowForm schema={requiredSchema} data={{ name: 'Alice', email: '' }} onChange={vi.fn()} />);
    expect(screen.getByLabelText('Name', { exact: false })).toHaveValue('Alice');
    expect(screen.getByLabelText('Email')).toHaveValue('');
  });

  it('has no aria-invalid/aria-describedby before any submit attempt', () => {
    render(() => <NowForm schema={requiredSchema} data={{ name: '', email: '' }} onChange={vi.fn()} />);
    const input = screen.getByLabelText('Name', { exact: false });
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it("wires aria-invalid and aria-describedby to the field's own error region after a failed submit", async () => {
    const { container } = render(() => (
      <NowForm
        schema={requiredSchema}
        data={{ name: '', email: '' }}
        onChange={vi.fn()}
        actions={{ submit: { onSubmit: vi.fn() } }}
      />
    ));
    submit(container);
    await waitFor(() => expect(screen.getByText('This field is required')).toBeInTheDocument());
    const input = screen.getByLabelText('Name', { exact: false });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    const errorRegion = screen.getByText('This field is required').closest('[role="alert"]');
    expect(errorRegion).toHaveAttribute('role', 'alert');
    expect(describedBy.split(/\s+/)).toContain(errorRegion?.id);
  });

  it('clears aria-invalid once the field is edited, alongside the visible error', async () => {
    const { container } = render(() => (
      <NowForm schema={requiredSchema} defaultData={{ name: '', email: '' }} actions={{ submit: { onSubmit: vi.fn() } }} />
    ));
    submit(container);
    await waitFor(() => expect(screen.getByLabelText('Name', { exact: false })).toHaveAttribute('aria-invalid', 'true'));
    edit(screen.getByLabelText('Name', { exact: false }), 'Bob');
    await waitFor(() => expect(screen.getByLabelText('Name', { exact: false })).not.toHaveAttribute('aria-invalid'));
    expect(screen.queryByText('This field is required')).not.toBeInTheDocument();
  });

  it('gives two <NowForm> instances on the same page distinct field ids', () => {
    render(() => (
      <>
        <NowForm schema={requiredSchema} data={{ name: '', email: '' }} onChange={vi.fn()} />
        <NowForm schema={requiredSchema} data={{ name: '', email: '' }} onChange={vi.fn()} />
      </>
    ));
    const [first, second] = screen.getAllByLabelText('Name', { exact: false });
    expect(first.id).toBeTruthy();
    expect(second.id).toBeTruthy();
    expect(first.id).not.toBe(second.id);
  });

  it('describes the field by its hint even while the hint tooltip is closed', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        name: { type: 'string' as const, title: 'Name', description: 'As it appears on the record.' },
      },
    };
    render(() => <NowForm schema={schema} data={{ name: '' }} onChange={vi.fn()} />);
    const input = screen.getByLabelText('Name', { exact: false });
    const describedBy = input.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    const hint = describedBy && document.getElementById(describedBy);
    expect(hint).toHaveTextContent('As it appears on the record.');
    expect(hint).toHaveStyle({ position: 'absolute', width: '1px' });
  });
});
