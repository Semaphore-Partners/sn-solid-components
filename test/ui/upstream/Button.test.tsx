/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Button.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; sibling
 * checks skip Solid's marker nodes (`nextContent`, `previousContent`).
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import { nextContent, previousContent, render, screen, userEvent } from './harness';
import { Button } from '../../../src/ui/unstyled/Button';

describe('Button', () => {
  describe('base class', () => {
    it('always applies ds-button class', () => {
      render(() => <Button>Click me</Button>);
      expect(screen.getByRole('button')).toHaveClass('ds-button');
    });
  });

  describe('variant', () => {
    it('defaults to primary', () => {
      render(() => <Button>Click me</Button>);
      expect(screen.getByRole('button')).toHaveClass('ds-button--primary');
    });

    it.each(['primary', 'secondary', 'tertiary', 'negative', 'bare'] as const)('applies %s variant class', (variant) => {
      render(() => <Button variant={variant}>Click me</Button>);
      expect(screen.getByRole('button')).toHaveClass(`ds-button--${variant}`);
    });
  });

  describe('size', () => {
    it('defaults to md', () => {
      render(() => <Button>Click me</Button>);
      expect(screen.getByRole('button')).toHaveClass('ds-button--md');
    });

    it.each(['xs', 'sm', 'md', 'lg', 'xl'] as const)('applies %s size class', (size) => {
      render(() => <Button size={size}>Click me</Button>);
      expect(screen.getByRole('button')).toHaveClass(`ds-button--${size}`);
    });
  });

  describe('iconOnly', () => {
    it('does not apply icon class by default', () => {
      render(() => <Button>Click me</Button>);
      expect(screen.getByRole('button')).not.toHaveClass('ds-button--icon');
    });

    it('applies icon class when iconOnly is true', () => {
      render(() => (
        <Button iconOnly aria-label="Settings">
          <svg />
        </Button>
      ));
      expect(screen.getByRole('button')).toHaveClass('ds-button--icon');
    });

    it('does not apply icon class when iconOnly is false', () => {
      render(() => <Button iconOnly={false}>Click me</Button>);
      expect(screen.getByRole('button')).not.toHaveClass('ds-button--icon');
    });
  });

  describe('startIcon', () => {
    it('renders nothing before children when not provided', () => {
      render(() => <Button>Label</Button>);
      expect(screen.getByRole('button').querySelector('.ds-button__icon')).toBeNull();
    });

    it('renders icon span before children when provided', () => {
      render(() => <Button startIcon={<svg data-testid="icon" />}>Label</Button>);
      const button = screen.getByRole('button');
      const icon = button.querySelector('.ds-button__icon');
      expect(icon).toBeInTheDocument();
      expect(icon).toContainElement(screen.getByTestId('icon'));
      expect(nextContent(icon)?.textContent).toBe('Label');
    });
  });

  describe('endIcon', () => {
    it('renders nothing after children when not provided', () => {
      render(() => <Button>Label</Button>);
      expect(screen.getByRole('button').querySelector('.ds-button__icon')).toBeNull();
    });

    it('renders icon span after children when provided', () => {
      render(() => <Button endIcon={<svg data-testid="icon" />}>Label</Button>);
      const button = screen.getByRole('button');
      const icon = button.querySelector('.ds-button__icon');
      expect(icon).toBeInTheDocument();
      expect(previousContent(icon)?.textContent).toBe('Label');
    });
  });

  describe('both icons', () => {
    it('renders leading and trailing icons around children', () => {
      render(() => (
        <Button startIcon={<svg data-testid="leading" />} endIcon={<svg data-testid="trailing" />}>
          Label
        </Button>
      ));
      const button = screen.getByRole('button');
      const icons = button.querySelectorAll('.ds-button__icon');
      expect(icons).toHaveLength(2);
      expect(icons[0]).toContainElement(screen.getByTestId('leading'));
      expect(icons[1]).toContainElement(screen.getByTestId('trailing'));
    });
  });

  describe('className', () => {
    it('merges custom className with generated classes', () => {
      render(() => <Button class="custom-class">Click me</Button>);
      const button = screen.getByRole('button');
      expect(button).toHaveClass('ds-button');
      expect(button).toHaveClass('custom-class');
    });
  });

  describe('type', () => {
    it('defaults to button', () => {
      render(() => <Button>Click me</Button>);
      expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
    });

    it('accepts submit type', () => {
      render(() => <Button type="submit">Submit</Button>);
      expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
    });

    it('accepts reset type', () => {
      render(() => <Button type="reset">Reset</Button>);
      expect(screen.getByRole('button')).toHaveAttribute('type', 'reset');
    });
  });

  describe('rest props', () => {
    it('forwards arbitrary props to the button element', () => {
      render(() => <Button data-testid="my-btn">Click me</Button>);
      expect(screen.getByTestId('my-btn')).toBeInTheDocument();
    });

    it('forwards disabled', () => {
      render(() => <Button disabled>Click me</Button>);
      expect(screen.getByRole('button')).toBeDisabled();
    });

    it('does not fire onClick when disabled', async () => {
      const onClick = vi.fn();
      render(() => (
        <Button disabled onClick={onClick}>
          Click me
        </Button>
      ));
      await userEvent.click(screen.getByRole('button'));
      expect(onClick).not.toHaveBeenCalled();
    });

    it('calls onClick when clicked', async () => {
      const onClick = vi.fn();
      render(() => <Button onClick={onClick}>Click</Button>);
      await userEvent.click(screen.getByRole('button'));
      expect(onClick).toHaveBeenCalledOnce();
    });
  });

  describe('ref', () => {
    it('forwards ref to the button element', () => {
      let ref: HTMLButtonElement | undefined;
      render(() => <Button ref={(element) => (ref = element)}>Click me</Button>);
      expect(ref).toBeInstanceOf(HTMLButtonElement);
      expect(ref).toBe(screen.getByRole('button'));
    });
  });
});
