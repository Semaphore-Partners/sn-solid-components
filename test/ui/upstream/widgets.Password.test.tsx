/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Password.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `passwordWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('password')`, see ./widgets.fixture.ts); React's
 * `change` on an input is the DOM's `input` event, so edits are fired as
 * `fireEvent.input`; a focus or blur is followed by `flush()`, which applies
 * the write it made.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { fireEvent, render } from './harness';
import { widgetOf } from './widgets.fixture';

const passwordWidget = widgetOf('password');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'password',
    schema: { type: 'string' },
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

function getInput() {
  // password inputs don't have an accessible role — query by type
  return document.querySelector('input[type="password"]') as HTMLInputElement;
}

describe('passwordWidget', () => {
  it('renders a password input', () => {
    render(() => passwordWidget(makeCtx()));
    expect(getInput()).toBeInTheDocument();
  });

  it('sets autoComplete=new-password', () => {
    render(() => passwordWidget(makeCtx()));
    expect(getInput()).toHaveAttribute('autocomplete', 'new-password');
  });

  it('binds value from ctx.value', () => {
    render(() => passwordWidget(makeCtx({ value: 'secret' })));
    expect(getInput()).toHaveValue('secret');
  });

  it('shows a stored secret as dots', () => {
    render(() => passwordWidget(makeCtx({ value: undefined, displayValue: '**********' })));
    const input = getInput();
    expect(input).not.toBeNull();
    expect(input).toHaveValue('**********');
    expect(input).not.toHaveAttribute('placeholder');
  });

  it('clears the dots on focus and restores them on blur when nothing is typed', () => {
    const setValue = vi.fn();
    render(() => passwordWidget(makeCtx({ value: undefined, displayValue: '**********', setValue })));
    const input = getInput();
    expect(input).not.toBeNull();
    fireEvent.focus(input);
    flush();
    expect(input).toHaveValue('');
    fireEvent.blur(input);
    flush();
    expect(input).toHaveValue('**********');
    expect(setValue).not.toHaveBeenCalled();
  });

  it('sends only what the user types over a stored secret', () => {
    const setValue = vi.fn();
    render(() => passwordWidget(makeCtx({ value: undefined, displayValue: '**********', setValue })));
    const input = getInput();
    expect(input).not.toBeNull();
    fireEvent.focus(input);
    flush();
    fireEvent.input(input, { target: { value: 'n' } });
    expect(setValue).toHaveBeenCalledWith('n');
  });

  it('keeps the dots on focus when the field is read-only', () => {
    render(() =>
      passwordWidget(makeCtx({ value: undefined, displayValue: '**********', ui: { 'ui:readonly': true } })),
    );
    const input = getInput();
    expect(input).not.toBeNull();
    fireEvent.focus(input);
    flush();
    expect(input).toHaveValue('**********');
  });

  it('shows the typed value instead of the dots', () => {
    render(() => passwordWidget(makeCtx({ value: 'n3w', displayValue: '**********' })));
    expect(getInput()).toHaveValue('n3w');
  });

  it('shows empty string when ctx.value is undefined', () => {
    render(() => passwordWidget(makeCtx({ value: undefined })));
    expect(getInput()).toHaveValue('');
  });

  it('calls setValue with the typed value', () => {
    const setValue = vi.fn();
    render(() => passwordWidget(makeCtx({ setValue })));
    fireEvent.input(getInput(), { target: { value: 'newpass' } });
    expect(setValue).toHaveBeenCalledWith('newpass');
  });

  it('sets readOnly via ui:readonly', () => {
    render(() => passwordWidget(makeCtx({ ui: { 'ui:readonly': true } })));
    expect(getInput()).toHaveAttribute('readonly');
  });

  it('sets disabled via ui:disabled', () => {
    render(() => passwordWidget(makeCtx({ ui: { 'ui:disabled': true } })));
    expect(getInput()).toBeDisabled();
  });

  it('sets required when ctx.required is true', () => {
    render(() => passwordWidget(makeCtx({ required: true })));
    expect(getInput()).toHaveAttribute('required');
  });

  it('sets placeholder from ui:placeholder', () => {
    render(() => passwordWidget(makeCtx({ ui: { 'ui:placeholder': 'Enter password' } })));
    expect(getInput()).toHaveAttribute('placeholder', 'Enter password');
  });
});
