/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/ScrollArea.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`, and `viewportClassName` is
 * `viewportClass`; a ref is a callback. The scrollbar test's name and comment
 * speak of Radix, which draws its own scrollbars; ours scrolls with the
 * browser's, and the test (that it mounts without throwing) holds either way.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { ScrollArea } from '../../../src/ui/unstyled/ScrollArea';

describe('ScrollArea', () => {
  describe('base class', () => {
    it('always applies ds-scroll-root to the root', () => {
      const { container } = render(() => <ScrollArea />);
      expect(container.firstChild).toHaveClass('ds-scroll-root');
    });
  });

  describe('viewport', () => {
    it('renders a viewport with ds-scroll-viewport class', () => {
      const { container } = render(() => <ScrollArea />);
      expect(container.querySelector('.ds-scroll-viewport')).toBeInTheDocument();
    });

    it('merges viewportClassName onto the viewport element', () => {
      const { container } = render(() => <ScrollArea viewportClass="custom-vp" />);
      expect(container.querySelector('.ds-scroll-viewport')).toHaveClass('ds-scroll-viewport', 'custom-vp');
    });
  });

  describe('scrollbars', () => {
    it('mounts without error (Radix only renders scrollbars on overflow)', () => {
      // Radix ScrollArea only renders scrollbar DOM nodes when the content
      // overflows, which never happens in jsdom (no layout computation).
      // Verify the root renders cleanly.
      expect(() =>
        render(() => (
          <ScrollArea>
            <div>Content</div>
          </ScrollArea>
        )),
      ).not.toThrow();
    });
  });

  describe('children', () => {
    it('renders children inside the viewport', () => {
      render(() => (
        <ScrollArea>
          <p>Scrollable content</p>
        </ScrollArea>
      ));
      expect(screen.getByText('Scrollable content')).toBeInTheDocument();
    });
  });

  describe('className', () => {
    it('merges custom className on the root', () => {
      const { container } = render(() => <ScrollArea class="extra" />);
      expect(container.firstChild).toHaveClass('ds-scroll-root', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the root element', () => {
      let ref: HTMLDivElement | undefined;
      const { container } = render(() => <ScrollArea ref={(element) => (ref = element)} />);
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(container.firstChild);
    });
  });
});
