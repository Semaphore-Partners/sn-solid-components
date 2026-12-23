/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/HoverCard.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; a helper
 * reads `props` instead of destructuring them.
 * Left out: nothing.
 */
import type { JSX } from '@solidjs/web';
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '../../../src/ui/unstyled/HoverCard';

function OpenHoverCard(props: { hideArrow?: boolean; class?: string; children?: JSX.Element }) {
  return (
    <HoverCard open>
      <HoverCardTrigger>Hover me</HoverCardTrigger>
      <HoverCardContent hideArrow={props.hideArrow} class={props.class}>
        {props.children ?? 'Card content'}
      </HoverCardContent>
    </HoverCard>
  );
}

describe('HoverCardContent', () => {
  describe('classes', () => {
    it('applies ds-panel and ds-hovercard-content', () => {
      render(() => <OpenHoverCard />);
      // HoverCard content has no ARIA role by default; query by class
      expect(document.querySelector('.ds-hovercard-content')).toHaveClass('ds-panel', 'ds-hovercard-content');
    });

    it('merges custom className', () => {
      render(() => <OpenHoverCard class="extra" />);
      expect(document.querySelector('.ds-hovercard-content')).toHaveClass('ds-hovercard-content', 'extra');
    });
  });

  describe('children', () => {
    it('renders hover card content', () => {
      render(() => <OpenHoverCard>User profile</OpenHoverCard>);
      expect(screen.getByText('User profile')).toBeInTheDocument();
    });
  });

  describe('arrow', () => {
    it('renders an arrow by default', () => {
      render(() => <OpenHoverCard />);
      expect(document.querySelector('.ds-hovercard-content .ds-popper-arrow')).toBeInTheDocument();
    });

    it('renders arrow when hideArrow is false', () => {
      render(() => <OpenHoverCard hideArrow={false} />);
      expect(document.querySelector('.ds-hovercard-content .ds-popper-arrow')).toBeInTheDocument();
    });

    it('hides arrow when hideArrow is set', () => {
      render(() => <OpenHoverCard hideArrow />);
      expect(document.querySelector('.ds-hovercard-content .ds-popper-arrow')).toBeNull();
    });
  });

  describe('ref', () => {
    it('forwards ref to the hover card content element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <HoverCard open>
          <HoverCardTrigger>Hover me</HoverCardTrigger>
          <HoverCardContent ref={(element: HTMLElement) => (ref = element)}>Content</HoverCardContent>
        </HoverCard>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(document.querySelector('.ds-hovercard-content'));
    });
  });
});
