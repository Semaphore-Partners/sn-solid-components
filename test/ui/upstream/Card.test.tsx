/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Card.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { Card, CardBody, CardFooter, CardHeader, CardSubtitle, CardTitle } from '../../../src/ui/unstyled/Card';

describe('Card', () => {
  describe('base class', () => {
    it('always applies ds-card', () => {
      render(() => <Card data-testid="card" />);
      expect(screen.getByTestId('card')).toHaveClass('ds-card');
    });
  });

  describe('raised', () => {
    it('does not apply raised class by default', () => {
      render(() => <Card data-testid="card" />);
      expect(screen.getByTestId('card')).not.toHaveClass('ds-card--raised');
    });

    it('applies raised class when raised is true', () => {
      render(() => <Card data-testid="card" raised />);
      expect(screen.getByTestId('card')).toHaveClass('ds-card--raised');
    });

    it('does not apply raised class when raised is false', () => {
      render(() => <Card data-testid="card" raised={false} />);
      expect(screen.getByTestId('card')).not.toHaveClass('ds-card--raised');
    });
  });

  describe('interactive', () => {
    it('does not apply interactive class by default', () => {
      render(() => <Card data-testid="card" />);
      expect(screen.getByTestId('card')).not.toHaveClass('ds-card--interactive');
    });

    it('applies interactive class when interactive is true', () => {
      render(() => <Card data-testid="card" interactive />);
      expect(screen.getByTestId('card')).toHaveClass('ds-card--interactive');
    });

    // Styling only: the caller decides whether the card is a button.
    it('adds no role or tabIndex', () => {
      render(() => <Card data-testid="card" interactive />);
      const card = screen.getByTestId('card');
      expect(card).not.toHaveAttribute('role');
      expect(card).not.toHaveAttribute('tabindex');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => <Card data-testid="card" class="my-class" />);
      expect(screen.getByTestId('card')).toHaveClass('ds-card', 'my-class');
    });
  });

  describe('CardHeader', () => {
    it('applies ds-card__header', () => {
      render(() => <CardHeader data-testid="header" />);
      expect(screen.getByTestId('header')).toHaveClass('ds-card__header');
    });

    it('merges className', () => {
      render(() => <CardHeader data-testid="header" class="extra" />);
      expect(screen.getByTestId('header')).toHaveClass('ds-card__header', 'extra');
    });
  });

  describe('CardTitle', () => {
    it('renders as h3 with ds-card__title', () => {
      render(() => <CardTitle data-testid="title">Heading</CardTitle>);
      const el = screen.getByTestId('title');
      expect(el.tagName).toBe('H3');
      expect(el).toHaveClass('ds-card__title');
    });

    it('merges className', () => {
      render(() => (
        <CardTitle data-testid="title" class="extra">
          Heading
        </CardTitle>
      ));
      expect(screen.getByTestId('title')).toHaveClass('ds-card__title', 'extra');
    });
  });

  describe('CardSubtitle', () => {
    it('renders as p with ds-card__subtitle', () => {
      render(() => <CardSubtitle data-testid="sub">Sub</CardSubtitle>);
      const el = screen.getByTestId('sub');
      expect(el.tagName).toBe('P');
      expect(el).toHaveClass('ds-card__subtitle');
    });
  });

  describe('CardBody', () => {
    it('applies ds-card__body', () => {
      render(() => <CardBody data-testid="body" />);
      expect(screen.getByTestId('body')).toHaveClass('ds-card__body');
    });

    it('merges className', () => {
      render(() => <CardBody data-testid="body" class="extra" />);
      expect(screen.getByTestId('body')).toHaveClass('ds-card__body', 'extra');
    });
  });

  describe('CardFooter', () => {
    it('applies ds-card__footer', () => {
      render(() => <CardFooter data-testid="footer" />);
      expect(screen.getByTestId('footer')).toHaveClass('ds-card__footer');
    });

    it('merges className', () => {
      render(() => <CardFooter data-testid="footer" class="extra" />);
      expect(screen.getByTestId('footer')).toHaveClass('ds-card__footer', 'extra');
    });
  });
});
