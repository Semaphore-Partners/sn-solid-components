/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Textarea.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback. The field
 * context is provided Solid 2's way, as the context itself with a `value`, and
 * that value is a function returning the field's labelling, where React's is
 * the object.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { FieldA11yContext } from '../../../src/ui/unstyled/FieldWrapper';
import { Textarea } from '../../../src/ui/unstyled/Textarea';

describe('Textarea', () => {
  describe('base class', () => {
    it('always applies ds-textarea', () => {
      render(() => <Textarea />);
      expect(screen.getByRole('textbox')).toHaveClass('ds-textarea');
    });
  });

  describe('invalid', () => {
    it('does not set aria-invalid by default', () => {
      render(() => <Textarea />);
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    });

    it('sets aria-invalid when invalid is true', () => {
      render(() => <Textarea invalid />);
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('does not set aria-invalid when invalid is false', () => {
      render(() => <Textarea invalid={false} />);
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    });
  });

  describe('className', () => {
    it('merges custom className with generated classes', () => {
      render(() => <Textarea class="extra" />);
      expect(screen.getByRole('textbox')).toHaveClass('ds-textarea', 'extra');
    });
  });

  describe('rest props', () => {
    it('forwards arbitrary props', () => {
      render(() => <Textarea data-testid="ta" />);
      expect(screen.getByTestId('ta')).toBeInTheDocument();
    });

    it('forwards placeholder', () => {
      render(() => <Textarea placeholder="Enter text" />);
      expect(screen.getByPlaceholderText('Enter text')).toBeInTheDocument();
    });
  });

  describe('ref', () => {
    it('forwards ref to the textarea element', () => {
      let ref: HTMLTextAreaElement | undefined;
      render(() => <Textarea ref={(element) => (ref = element)} />);
      expect(ref).toBeInstanceOf(HTMLTextAreaElement);
      expect(ref).toBe(screen.getByRole('textbox'));
    });
  });

  describe('field a11y context', () => {
    it('takes id/aria-describedby/aria-invalid from the nearest field', () => {
      render(() => (
        <FieldA11yContext
          value={() => ({
            id: 'f1',
            hintId: 'f1-hint',
            describedBy: 'f1-hint',
            invalid: true,
          })}
        >
          <Textarea />
        </FieldA11yContext>
      ));
      const textarea = screen.getByRole('textbox');
      expect(textarea).toHaveAttribute('id', 'f1');
      expect(textarea).toHaveAttribute('aria-describedby', 'f1-hint');
      expect(textarea).toHaveAttribute('aria-invalid', 'true');
    });

    it("lets an explicit prop win over the field's context", () => {
      render(() => (
        <FieldA11yContext
          value={() => ({
            id: 'f1',
            hintId: undefined,
            describedBy: 'f1-hint',
            invalid: true,
          })}
        >
          <Textarea id="own-id" invalid={false} />
        </FieldA11yContext>
      ));
      const textarea = screen.getByRole('textbox');
      expect(textarea).toHaveAttribute('id', 'own-id');
      expect(textarea).not.toHaveAttribute('aria-invalid');
    });

    it('has no id/describedby/invalid outside a field', () => {
      render(() => <Textarea />);
      const textarea = screen.getByRole('textbox');
      expect(textarea).not.toHaveAttribute('id');
      expect(textarea).not.toHaveAttribute('aria-describedby');
      expect(textarea).not.toHaveAttribute('aria-invalid');
    });
  });
});
