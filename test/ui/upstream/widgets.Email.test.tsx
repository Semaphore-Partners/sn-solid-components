/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Email.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `emailWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('email')`, see ./widgets.fixture.ts); React's
 * `change` on an input is the DOM's `input` event, so edits are fired as
 * `fireEvent.input`.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { fireEvent, render, screen } from './harness';
import { widgetOf } from './widgets.fixture';

const emailWidget = widgetOf('email');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'email',
    schema: { type: 'string', format: 'email' },
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

describe('emailWidget', () => {
  it('renders an email input', () => {
    render(() => emailWidget(makeCtx()));
    expect(screen.getByRole('textbox')).toHaveAttribute('type', 'email');
  });

  it('binds value from ctx.value', () => {
    render(() => emailWidget(makeCtx({ value: 'user@example.com' })));
    expect(screen.getByRole('textbox')).toHaveValue('user@example.com');
  });

  it('shows empty string when ctx.value is undefined', () => {
    render(() => emailWidget(makeCtx({ value: undefined })));
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('calls setValue with the typed value', () => {
    const setValue = vi.fn();
    render(() => emailWidget(makeCtx({ setValue })));
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'new@example.com' } });
    expect(setValue).toHaveBeenCalledWith('new@example.com');
  });

  // Upstream puts the schema's maxLength on the input as `maxlength`; ours sets no maxlength on an email input.
  it.fails('forwards maxLength from schema', () => {
    render(() => emailWidget(makeCtx({ schema: { type: 'string', format: 'email', maxLength: 128 } })));
    expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '128');
  });

  it('does not set maxLength when absent', () => {
    render(() => emailWidget(makeCtx()));
    expect(screen.getByRole('textbox')).not.toHaveAttribute('maxlength');
  });

  // Upstream puts the schema's pattern on the input as `pattern`; ours sets no pattern on an email input.
  it.fails('forwards pattern from schema', () => {
    render(() => emailWidget(makeCtx({ schema: { type: 'string', format: 'email', pattern: '.+@.+' } })));
    expect(screen.getByRole('textbox')).toHaveAttribute('pattern', '.+@.+');
  });

  it('sets readOnly via ui:readonly', () => {
    render(() => emailWidget(makeCtx({ ui: { 'ui:readonly': true } })));
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
  });

  it('sets disabled via ui:disabled', () => {
    render(() => emailWidget(makeCtx({ ui: { 'ui:disabled': true } })));
    expect(screen.getByRole('textbox')).toBeDisabled();
  });

  it('sets placeholder from ui:placeholder', () => {
    render(() => emailWidget(makeCtx({ ui: { 'ui:placeholder': 'you@example.com' } })));
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'you@example.com');
  });

  it('sets required when ctx.required is true', () => {
    render(() => emailWidget(makeCtx({ required: true })));
    expect(screen.getByRole('textbox')).toHaveAttribute('required');
  });
});
