/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Separator.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { Separator } from '../../../src/ui/unstyled/Separator';

describe('Separator', () => {
  describe('base class', () => {
    it('always applies ds-separator', () => {
      render(() => <Separator />);
      expect(screen.getByRole('separator')).toHaveClass('ds-separator');
    });
  });

  describe('orientation', () => {
    it('defaults to horizontal', () => {
      render(() => <Separator />);
      expect(screen.getByRole('separator')).toHaveAttribute('data-orientation', 'horizontal');
    });

    it('applies vertical orientation', () => {
      render(() => <Separator orientation="vertical" />);
      expect(screen.getByRole('separator')).toHaveAttribute('data-orientation', 'vertical');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => <Separator class="my-sep" />);
      expect(screen.getByRole('separator')).toHaveClass('ds-separator', 'my-sep');
    });
  });

  describe('ref', () => {
    it('forwards ref to the separator element', () => {
      let ref: HTMLDivElement | undefined;
      render(() => <Separator ref={(element) => (ref = element)} />);
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByRole('separator'));
    });
  });
});
