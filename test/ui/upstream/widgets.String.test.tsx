/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/String.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `stringWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('string')`, see ./widgets.fixture.ts); React's
 * `change` on an input is the DOM's `input` event, so edits are fired as
 * `fireEvent.input`; `FieldA11yContext` takes a function that returns the
 * field's labelling, and has no `.Provider`.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { fireEvent, render, screen } from './harness';
import { widgetOf } from './widgets.fixture';
import { FieldA11yContext } from '../../../src/ui/unstyled/FieldWrapper';

const stringWidget = widgetOf('string');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'testfield',
    schema: { type: 'string' },
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

describe('stringWidget', () => {
  describe('input element', () => {
    it('renders a text input', () => {
      render(() => stringWidget(makeCtx()));
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    it('binds value from ctx.value', () => {
      render(() => stringWidget(makeCtx({ value: 'hello' })));
      expect(screen.getByRole('textbox')).toHaveValue('hello');
    });

    it('shows the display value of a field the schema marks read-only', () => {
      render(() =>
        stringWidget(
          makeCtx({
            schema: { type: 'string', readOnly: true },
            value: '9e7f9864532023004247ddeeff7b121f',
            displayValue: 'Incident: INC0000601',
          }),
        ),
      );
      expect(screen.getByRole('textbox')).toHaveValue('Incident: INC0000601');
    });

    it('shows empty string when ctx.value is undefined', () => {
      render(() => stringWidget(makeCtx({ value: undefined })));
      expect(screen.getByRole('textbox')).toHaveValue('');
    });

    it('sets name attribute from ctx.name', () => {
      render(() => stringWidget(makeCtx({ name: 'first_name' })));
      expect(screen.getByRole('textbox')).toHaveAttribute('name', 'first_name');
    });

    it("marks the input invalid via the field's a11y context", () => {
      render(() => (
        <FieldA11yContext value={() => ({ id: 'f1', hintId: undefined, describedBy: undefined, invalid: true })}>
          {stringWidget(makeCtx({ errors: ['Required'] }))}
        </FieldA11yContext>
      ));
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('is not invalid without errors', () => {
      render(() => stringWidget(makeCtx()));
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    });

    it('is not invalid outside a field, even with ctx.errors set', () => {
      render(() => stringWidget(makeCtx({ errors: ['Required'] })));
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    });
  });

  describe('field a11y wiring', () => {
    it("takes its id and aria-describedby from the field's a11y context", () => {
      render(() => (
        <FieldA11yContext
          value={() => ({
            id: 'field-testfield',
            hintId: 'field-testfield-hint',
            describedBy: 'field-testfield-hint',
            invalid: false,
          })}
        >
          {stringWidget(makeCtx())}
        </FieldA11yContext>
      ));
      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('id', 'field-testfield');
      expect(input).toHaveAttribute('aria-describedby', 'field-testfield-hint');
    });

    it('associates the label with the control via htmlFor', () => {
      render(() => (
        <FieldA11yContext
          value={() => ({ id: 'field-testfield', hintId: undefined, describedBy: undefined, invalid: false })}
        >
          {stringWidget(makeCtx({ schema: { type: 'string', title: 'Name' } }))}
        </FieldA11yContext>
      ));
      expect(screen.getByLabelText('Name')).toBe(screen.getByRole('textbox'));
    });

    it('has no id/describedby outside a field (standalone render)', () => {
      render(() => stringWidget(makeCtx()));
      const input = screen.getByRole('textbox');
      expect(input).not.toHaveAttribute('id');
      expect(input).not.toHaveAttribute('aria-describedby');
    });
  });

  describe('onChange', () => {
    it('calls ctx.setValue with the new string value', () => {
      const setValue = vi.fn();
      render(() => stringWidget(makeCtx({ setValue })));
      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'typed' } });
      expect(setValue).toHaveBeenCalledWith('typed');
    });
  });

  describe('schema-driven attributes', () => {
    it('forwards maxLength from schema', () => {
      render(() => stringWidget(makeCtx({ schema: { type: 'string', maxLength: 50 } })));
      expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '50');
    });

    it('does not set maxLength when absent from schema', () => {
      render(() => stringWidget(makeCtx()));
      expect(screen.getByRole('textbox')).not.toHaveAttribute('maxlength');
    });

    it('forwards minLength from schema', () => {
      render(() => stringWidget(makeCtx({ schema: { type: 'string', minLength: 3 } })));
      expect(screen.getByRole('textbox')).toHaveAttribute('minlength', '3');
    });

    it('forwards pattern from schema', () => {
      render(() => stringWidget(makeCtx({ schema: { type: 'string', pattern: '^[a-z]+$' } })));
      expect(screen.getByRole('textbox')).toHaveAttribute('pattern', '^[a-z]+$');
    });
  });

  describe('disabled / readOnly', () => {
    it('sets readOnly via ui:readonly', () => {
      render(() => stringWidget(makeCtx({ ui: { 'ui:readonly': true } })));
      expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
    });

    it('sets readOnly via schema.readOnly', () => {
      render(() => stringWidget(makeCtx({ schema: { type: 'string', readOnly: true } as never })));
      expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
    });

    it('sets disabled via ui:disabled', () => {
      render(() => stringWidget(makeCtx({ ui: { 'ui:disabled': true } })));
      expect(screen.getByRole('textbox')).toBeDisabled();
    });
  });

  describe('placeholder', () => {
    it('forwards placeholder from ui:placeholder', () => {
      render(() => stringWidget(makeCtx({ ui: { 'ui:placeholder': 'Enter text…' } })));
      expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'Enter text…');
    });
  });

  describe('required', () => {
    it('sets required attribute when ctx.required is true', () => {
      render(() => stringWidget(makeCtx({ required: true })));
      expect(screen.getByRole('textbox')).toHaveAttribute('required');
    });

    it('shows required marker in label', () => {
      const { container } = render(() => stringWidget(makeCtx({ required: true })));
      expect(container.querySelector('.ds-form__required-marker')).toBeInTheDocument();
    });
  });

  describe('label', () => {
    it('renders label from schema.title', () => {
      render(() => stringWidget(makeCtx({ schema: { type: 'string', title: 'Full Name' } })));
      const label = document.querySelector('.ds-form__label');
      expect(label?.textContent).toContain('Full Name');
    });

    it('falls back to ctx.name when no schema.title', () => {
      render(() => stringWidget(makeCtx({ name: 'email_addr' })));
      const label = document.querySelector('.ds-form__label');
      expect(label?.textContent).toContain('email_addr');
    });
  });

  describe('hint tooltip', () => {
    it('renders without error when schema.description is set', () => {
      expect(() =>
        render(() => stringWidget(makeCtx({ schema: { type: 'string', description: 'Helper text' } }))),
      ).not.toThrow();
    });
  });
});
