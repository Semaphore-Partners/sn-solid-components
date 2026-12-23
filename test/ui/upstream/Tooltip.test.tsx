/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Tooltip.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; a helper
 * reads `props` instead of destructuring them. This library has no
 * `TooltipProvider`: a tooltip's timing is its own `openDelay`, `closeDelay`
 * and `skipDelayDuration`, and Kobalte shares the skip-delay window between
 * every tooltip on the page. So the helper renders no provider, and the
 * hover test gives each tooltip the timings upstream gave the provider
 * (`delayDuration={100}` is `openDelay={100}`; `disableHoverableContent` is
 * `closeDelay={0}` with `ignoreSafeArea`). Kobalte opens on `pointerenter`
 * where Radix opens on `pointermove`, and the trigger carries no
 * `data-state`, so that test checks whether the tooltip is shown. Kobalte
 * closes on a timer even with no delay and unmounts on another, so the test
 * lets 1 ms pass after the pointer leaves, where Radix closes in the same
 * tick.
 * Left out:
 * - "finds a provider from another copy of the module": it guards Radix's
 *   provider context against two copies of the module; there is no provider
 *   here to find.
 */
import type { JSX } from '@solidjs/web';
import { flush } from 'solid-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from './harness';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../src/ui/unstyled/Tooltip';

function OpenTooltip(props: { hideArrow?: boolean; class?: string; children?: JSX.Element }) {
  return (
    <Tooltip open>
      <TooltipTrigger>Hover me</TooltipTrigger>
      <TooltipContent hideArrow={props.hideArrow} class={props.class}>
        {props.children ?? 'Tip text'}
      </TooltipContent>
    </Tooltip>
  );
}

describe('TooltipContent', () => {
  function getContent() {
    return document.querySelector('.ds-tooltip-content') as HTMLElement;
  }

  describe('classes', () => {
    it('applies ds-panel and ds-tooltip-content', () => {
      render(() => <OpenTooltip />);
      expect(getContent()).toHaveClass('ds-panel', 'ds-tooltip-content');
    });

    it('merges custom className', () => {
      render(() => <OpenTooltip class="extra" />);
      expect(getContent()).toHaveClass('ds-tooltip-content', 'extra');
    });
  });

  describe('children', () => {
    it('renders tooltip content text', () => {
      render(() => <OpenTooltip>Save changes</OpenTooltip>);
      expect(getContent()).toHaveTextContent('Save changes');
    });
  });

  describe('arrow', () => {
    it('renders an arrow by default', () => {
      render(() => <OpenTooltip />);
      expect(getContent().querySelector('.ds-tooltip-arrow')).toBeInTheDocument();
    });

    it('renders arrow when hideArrow is false', () => {
      render(() => <OpenTooltip hideArrow={false} />);
      expect(getContent().querySelector('.ds-tooltip-arrow')).toBeInTheDocument();
    });

    it('hides arrow when hideArrow is set', () => {
      render(() => <OpenTooltip hideArrow />);
      expect(getContent().querySelector('.ds-tooltip-arrow')).toBeNull();
    });
  });

  describe('ref', () => {
    it('forwards ref to the tooltip content element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <Tooltip open>
          <TooltipTrigger>Hover me</TooltipTrigger>
          <TooltipContent ref={(element: HTMLElement) => (ref = element)}>Tip</TooltipContent>
        </Tooltip>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(getContent());
    });
  });
});

describe('Tooltip without a TooltipProvider', () => {
  it('renders instead of throwing', () => {
    render(() => (
      <Tooltip open>
        <TooltipTrigger>Hover me</TooltipTrigger>
        <TooltipContent>No provider</TooltipContent>
      </Tooltip>
    ));
    expect(screen.getByRole('tooltip')).toHaveTextContent('No provider');
  });
});

describe('Tooltip under a TooltipProvider, opened by hover', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function renderPair() {
    const timing = { openDelay: 100, skipDelayDuration: 300, closeDelay: 0, ignoreSafeArea: true };
    render(() => (
      <>
        <Tooltip {...timing}>
          <TooltipTrigger>First</TooltipTrigger>
          <TooltipContent>First tip</TooltipContent>
        </Tooltip>
        <Tooltip {...timing}>
          <TooltipTrigger>Second</TooltipTrigger>
          <TooltipContent>Second tip</TooltipContent>
        </Tooltip>
      </>
    ));
    return {
      first: screen.getByRole('button', { name: 'First' }),
      second: screen.getByRole('button', { name: 'Second' }),
    };
  }

  function advance(ms: number) {
    vi.advanceTimersByTime(ms);
    flush();
  }

  it("uses the provider's delayDuration and skipDelayDuration", () => {
    const { first, second } = renderPair();

    // The given delay, not the 700 ms default.
    fireEvent.pointerEnter(first);
    advance(99);
    expect(screen.queryByText('First tip')).toBeNull();
    advance(1);
    expect(screen.getByText('First tip')).toBeInTheDocument();

    // Within the shared skipDelayDuration, the next tooltip opens at once.
    fireEvent.pointerLeave(first);
    advance(0);
    advance(1);
    expect(screen.queryByText('First tip')).toBeNull();
    fireEvent.pointerEnter(second);
    flush();
    expect(screen.getByText('Second tip')).toBeInTheDocument();
  });
});
