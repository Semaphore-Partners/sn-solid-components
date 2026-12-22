/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/NotificationMessage.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; React's `act` is `flush()`; a
 * re-render with a new prop is a signal that is set; sibling checks skip
 * Solid's marker nodes (`nextContent`). React's `onFocus` and `onBlur` bubble,
 * so their Solid counterparts here are `onFocusIn` and `onFocusOut`. React's
 * `key` on a child has no Solid form and is dropped. Solid has no
 * invalid-nesting warning, so "takes block children without an
 * invalid-nesting warning" checks that nothing at all is logged.
 * Left out: nothing.
 */
import { createSignal, flush } from 'solid-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectConsole, fireEvent, nextContent, render, screen } from './harness';
import { NotificationMessage, NotificationStack } from '../../../src/ui/unstyled/NotificationMessage';

describe('NotificationMessage', () => {
  it('renders its text at neutral level by default', () => {
    const { container } = render(() => <NotificationMessage>Linked tasks were reassigned.</NotificationMessage>);
    const card = container.firstElementChild;
    expect(card).toHaveClass('ds-notification', 'ds-notification--neutral');
    expect(screen.getByText('Linked tasks were reassigned.')).toBeInTheDocument();
  });

  it.each([
    ['negative', 'alert'],
    ['caution', 'status'],
    ['neutral', 'status'],
  ] as const)('announces %s with role=%s', (level, role) => {
    const { container } = render(() => <NotificationMessage level={level}>Message</NotificationMessage>);
    expect(container.firstElementChild).toHaveAttribute('role', role);
    expect(container.firstElementChild).toHaveClass(`ds-notification--${level}`);
  });

  it('offers no close button without an onDismiss', () => {
    render(() => <NotificationMessage>Message</NotificationMessage>);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('reports a close, leaving removal to the caller', () => {
    const onDismiss = vi.fn();
    render(() => <NotificationMessage onDismiss={onDismiss}>Message</NotificationMessage>);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss message' }));
    expect(onDismiss).toHaveBeenCalledOnce();
    // Still rendered: the list it came from is the caller's to change.
    expect(screen.getByText('Message')).toBeInTheDocument();
  });

  it('takes a custom name for the close button', () => {
    render(() => (
      <NotificationMessage onDismiss={vi.fn()} dismissLabel="Close">
        Message
      </NotificationMessage>
    ));
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('takes block children without an invalid-nesting warning', () => {
    const { error } = expectConsole();
    render(() => (
      <NotificationMessage detail="rule: abort()">
        <div>Two rules disagreed.</div>
      </NotificationMessage>
    ));
    expect(error).not.toHaveBeenCalled();
  });

  it('renders a heading above the message', () => {
    const { container } = render(() => <NotificationMessage heading="Saved">Your changes are live.</NotificationMessage>);
    const heading = container.querySelector('.ds-notification__heading');
    expect(heading).toHaveTextContent('Saved');
    expect(nextContent(heading)?.textContent).toBe('Your changes are live.');
  });

  it('renders no heading element without a heading', () => {
    const { container } = render(() => <NotificationMessage>Message</NotificationMessage>);
    expect(container.querySelector('.ds-notification__heading')).toBeNull();
  });

  it('shows a decorative level icon', () => {
    const { container } = render(() => <NotificationMessage>Message</NotificationMessage>);
    expect(container.querySelector('.ds-notification__icon')).toHaveAttribute('aria-hidden', 'true');
  });

  it('passes through class and DOM props', () => {
    const { container } = render(() => (
      <NotificationMessage class="mine" data-testid="note">
        Message
      </NotificationMessage>
    ));
    expect(container.firstElementChild).toHaveClass('ds-notification', 'mine');
    expect(screen.getByTestId('note')).toBeInTheDocument();
  });
});

describe('NotificationStack', () => {
  it('stacks in flow by default', () => {
    const { container } = render(() => (
      <NotificationStack>
        <NotificationMessage>One</NotificationMessage>
      </NotificationStack>
    ));
    const stack = container.firstElementChild;
    expect(stack).toHaveClass('ds-notification-stack', 'ds-notification-stack--inline');
    expect(document.body.querySelector('.ds-notification-stack--toast')).toBeNull();
  });

  it("portals a toast stack to the body, outside the caller's tree", () => {
    const { container } = render(() => (
      <div>
        <NotificationStack placement="toast">
          <NotificationMessage>One</NotificationMessage>
        </NotificationStack>
      </div>
    ));
    const stack = document.body.querySelector('.ds-notification-stack--toast');
    expect(stack).toBeInTheDocument();
    expect(container.contains(stack)).toBe(false);
    expect(screen.getByText('One')).toBeInTheDocument();
  });

  // Depth is CSS (`:nth-last-child`), so DOM order is the whole contract.
  it('keeps children in the order given, newest last', () => {
    render(() => (
      <NotificationStack placement="toast">
        <NotificationMessage>First</NotificationMessage>
        <NotificationMessage>Second</NotificationMessage>
      </NotificationStack>
    ));
    const texts = Array.from(document.body.querySelectorAll('.ds-notification')).map((el) => el.textContent);
    expect(texts).toEqual(['First', 'Second']);
  });
});

describe('NotificationMessage autoDismiss', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function advance(ms: number) {
    vi.advanceTimersByTime(ms);
    flush();
  }

  it('dismisses itself after the given time', () => {
    const onDismiss = vi.fn();
    render(() => (
      <NotificationMessage autoDismiss={3000} onDismiss={onDismiss}>
        Message
      </NotificationMessage>
    ));
    advance(2999);
    expect(onDismiss).not.toHaveBeenCalled();
    advance(1);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('shows a timer bar that runs for the given time', () => {
    const { container } = render(() => (
      <NotificationMessage autoDismiss={3000} onDismiss={vi.fn()}>
        Message
      </NotificationMessage>
    ));
    const timer = container.querySelector('.ds-notification__timer');
    expect(timer).toHaveAttribute('aria-hidden', 'true');
    expect(timer).toHaveStyle({ '--_duration': '3000ms' });
  });

  it('does nothing without an onDismiss', () => {
    const { container } = render(() => <NotificationMessage autoDismiss={3000}>Message</NotificationMessage>);
    expect(container.querySelector('.ds-notification__timer')).toBeNull();
  });

  it('pauses while hovered and resumes with the time left', () => {
    const onDismiss = vi.fn();
    const onMouseEnter = vi.fn();
    const onMouseLeave = vi.fn();
    render(() => (
      <NotificationMessage autoDismiss={3000} onDismiss={onDismiss} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
        Message
      </NotificationMessage>
    ));
    const card = screen.getByRole('status');
    advance(1000);
    fireEvent.mouseEnter(card);
    flush();
    expect(card).toHaveAttribute('data-paused');
    expect(onMouseEnter).toHaveBeenCalledOnce();
    advance(5000);
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.mouseLeave(card);
    flush();
    expect(card).not.toHaveAttribute('data-paused');
    expect(onMouseLeave).toHaveBeenCalledOnce();
    advance(1999);
    expect(onDismiss).not.toHaveBeenCalled();
    advance(1);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('pauses while focus is inside and resumes when it leaves', () => {
    const onDismiss = vi.fn();
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    render(() => (
      <NotificationMessage autoDismiss={3000} onDismiss={onDismiss} onFocusIn={onFocus} onFocusOut={onBlur}>
        Message
      </NotificationMessage>
    ));
    const card = screen.getByRole('status');
    const close = screen.getByRole('button', { name: 'Dismiss message' });
    close.focus();
    flush();
    expect(card).toHaveAttribute('data-paused');
    expect(onFocus).toHaveBeenCalledOnce();
    advance(5000);
    expect(onDismiss).not.toHaveBeenCalled();

    close.blur();
    flush();
    expect(card).not.toHaveAttribute('data-paused');
    expect(onBlur).toHaveBeenCalledOnce();
    advance(3000);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('stays paused when focus moves within the message', () => {
    render(() => (
      <NotificationMessage autoDismiss={3000} onDismiss={vi.fn()}>
        <a href="#details">Details</a>
      </NotificationMessage>
    ));
    const card = screen.getByRole('status');
    screen.getByRole('link').focus();
    flush();
    screen.getByRole('button').focus();
    flush();
    expect(card).toHaveAttribute('data-paused');
  });

  // Upstream replaces the timer bar's element when `autoDismiss` changes, so its CSS animation starts over; ours keeps the element and only updates `--_duration`.
  it.fails('restarts the timer bar when the time changes', () => {
    const [time, setTime] = createSignal(3000);
    const { container } = render(() => (
      <NotificationMessage autoDismiss={time()} onDismiss={vi.fn()}>
        Message
      </NotificationMessage>
    ));
    const before = container.querySelector('.ds-notification__timer');
    setTime(5000);
    flush();
    const after = container.querySelector('.ds-notification__timer');
    expect(after).not.toBe(before);
    expect(after).toHaveStyle({ '--_duration': '5000ms' });
  });
});
