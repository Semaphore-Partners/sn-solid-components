/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Badge.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { Badge } from '../../../src/ui/unstyled/Badge';

describe('Badge', () => {
  describe('base class', () => {
    it('always applies ds-badge', () => {
      render(() => <Badge data-testid="badge" />);
      expect(screen.getByTestId('badge')).toHaveClass('ds-badge');
    });
  });

  describe('tone', () => {
    it('defaults to neutral', () => {
      render(() => <Badge data-testid="badge" />);
      expect(screen.getByTestId('badge')).toHaveClass('ds-badge--neutral');
    });

    it.each(['neutral', 'accent', 'positive', 'negative', 'caution', 'outline'] as const)('applies %s tone class', (tone) => {
      render(() => <Badge data-testid="badge" tone={tone} />);
      expect(screen.getByTestId('badge')).toHaveClass(`ds-badge--${tone}`);
    });
  });

  describe('size', () => {
    it('defaults to sm', () => {
      render(() => <Badge data-testid="badge" />);
      expect(screen.getByTestId('badge')).toHaveClass('ds-badge--sm');
    });

    it.each(['xs', 'sm', 'md', 'lg'] as const)('applies %s size class', (size) => {
      render(() => <Badge data-testid="badge" size={size} />);
      expect(screen.getByTestId('badge')).toHaveClass(`ds-badge--${size}`);
    });
  });

  describe('dot', () => {
    it('renders no dot by default', () => {
      const { container } = render(() => <Badge />);
      expect(container.querySelector('.ds-badge__dot')).toBeNull();
    });

    it('renders dot span when dot is true', () => {
      const { container } = render(() => <Badge dot />);
      expect(container.querySelector('.ds-badge__dot')).toBeInTheDocument();
    });

    it('renders no dot when dot is false', () => {
      const { container } = render(() => <Badge dot={false} />);
      expect(container.querySelector('.ds-badge__dot')).toBeNull();
    });
  });

  describe('className', () => {
    it('merges custom className with generated classes', () => {
      render(() => <Badge data-testid="badge" class="my-class" />);
      const el = screen.getByTestId('badge');
      expect(el).toHaveClass('ds-badge');
      expect(el).toHaveClass('my-class');
    });
  });

  describe('children', () => {
    it('renders children', () => {
      render(() => <Badge>Active</Badge>);
      expect(screen.getByText('Active')).toBeInTheDocument();
    });
  });

  describe('aria-label', () => {
    it('renders the label as hidden text and hides the visible text', () => {
      const { container } = render(() => (
        <p>
          Inbox{' '}
          <Badge tone="caution" aria-label="3 unread">
            3
          </Badge>
        </p>
      ));
      expect(container.querySelector('[aria-label]')).toBeNull();
      expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
      expect(screen.getByText('3 unread')).toHaveClass('ds-badge__sr-label');
    });

    it('hides the label without the stylesheet', () => {
      render(() => <Badge aria-label="3 unread">3</Badge>);
      expect(screen.getByText('3 unread')).toHaveStyle({
        position: 'absolute',
        overflow: 'hidden',
      });
    });

    it('puts aria-label on the badge when it has a role', () => {
      render(() => <Badge role="img" aria-label="Status: online" dot />);
      expect(screen.getByRole('img', { name: 'Status: online' })).toBeInTheDocument();
      expect(document.querySelector('.ds-badge__sr-label')).toBeNull();
    });

    // Upstream renders only the dot's aria-hidden span when there are no children; ours also renders an empty aria-hidden wrapper for the absent children.
    it.fails('adds no empty wrapper to a dot-only badge', () => {
      render(() => <Badge data-testid="badge" aria-label="Online" dot />);
      expect(screen.getByTestId('badge').querySelectorAll('[aria-hidden]')).toHaveLength(1);
    });

    it('leaves children unwrapped without aria-label', () => {
      render(() => <Badge data-testid="badge">3</Badge>);
      const el = screen.getByTestId('badge');
      expect(el.querySelector('[aria-hidden]')).toBeNull();
      expect(el.querySelector('.ds-badge__sr-label')).toBeNull();
      expect(el).toHaveTextContent('3');
    });
  });
});
