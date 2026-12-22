/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/DateTime.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `datetimeWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('datetime')`, see ./widgets.fixture.ts); React's
 * `change` on an input is the DOM's `input` event, so edits are fired as
 * `fireEvent.input`.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { fireEvent, render } from './harness';
import { widgetOf } from './widgets.fixture';

const datetimeWidget = widgetOf('datetime');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'created_at',
    schema: { type: 'string', format: 'date-time' },
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

function getInput(container: HTMLElement) {
  return container.querySelector('input[type="datetime-local"]') as HTMLInputElement;
}

describe('datetimeWidget', () => {
  it('renders a datetime-local input', () => {
    const { container } = render(() => datetimeWidget(makeCtx()));
    expect(getInput(container)).toBeInTheDocument();
  });

  it('passes through ISO datetime value unchanged', () => {
    const { container } = render(() => datetimeWidget(makeCtx({ value: '2024-06-15T10:30' })));
    expect(getInput(container)).toHaveValue('2024-06-15T10:30');
  });

  it('normalizes Glide-format space to T separator', () => {
    const { container } = render(() => datetimeWidget(makeCtx({ value: '2024-06-15 10:30' })));
    // "2024-06-15 10:30" → "2024-06-15T10:30" (String.replace replaces first space)
    expect(getInput(container)).toHaveValue('2024-06-15T10:30');
  });

  it('shows empty string when ctx.value is undefined', () => {
    const { container } = render(() => datetimeWidget(makeCtx({ value: undefined })));
    expect(getInput(container)).toHaveValue('');
  });

  it('calls setValue with the new datetime string', () => {
    const setValue = vi.fn();
    const { container } = render(() => datetimeWidget(makeCtx({ setValue })));
    fireEvent.input(getInput(container), { target: { value: '2024-12-31T23:59' } });
    expect(setValue).toHaveBeenCalledWith('2024-12-31T23:59');
  });

  it('calls setValue(undefined) when value is cleared', () => {
    const setValue = vi.fn();
    const { container } = render(() => datetimeWidget(makeCtx({ setValue, value: '2024-01-01T00:00' })));
    fireEvent.input(getInput(container), { target: { value: '' } });
    expect(setValue).toHaveBeenCalledWith(undefined);
  });

  it('sets readOnly via ui:readonly', () => {
    const { container } = render(() => datetimeWidget(makeCtx({ ui: { 'ui:readonly': true } })));
    expect(getInput(container)).toHaveAttribute('readonly');
  });

  it('sets disabled via ui:disabled', () => {
    const { container } = render(() => datetimeWidget(makeCtx({ ui: { 'ui:disabled': true } })));
    expect(getInput(container)).toBeDisabled();
  });

  it('sets required when ctx.required is true', () => {
    const { container } = render(() => datetimeWidget(makeCtx({ required: true })));
    expect(getInput(container)).toHaveAttribute('required');
  });
});
