/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Boolean.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `booleanWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('boolean')`, see ./widgets.fixture.ts).
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { render, screen, userEvent } from './harness';
import { widgetOf } from './widgets.fixture';

const booleanWidget = widgetOf('boolean');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'active',
    schema: { type: 'boolean' },
    value: false,
    setValue: vi.fn(),
    ...overrides,
  };
}

describe('booleanWidget', () => {
  describe('checked state', () => {
    it('is checked when ctx.value is true', () => {
      render(() => booleanWidget(makeCtx({ value: true })));
      expect(screen.getByRole('checkbox')).toBeChecked();
    });

    it("is checked when ctx.value is the string 'true'", () => {
      render(() => booleanWidget(makeCtx({ value: 'true' })));
      expect(screen.getByRole('checkbox')).toBeChecked();
    });

    it('is unchecked when ctx.value is false', () => {
      render(() => booleanWidget(makeCtx({ value: false })));
      expect(screen.getByRole('checkbox')).not.toBeChecked();
    });

    it('is unchecked when ctx.value is undefined', () => {
      render(() => booleanWidget(makeCtx({ value: undefined })));
      expect(screen.getByRole('checkbox')).not.toBeChecked();
    });

    it("is unchecked when ctx.value is the string 'false'", () => {
      render(() => booleanWidget(makeCtx({ value: 'false' })));
      expect(screen.getByRole('checkbox')).not.toBeChecked();
    });
  });

  describe('onCheckedChange', () => {
    it('calls ctx.setValue(true) when checked', async () => {
      const setValue = vi.fn();
      render(() => booleanWidget(makeCtx({ value: false, setValue })));
      await userEvent.click(screen.getByRole('checkbox'));
      expect(setValue).toHaveBeenCalledWith(true);
    });

    it('calls ctx.setValue(false) when unchecked', async () => {
      const setValue = vi.fn();
      render(() => booleanWidget(makeCtx({ value: true, setValue })));
      await userEvent.click(screen.getByRole('checkbox'));
      expect(setValue).toHaveBeenCalledWith(false);
    });
  });

  describe('disabled', () => {
    it('disables checkbox when ui:disabled is true', () => {
      render(() => booleanWidget(makeCtx({ ui: { 'ui:disabled': true } })));
      expect(screen.getByRole('checkbox')).toBeDisabled();
    });
  });

  describe('readOnly', () => {
    it('marks checkbox aria-readonly (not disabled) when ui:readonly is true', () => {
      render(() => booleanWidget(makeCtx({ ui: { 'ui:readonly': true } })));
      const checkbox = screen.getByRole('checkbox');
      expect(checkbox).toHaveAttribute('aria-readonly', 'true');
      expect(checkbox).not.toBeDisabled();
    });

    it('marks checkbox aria-readonly (not disabled) when schema.readOnly is true', () => {
      render(() => booleanWidget(makeCtx({ schema: { type: 'boolean', readOnly: true } as never })));
      const checkbox = screen.getByRole('checkbox');
      expect(checkbox).toHaveAttribute('aria-readonly', 'true');
      expect(checkbox).not.toBeDisabled();
    });

    it('does not call setValue when read-only and clicked', async () => {
      const setValue = vi.fn();
      render(() => booleanWidget(makeCtx({ value: false, setValue, ui: { 'ui:readonly': true } })));
      await userEvent.click(screen.getByRole('checkbox'));
      expect(setValue).not.toHaveBeenCalled();
    });
  });

  describe('label', () => {
    it('renders the label from schema.title', () => {
      render(() => booleanWidget(makeCtx({ schema: { type: 'boolean', title: 'Is Active' } })));
      expect(screen.getByText('Is Active')).toBeInTheDocument();
    });

    it('falls back to ctx.name for the label', () => {
      render(() => booleanWidget(makeCtx({ name: 'is_enabled' })));
      expect(screen.getByText('is_enabled')).toBeInTheDocument();
    });
  });

  describe('required', () => {
    it('marks the checkbox as aria-required when ctx.required is true', () => {
      // Radix Checkbox renders <button role="checkbox" aria-required="true">.
      render(() => booleanWidget(makeCtx({ required: true })));
      expect(screen.getByRole('checkbox')).toHaveAttribute('aria-required', 'true');
    });
  });

  describe('wrapper', () => {
    it('applies ds-form__field--boolean modifier', () => {
      const { container } = render(() => booleanWidget(makeCtx()));
      expect(container.querySelector('.ds-form__field--boolean')).toBeInTheDocument();
    });

    it('applies data-field from ctx.name', () => {
      const { container } = render(() => booleanWidget(makeCtx({ name: 'my_flag' })));
      expect(container.querySelector("[data-field='my_flag']")).toBeInTheDocument();
    });

    it('applies extra class from ctx.ui.class', () => {
      const { container } = render(() => booleanWidget(makeCtx({ ui: { class: 'my-extra-class' } })));
      expect(container.querySelector('.ds-form__field--boolean.my-extra-class')).toBeInTheDocument();
    });
  });

  describe('hint tooltip', () => {
    it('renders without error when hint is present', () => {
      expect(() =>
        render(() => booleanWidget(makeCtx({ schema: { type: 'boolean', description: 'Tooltip hint' } }))),
      ).not.toThrow();
    });
  });

  describe('required', () => {
    it('marks the checkbox aria-required when required and editable', () => {
      render(() => booleanWidget(makeCtx({ required: true })));
      expect(screen.getByRole('checkbox')).toHaveAttribute('aria-required', 'true');
    });

    it('omits aria-required when not required', () => {
      render(() => booleanWidget(makeCtx({ required: false })));
      expect(screen.getByRole('checkbox')).not.toHaveAttribute('aria-required');
    });

    it('omits aria-required on a read-only field', () => {
      render(() => booleanWidget(makeCtx({ required: true, ui: { 'ui:readonly': true } })));
      expect(screen.getByRole('checkbox')).not.toHaveAttribute('aria-required');
    });
  });
});
