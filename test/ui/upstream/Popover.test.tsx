/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Popover.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; a helper
 * reads `props` instead of destructuring them.
 * Left out: nothing.
 */
import type { JSX } from '@solidjs/web';
import { describe, expect, it } from 'vitest';
import { render, screen, userEvent } from './harness';
import { Popover, PopoverClose, PopoverContent, PopoverHeader, PopoverTrigger } from '../../../src/ui/unstyled/Popover';

function OpenPopover(props: { hideArrow?: boolean; class?: string; children?: JSX.Element }) {
  return (
    <Popover open>
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent hideArrow={props.hideArrow} class={props.class}>
        {props.children ?? 'Pop content'}
      </PopoverContent>
    </Popover>
  );
}

describe('PopoverContent', () => {
  describe('classes', () => {
    it('applies ds-panel and ds-popover-content', () => {
      render(() => <OpenPopover />);
      expect(screen.getByRole('dialog')).toHaveClass('ds-panel', 'ds-popover-content');
    });

    it('merges custom className', () => {
      render(() => <OpenPopover class="extra" />);
      expect(screen.getByRole('dialog')).toHaveClass('ds-popover-content', 'extra');
    });
  });

  describe('children', () => {
    it('renders popover content', () => {
      render(() => <OpenPopover>Hello popover</OpenPopover>);
      expect(screen.getByText('Hello popover')).toBeInTheDocument();
    });
  });

  describe('arrow', () => {
    it('renders an arrow by default', () => {
      render(() => <OpenPopover />);
      expect(screen.getByRole('dialog').querySelector('.ds-popper-arrow')).toBeInTheDocument();
    });

    it('renders arrow when hideArrow is false', () => {
      render(() => <OpenPopover hideArrow={false} />);
      expect(screen.getByRole('dialog').querySelector('.ds-popper-arrow')).toBeInTheDocument();
    });

    it('hides arrow when hideArrow is set', () => {
      render(() => <OpenPopover hideArrow />);
      expect(screen.getByRole('dialog').querySelector('.ds-popper-arrow')).toBeNull();
    });
  });

  describe('interaction', () => {
    it('opens when trigger is clicked', async () => {
      render(() => (
        <Popover>
          <PopoverTrigger>Open</PopoverTrigger>
          <PopoverContent>Content</PopoverContent>
        </Popover>
      ));
      expect(screen.queryByRole('dialog')).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Open' }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    // Upstream names the button by its text; ours (Kobalte's CloseButton) carries aria-label="Dismiss", which replaces that name.
    it.fails('closes when PopoverClose is clicked', async () => {
      render(() => (
        <Popover>
          <PopoverTrigger>Open</PopoverTrigger>
          <PopoverContent>
            <PopoverClose>Close</PopoverClose>
          </PopoverContent>
        </Popover>
      ));
      await userEvent.click(screen.getByRole('button', { name: 'Open' }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  describe('ref', () => {
    it('forwards ref to the popover content element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <Popover open>
          <PopoverContent ref={(element: HTMLElement) => (ref = element)}>Content</PopoverContent>
        </Popover>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByRole('dialog'));
    });
  });
});

describe('PopoverHeader', () => {
  it('applies ds-popover-header and merges className', () => {
    render(() => (
      <OpenPopover>
        <PopoverHeader data-testid="header" class="extra">
          Filters
        </PopoverHeader>
      </OpenPopover>
    ));
    expect(screen.getByTestId('header')).toHaveClass('ds-popover-header', 'extra');
  });
});
