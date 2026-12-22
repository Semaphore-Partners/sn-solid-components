/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Heading.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { Heading } from '../../../src/ui/unstyled/Heading';

describe('Heading', () => {
  describe('base class', () => {
    it('always applies ds-heading', () => {
      render(() => <Heading data-testid="heading" />);
      expect(screen.getByTestId('heading')).toHaveClass('ds-heading');
    });
  });

  describe('level', () => {
    it('defaults to h1', () => {
      render(() => <Heading>Title</Heading>);
      const el = screen.getByText('Title');
      expect(el.tagName).toBe('H1');
      expect(el).toHaveClass('ds-heading--h1');
    });

    it.each([1, 2, 3, 4, 5, 6] as const)('renders an h%s tag for level %s', (level) => {
      render(() => <Heading level={level}>Title</Heading>);
      const el = screen.getByText('Title');
      expect(el.tagName).toBe(`H${level}`);
      expect(el).toHaveClass(`ds-heading--h${level}`);
    });
  });

  describe('className', () => {
    it('merges custom className with generated classes', () => {
      render(() => <Heading data-testid="heading" class="my-class" />);
      const el = screen.getByTestId('heading');
      expect(el).toHaveClass('ds-heading');
      expect(el).toHaveClass('my-class');
    });
  });

  describe('children', () => {
    it('renders children', () => {
      render(() => <Heading>Page title</Heading>);
      expect(screen.getByText('Page title')).toBeInTheDocument();
    });
  });
});
