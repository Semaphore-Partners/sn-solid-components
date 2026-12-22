/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Date.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `dateWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('date')`, see ./widgets.fixture.ts); React's
 * `change` on an input is the DOM's `input` event, so edits are fired as
 * `fireEvent.input`.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { fireEvent, render } from './harness';
import { widgetOf } from './widgets.fixture';

const dateWidget = widgetOf('date');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'due_date',
    schema: { type: 'string', format: 'date' },
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

function getInput(container: HTMLElement) {
  return container.querySelector('input[type="date"]') as HTMLInputElement;
}

describe('dateWidget', () => {
  it('renders a date input', () => {
    const { container } = render(() => dateWidget(makeCtx()));
    expect(getInput(container)).toBeInTheDocument();
  });

  it('binds value from ctx.value', () => {
    const { container } = render(() => dateWidget(makeCtx({ value: '2024-06-15' })));
    expect(getInput(container)).toHaveValue('2024-06-15');
  });

  it('shows empty string when ctx.value is undefined', () => {
    const { container } = render(() => dateWidget(makeCtx({ value: undefined })));
    expect(getInput(container)).toHaveValue('');
  });

  it('calls setValue with the new date string', () => {
    const setValue = vi.fn();
    const { container } = render(() => dateWidget(makeCtx({ setValue })));
    fireEvent.input(getInput(container), { target: { value: '2024-12-31' } });
    expect(setValue).toHaveBeenCalledWith('2024-12-31');
  });

  it('calls setValue(undefined) when value is cleared', () => {
    const setValue = vi.fn();
    const { container } = render(() => dateWidget(makeCtx({ setValue, value: '2024-01-01' })));
    fireEvent.input(getInput(container), { target: { value: '' } });
    expect(setValue).toHaveBeenCalledWith(undefined);
  });

  it('sets readOnly via ui:readonly', () => {
    const { container } = render(() => dateWidget(makeCtx({ ui: { 'ui:readonly': true } })));
    expect(getInput(container)).toHaveAttribute('readonly');
  });

  it('sets disabled via ui:disabled', () => {
    const { container } = render(() => dateWidget(makeCtx({ ui: { 'ui:disabled': true } })));
    expect(getInput(container)).toBeDisabled();
  });

  it('sets required when ctx.required is true', () => {
    const { container } = render(() => dateWidget(makeCtx({ required: true })));
    expect(getInput(container)).toHaveAttribute('required');
  });

  it('sets name attribute from ctx.name', () => {
    const { container } = render(() => dateWidget(makeCtx({ name: 'birth_date' })));
    expect(getInput(container)).toHaveAttribute('name', 'birth_date');
  });
});
