/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/ReadOnlyValue.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { ReadOnlyValue } from '../../../src/ui/unstyled/ReadOnlyValue';

describe('ReadOnlyValue', () => {
  it('renders the value text', () => {
    render(() => <ReadOnlyValue value="Hello" />);
    expect(screen.getByDisplayValue('Hello')).toBeInTheDocument();
  });

  it('carries a data-readonly marker', () => {
    const { container } = render(() => <ReadOnlyValue value="Hello" />);
    expect(container.querySelector('.ds-form__readonly-value')).toHaveAttribute('data-readonly', 'true');
  });

  it('renders an em dash for an empty value', () => {
    const { container } = render(() => <ReadOnlyValue value="" />);
    expect(container.firstChild).toHaveValue('—');
  });

  it('renders an em dash for a whitespace-only value', () => {
    const { container } = render(() => <ReadOnlyValue value="   " />);
    expect(container.firstChild).toHaveValue('—');
  });

  it('mirrors name onto data-field-value', () => {
    const { container } = render(() => <ReadOnlyValue value="Hello" name="status" />);
    expect(container.querySelector('.ds-form__readonly-value')).toHaveAttribute('data-field-value', 'status');
  });

  it('applies an extra className', () => {
    const { container } = render(() => <ReadOnlyValue value="Hello" class="extra" />);
    expect(container.querySelector('.ds-form__readonly-value.extra')).toBeInTheDocument();
  });
});
