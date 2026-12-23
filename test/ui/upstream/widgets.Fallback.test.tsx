/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Fallback.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `fallbackWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('fallback')`, see ./widgets.fixture.ts).
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { render, screen } from './harness';
import { widgetOf } from './widgets.fixture';

const fallbackWidget = widgetOf('fallback');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'testfield',
    schema: { type: 'string' },
    value: undefined,
    setValue: vi.fn(),
    ...overrides,
  };
}

describe('fallbackWidget', () => {
  describe('display value resolution', () => {
    it('shows displayValue when provided', () => {
      render(() => fallbackWidget(makeCtx({ displayValue: 'Human Name', value: 'raw_id' })));
      expect(screen.getByText('Human Name')).toBeInTheDocument();
    });

    it('shows value when displayValue is absent', () => {
      render(() => fallbackWidget(makeCtx({ value: 'direct value' })));
      expect(screen.getByText('direct value')).toBeInTheDocument();
    });

    it('shows em-dash for null value', () => {
      render(() => fallbackWidget(makeCtx({ value: null as unknown as undefined })));
      expect(screen.getByText('—')).toBeInTheDocument();
    });

    it('shows em-dash for undefined value', () => {
      render(() => fallbackWidget(makeCtx({ value: undefined })));
      expect(screen.getByText('—')).toBeInTheDocument();
    });

    it('shows em-dash for empty string value', () => {
      render(() => fallbackWidget(makeCtx({ value: '' })));
      expect(screen.getByText('—')).toBeInTheDocument();
    });

    it('coerces numeric value to string', () => {
      render(() => fallbackWidget(makeCtx({ value: 42 })));
      expect(screen.getByText('42')).toBeInTheDocument();
    });

    it('coerces boolean value to string', () => {
      render(() => fallbackWidget(makeCtx({ value: true })));
      expect(screen.getByText('true')).toBeInTheDocument();
    });
  });

  describe('structure', () => {
    it('renders ds-form__fallback div', () => {
      const { container } = render(() => fallbackWidget(makeCtx({ value: 'x' })));
      expect(container.querySelector('.ds-form__fallback')).toBeInTheDocument();
    });

    it('applies fallback modifier to the field wrapper', () => {
      const { container } = render(() => fallbackWidget(makeCtx({ value: 'x' })));
      expect(container.querySelector('.ds-form__field--fallback')).toBeInTheDocument();
    });

    it('sets data-field attribute to ctx.name', () => {
      const { container } = render(() => fallbackWidget(makeCtx({ name: 'my_field', value: 'x' })));
      expect(container.querySelector("[data-field='my_field']")).toBeInTheDocument();
    });
  });
});
