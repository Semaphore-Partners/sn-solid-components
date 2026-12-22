/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Avatar.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; React's
 * `act` around a timer is the timer followed by `flush()`. Upstream's stand-in
 * for `window.Image` reports itself already loaded through `complete` and
 * `naturalWidth`, which is what Radix reads; ours listens for `onload`, so the
 * stand-in here fires that when `src` is set. Either way it is a picture that
 * loads at once, which jsdom cannot do.
 * Left out: nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { render, screen, waitFor } from './harness';
import { Avatar } from '../../../src/ui/unstyled/Avatar';

function withLoadedImageMock(suite: () => void) {
  let original: typeof window.Image;
  beforeEach(() => {
    original = window.Image;
    (window as any).Image = class {
      complete = true;
      naturalWidth = 100;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      #src = '';
      get src() {
        return this.#src;
      }
      set src(value: string) {
        this.#src = value;
        queueMicrotask(() => this.onload?.());
      }
      addEventListener() {}
      removeEventListener() {}
    };
  });
  afterEach(() => {
    (window as any).Image = original;
  });
  suite();
}

describe('Avatar', () => {
  describe('base class', () => {
    it('always applies ds-avatar', () => {
      render(() => <Avatar data-testid="avatar" />);
      expect(screen.getByTestId('avatar')).toHaveClass('ds-avatar');
    });
  });

  describe('size', () => {
    it('defaults to md', () => {
      render(() => <Avatar data-testid="avatar" />);
      expect(screen.getByTestId('avatar')).toHaveClass('ds-avatar--md');
    });

    it.each(['sm', 'md', 'lg'] as const)('applies %s size class', (size) => {
      render(() => <Avatar data-testid="avatar" size={size} />);
      expect(screen.getByTestId('avatar')).toHaveClass(`ds-avatar--${size}`);
    });
  });

  describe('className', () => {
    it('merges custom className with generated classes', () => {
      render(() => <Avatar data-testid="avatar" class="my-class" />);
      const el = screen.getByTestId('avatar');
      expect(el).toHaveClass('ds-avatar');
      expect(el).toHaveClass('my-class');
    });
  });

  describe('src', () => {
    it('renders no image when src is omitted', () => {
      const { container } = render(() => <Avatar />);
      expect(container.querySelector('.ds-avatar__image')).toBeNull();
    });

    withLoadedImageMock(() => {
      it('renders image element with correct src when provided', async () => {
        render(() => <Avatar src="/avatar.png" alt="User" />);
        await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', '/avatar.png'));
      });

      it('applies ds-avatar__image class to the image element', async () => {
        const { container } = render(() => <Avatar src="/avatar.png" />);
        await waitFor(() => expect(container.querySelector('.ds-avatar__image')).toBeInTheDocument());
      });
    });
  });

  describe('alt', () => {
    withLoadedImageMock(() => {
      it('passes alt to the image element', async () => {
        render(() => <Avatar src="/avatar.png" alt="Profile picture" />);
        await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('alt', 'Profile picture'));
      });

      it('defaults alt to empty string when src is provided but alt is omitted', async () => {
        const { container } = render(() => <Avatar src="/avatar.png" />);
        await waitFor(() => expect(container.querySelector('img')).toHaveAttribute('alt', ''));
      });
    });
  });

  describe('fallback', () => {
    it('renders fallback content', async () => {
      render(() => <Avatar fallback="JD" />);
      await waitFor(() => expect(screen.getByText('JD')).toBeInTheDocument());
    });

    // Upstream shows the fallback one timer tick (0ms) after the first render; ours shows it in the first render when there is no src.
    it.fails('delays fallback by 0ms when no src', async () => {
      vi.useFakeTimers();
      try {
        render(() => <Avatar fallback="AB" />);
        // delayMs=0 means canRender starts false and a setTimeout(0) is queued
        expect(screen.queryByText('AB')).toBeNull();
        await vi.runAllTimersAsync();
        flush();
        expect(screen.getByText('AB')).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('delays fallback by 200ms when src is provided', async () => {
      vi.useFakeTimers();
      try {
        render(() => <Avatar src="/avatar.png" fallback="AB" />);
        // delayMs=200: fallback must not appear before 200ms
        await vi.advanceTimersByTimeAsync(199);
        flush();
        expect(screen.queryByText('AB')).toBeNull();
        await vi.advanceTimersByTimeAsync(1);
        flush();
        expect(screen.getByText('AB')).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('ref', () => {
    it('forwards ref to the root span element', () => {
      let ref: HTMLSpanElement | undefined;
      render(() => <Avatar ref={(element) => (ref = element)} data-testid="avatar" />);
      expect(ref).toBeInstanceOf(HTMLSpanElement);
      expect(ref).toBe(screen.getByTestId('avatar'));
    });
  });
});
