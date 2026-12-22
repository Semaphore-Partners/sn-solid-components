/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/NowFormActions.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `act(async () => …)` around a click is the click
 * followed by `settle()`, which flushes Solid's pending writes and lets the
 * action's promise run.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen } from './harness';
import { NowForm, NowFormActions, NowFormProvider } from '../../../src/ui/unstyled/NowForm';
import type { JSONSchema } from '../../../src/ui/unstyled/NowForm';

const schema: JSONSchema = {
  type: 'object',
  properties: { name: { type: 'string', title: 'Name' } },
};

/** Lets an action that was just clicked run to its end. */
async function settle() {
  for (let round = 0; round < 4; round++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
}

describe('NowFormActions — placement', () => {
  it('renders the footer bar inside the form by default', () => {
    render(() => <NowForm schema={schema} actions={{ submit: { onSubmit: () => {} } }} />);
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('hideActions suppresses the footer bar', () => {
    render(() => <NowForm schema={schema} actions={{ submit: { onSubmit: () => {} }, hideActions: true }} />);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it("renders the nearest form's actions in an external bar under a provider", () => {
    render(() => (
      <NowFormProvider>
        <header>
          <NowFormActions />
        </header>
        <NowForm schema={schema} actions={{ submit: { onSubmit: () => {} }, hideActions: true }} />
      </NowFormProvider>
    ));
    // The only Save button is the external (header) one.
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('renders nothing (and does not throw) when no form is bound', () => {
    const { container } = render(() => <NowFormActions />);
    expect(container.querySelector('.ds-form__actions')).toBeNull();
  });
});

describe('NowFormActions — cross-tree wiring', () => {
  it('runs a non-submit action clicked from the external bar', async () => {
    const ping = vi.fn();
    render(() => (
      <NowFormProvider>
        <NowFormActions />
        <NowForm
          schema={schema}
          actions={{
            hideActions: true,
            custom: [{ name: 'ping', label: 'Ping', onClick: ping }],
          }}
        />
      </NowFormProvider>
    ));
    // The handler runs via an async action that flips busy state in a
    // trailing microtask; settle so that update is covered.
    fireEvent.click(screen.getByRole('button', { name: 'Ping' }));
    await settle();
    expect(ping).toHaveBeenCalledTimes(1);
  });

  it('associates the external submit button with the form via the form attribute', () => {
    const { container } = render(() => (
      <NowFormProvider>
        <NowFormActions />
        <NowForm schema={schema} actions={{ submit: { onSubmit: () => {} }, hideActions: true }} />
      </NowFormProvider>
    ));
    const form = container.querySelector('form') as HTMLFormElement;
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save.getAttribute('type')).toBe('submit');
    // Out-of-form association: the button points at the form's id.
    expect(save.getAttribute('form')).toBe(form.id);
    expect(form.id).toBeTruthy();
  });

  it("surfaces a failed action's message in the external bar", async () => {
    const onClick = vi.fn(() => {
      throw new Error('Assignment group is required');
    });
    render(() => (
      <NowFormProvider>
        <NowFormActions />
        <NowForm
          schema={schema}
          actions={{
            hideActions: true,
            custom: [{ name: 'assign', label: 'Assign', onClick }],
          }}
        />
      </NowFormProvider>
    ));
    fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
    await settle();
    expect(screen.getByText('Assignment group is required')).toBeInTheDocument();
  });

  it('shows the same set in a header and footer when the footer is not hidden', () => {
    render(() => (
      <NowFormProvider>
        <NowFormActions />
        <NowForm schema={schema} actions={{ submit: { onSubmit: () => {} } }} />
      </NowFormProvider>
    ));
    // One from the external header bar, one from the built-in footer.
    expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(2);
  });
});

describe('NowFormActions — actionOverrides', () => {
  it("overrides a submit action's label and variant by name", () => {
    render(() => (
      <NowFormProvider>
        <NowFormActions actionOverrides={{ save: { label: 'Publish', variant: 'negative' } }} />
        <NowForm schema={schema} actions={{ submit: { onSubmit: () => {} }, hideActions: true }} />
      </NowFormProvider>
    ));
    const button = screen.getByRole('button', { name: 'Publish' });
    expect(button).toHaveClass('ds-button--negative');
  });

  it("overrides a non-submit action's label without touching others", async () => {
    const onClick = vi.fn();
    render(() => (
      <NowFormProvider>
        <NowFormActions actionOverrides={{ assign: { label: 'Assign to me' } }} />
        <NowForm
          schema={schema}
          actions={{
            hideActions: true,
            custom: [{ name: 'assign', label: 'Assign', onClick }],
          }}
        />
      </NowFormProvider>
    ));
    expect(screen.queryByRole('button', { name: 'Assign' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
    await settle();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('still shows the busy label while an override is set', async () => {
    let resolve!: () => void;
    const onClick = vi.fn(() => new Promise<void>((r) => (resolve = r)));
    render(() => (
      <NowFormProvider>
        <NowFormActions actionOverrides={{ assign: { label: 'Assign to me' } }} />
        <NowForm
          schema={schema}
          actions={{
            hideActions: true,
            custom: [{ name: 'assign', label: 'Assign', onClick }],
          }}
        />
      </NowFormProvider>
    ));
    fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
    await screen.findByRole('button', { name: 'Working…' });
    resolve();
    await screen.findByRole('button', { name: 'Assign to me' });
  });
});
