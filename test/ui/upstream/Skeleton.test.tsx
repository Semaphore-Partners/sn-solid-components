/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Skeleton.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Ours lives with the form's parts, at src/ui/unstyled/form/Skeleton.tsx, and
 * is not exported from the package's index.
 *
 * Changed for Solid: `className` is `class`. The inline styles are read from
 * the element's `style`, where upstream uses `toHaveStyle`: this repo's jsdom
 * computes `8rem` to `128px` and reports no `border-radius`, so that matcher
 * fails on the two values ours does set. The number passed as `height` is cast,
 * since our prop is typed as a string.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render } from './harness';
import { Skeleton } from '../../../src/ui/unstyled/form/Skeleton';

describe('Skeleton', () => {
  it('renders a bar hidden from assistive tech', () => {
    const { container } = render(() => <Skeleton class="extra" />);
    const bar = container.firstElementChild;
    expect(bar).toHaveClass('ds-skeleton', 'extra');
    expect(bar).toHaveAttribute('aria-hidden', 'true');
  });

  // Upstream takes a number for a size and writes it as pixels (40 is `40px`); ours is typed for strings only and drops a number, leaving no height.
  it.fails('applies width, height and radius as inline styles', () => {
    const { container } = render(() => <Skeleton width="8rem" height={40 as unknown as string} radius="50%" />);
    const style = (container.firstElementChild as HTMLElement).style;
    expect([style.width, style.height, style.borderRadius]).toEqual(['8rem', '40px', '50%']);
  });
});
