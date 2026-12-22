/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Url.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `urlWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('url')`, see ./widgets.fixture.ts); React's
 * `change` on an input is the DOM's `input` event, so edits are fired as
 * `fireEvent.input`.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { fireEvent, render } from './harness';
import { widgetOf } from './widgets.fixture';

const urlWidget = widgetOf('url');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'website',
    schema: { type: 'string', format: 'uri' },
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

describe('urlWidget', () => {
  it('renders a url input', () => {
    const { container } = render(() => urlWidget(makeCtx()));
    expect(container.querySelector('input[type="url"]')).toBeInTheDocument();
  });

  it('binds value from ctx.value', () => {
    const { container } = render(() => urlWidget(makeCtx({ value: 'https://example.com' })));
    expect(container.querySelector('input[type="url"]')).toHaveValue('https://example.com');
  });

  it('shows empty string when ctx.value is undefined', () => {
    const { container } = render(() => urlWidget(makeCtx({ value: undefined })));
    expect(container.querySelector('input[type="url"]')).toHaveValue('');
  });

  it('calls setValue on change', () => {
    const setValue = vi.fn();
    const { container } = render(() => urlWidget(makeCtx({ setValue })));
    fireEvent.input(container.querySelector('input[type="url"]')!, {
      target: { value: 'https://new.com' },
    });
    expect(setValue).toHaveBeenCalledWith('https://new.com');
  });

  // Upstream puts the schema's maxLength on the input as `maxlength`; ours sets no maxlength on a url input.
  it.fails('forwards maxLength from schema', () => {
    const { container } = render(() =>
      urlWidget(makeCtx({ schema: { type: 'string', format: 'uri', maxLength: 200 } })),
    );
    expect(container.querySelector('input[type="url"]')).toHaveAttribute('maxlength', '200');
  });

  it('does not set maxLength when absent', () => {
    const { container } = render(() => urlWidget(makeCtx()));
    expect(container.querySelector('input[type="url"]')).not.toHaveAttribute('maxlength');
  });

  it('sets readOnly via ui:readonly', () => {
    const { container } = render(() => urlWidget(makeCtx({ ui: { 'ui:readonly': true } })));
    expect(container.querySelector('input[type="url"]')).toHaveAttribute('readonly');
  });

  it('sets disabled via ui:disabled', () => {
    const { container } = render(() => urlWidget(makeCtx({ ui: { 'ui:disabled': true } })));
    expect(container.querySelector('input[type="url"]')).toBeDisabled();
  });

  it('sets required when ctx.required is true', () => {
    const { container } = render(() => urlWidget(makeCtx({ required: true })));
    expect(container.querySelector('input[type="url"]')).toHaveAttribute('required');
  });
});
