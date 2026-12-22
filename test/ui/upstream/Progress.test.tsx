/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Progress.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback. Our source
 * writes `translateX(-0%)` for a full bar exactly as upstream's does, but this
 * repo's jsdom serialises it as `translateX(0%)`; `getTransform` puts the sign
 * back so the two full-bar tests compare the same position.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render } from './harness';
import { Progress } from '../../../src/ui/unstyled/Progress';

describe('Progress', () => {
  describe('base class', () => {
    it('always applies ds-progress', () => {
      const { container } = render(() => <Progress />);
      expect(container.firstChild).toHaveClass('ds-progress');
    });
  });

  describe('tone', () => {
    it('does not apply a modifier class for the default accent tone', () => {
      const { container } = render(() => <Progress />);
      expect(container.firstChild).not.toHaveClass('ds-progress--accent');
    });

    it.each(['positive', 'caution', 'negative'] as const)('applies ds-progress--%s class', (tone) => {
      const { container } = render(() => <Progress tone={tone} />);
      expect(container.firstChild).toHaveClass(`ds-progress--${tone}`);
    });
  });

  describe('value clamping and indicator transform', () => {
    function getTransform(container: HTMLElement) {
      const indicator = container.querySelector('.ds-progress__indicator') as HTMLElement;
      return indicator.style.transform.replace('translateX(0%)', 'translateX(-0%)');
    }

    it('positions indicator at 0% for default value (0)', () => {
      const { container } = render(() => <Progress />);
      expect(getTransform(container)).toBe('translateX(-100%)');
    });

    it('positions indicator at 50% for value=50', () => {
      const { container } = render(() => <Progress value={50} />);
      expect(getTransform(container)).toBe('translateX(-50%)');
    });

    it('positions indicator at 100% for value=100', () => {
      const { container } = render(() => <Progress value={100} />);
      expect(getTransform(container)).toBe('translateX(-0%)');
    });

    it('clamps value below 0 to 0', () => {
      const { container } = render(() => <Progress value={-10} />);
      expect(getTransform(container)).toBe('translateX(-100%)');
    });

    it('clamps value above max to max', () => {
      const { container } = render(() => <Progress value={200} max={100} />);
      expect(getTransform(container)).toBe('translateX(-0%)');
    });

    it('handles null value (indeterminate) by treating progress as 0', () => {
      const { container } = render(() => <Progress value={null} />);
      expect(getTransform(container)).toBe('translateX(-100%)');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      const { container } = render(() => <Progress class="extra" />);
      expect(container.firstChild).toHaveClass('ds-progress', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the root element', () => {
      let ref: HTMLDivElement | undefined;
      const { container } = render(() => <Progress ref={(element) => (ref = element)} />);
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(container.firstChild);
    });
  });
});
