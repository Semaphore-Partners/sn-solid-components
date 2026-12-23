/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Time.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `timeWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('time')`, see ./widgets.fixture.ts); React's
 * `change` on an input is the DOM's `input` event, so edits are fired as
 * `fireEvent.input`.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { fireEvent, render } from './harness';
import { widgetOf } from './widgets.fixture';

const timeWidget = widgetOf('time');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'start_time1',
    schema: { type: 'string', format: 'time' },
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

function getInput(container: HTMLElement) {
  const input = container.querySelector('input[type="time"]');
  expect(input).toBeInTheDocument();
  return input as HTMLInputElement;
}

describe('timeWidget', () => {
  it('renders a time input that shows seconds', () => {
    const { container } = render(() => timeWidget(makeCtx()));
    expect(getInput(container)).toHaveAttribute('step', '1');
  });

  it('shows the stored time', () => {
    const { container } = render(() => timeWidget(makeCtx({ value: '01:30:00' })));
    expect(getInput(container)).toHaveValue('01:30:00');
  });

  it('shows a time with an RFC 3339 offset, without the offset', () => {
    const { container } = render(() => timeWidget(makeCtx({ value: '09:00:00Z' })));
    expect(getInput(container)).toHaveValue('09:00:00');
  });

  it('shows empty when there is no value', () => {
    const { container } = render(() => timeWidget(makeCtx({ value: undefined })));
    expect(getInput(container)).toHaveValue('');
  });

  it('calls setValue with the new time', () => {
    const setValue = vi.fn();
    const { container } = render(() => timeWidget(makeCtx({ setValue })));
    fireEvent.input(getInput(container), { target: { value: '02:15:30' } });
    expect(setValue).toHaveBeenCalledWith('02:15:30');
  });

  it('keeps the stored offset when the time is edited', () => {
    const setValue = vi.fn();
    const { container } = render(() => timeWidget(makeCtx({ setValue, value: '09:00:00+05:30' })));
    fireEvent.input(getInput(container), { target: { value: '09:15:00' } });
    expect(setValue).toHaveBeenCalledWith('09:15:00+05:30');
  });

  it('calls setValue(undefined) when cleared', () => {
    const setValue = vi.fn();
    const { container } = render(() => timeWidget(makeCtx({ setValue, value: '01:30:00' })));
    fireEvent.input(getInput(container), { target: { value: '' } });
    expect(setValue).toHaveBeenCalledWith(undefined);
  });

  it('is read-only and disabled through ui options', () => {
    const { container } = render(() => timeWidget(makeCtx({ ui: { 'ui:readonly': true, 'ui:disabled': true } })));
    expect(getInput(container)).toHaveAttribute('readonly');
    expect(getInput(container)).toBeDisabled();
  });
});
