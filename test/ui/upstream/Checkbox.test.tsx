/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Checkbox.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { Checkbox } from '../../../src/ui/unstyled/Checkbox';

describe('Checkbox', () => {
  describe('base class', () => {
    it('always applies ds-checkbox to the control', () => {
      render(() => <Checkbox />);
      expect(screen.getByRole('checkbox')).toHaveClass('ds-checkbox');
    });
  });

  describe('no label', () => {
    it('renders bare checkbox without a wrapper label', () => {
      const { container } = render(() => <Checkbox />);
      expect(container.querySelector('.ds-checkbox-row')).toBeNull();
    });
  });

  describe('with label', () => {
    it('wraps checkbox in a label with ds-checkbox-row', () => {
      const { container } = render(() => <Checkbox label="Remember me" />);
      const row = container.querySelector('.ds-checkbox-row');
      expect(row).toBeInTheDocument();
      expect(row?.tagName).toBe('LABEL');
    });

    it('renders the label text', () => {
      render(() => <Checkbox label="Remember me" />);
      expect(screen.getByText('Remember me')).toBeInTheDocument();
    });

    it('associates label with checkbox via id', () => {
      render(() => <Checkbox id="remember" label="Remember me" />);
      const label = screen.getByText('Remember me').closest('label');
      expect(label).toHaveAttribute('for', 'remember');
    });

    it('sets data-disabled on the wrapper when disabled', () => {
      render(() => <Checkbox label="Accept" disabled />);
      const label = screen.getByText('Accept').closest('label');
      expect(label).toHaveAttribute('data-disabled');
    });

    it('does not set data-disabled when not disabled', () => {
      render(() => <Checkbox label="Accept" />);
      const label = screen.getByText('Accept').closest('label');
      expect(label).not.toHaveAttribute('data-disabled');
    });
  });

  describe('indeterminate icon', () => {
    it('renders a different indicator icon for indeterminate vs checked', () => {
      const { container: c1 } = render(() => <Checkbox checked="indeterminate" />);
      const { container: c2 } = render(() => <Checkbox checked={true} />);
      const indicator1 = c1.querySelector('.ds-checkbox__indicator');
      const indicator2 = c2.querySelector('.ds-checkbox__indicator');
      // Both branches render an SVG but with different paths
      expect(indicator1?.innerHTML).not.toBe(indicator2?.innerHTML);
    });
  });

  describe('className', () => {
    it('merges custom className on the checkbox control', () => {
      render(() => <Checkbox class="extra" />);
      expect(screen.getByRole('checkbox')).toHaveClass('ds-checkbox', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the checkbox button element', () => {
      let ref: HTMLButtonElement | undefined;
      render(() => <Checkbox ref={(element) => (ref = element)} />);
      expect(ref).toBeInstanceOf(HTMLButtonElement);
      expect(ref).toBe(screen.getByRole('checkbox'));
    });
  });
});
