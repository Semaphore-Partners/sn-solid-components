/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/FormMessages.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: upstream's hook `useFormMessages(options)` is our
 * `createFormMessages(() => options)`, and `FormMessagesContext` takes a
 * function that returns the service (no `.Provider`). `act` is `flush()`.
 * `className` is `class`. A `rerender` with other children is a signal read
 * in a `Show`. Our service warns when a message has nowhere to render, as
 * upstream's does, and this repo fails a test that warns unasked, so the one
 * test that publishes with no placement mounted expects the warning. Where
 * two renderers have drawn nothing, Solid leaves empty marker text nodes, so
 * "empty" is checked as no element and no text.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { createSignal, flush, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { expectConsole, fireEvent, render, screen } from './harness';
import { FormMessagesContext } from '../../../src/ui/unstyled/form/context';
import { createFormMessages } from '../../../src/ui/unstyled/form/messages';
import type { FormMessageOptions, FormMessagesService } from '../../../src/ui/unstyled/form/messages';
import { FormMessages } from '../../../src/ui/unstyled/form/parts';

/**
 * The service has to live in the same root as the renderers. Captured while
 * the harness is built, so a test can publish into the live instance.
 */
let service: FormMessagesService;

function Harness(props: { children?: JSX.Element; options?: FormMessageOptions }) {
  const value = createFormMessages(() => props.options);
  service = value;
  return <FormMessagesContext value={() => value}>{props.children}</FormMessagesContext>;
}

/** Publish, and let the resulting render flush. */
function publish(run: (s: FormMessagesService) => void) {
  run(service);
  flush();
}

describe('FormMessages', () => {
  it('renders nothing with no form bound', () => {
    const { container } = render(() => <FormMessages offers="top" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when no message resolved to its placement', () => {
    const { container } = render(() => (
      <Harness>
        <FormMessages offers="top" />
        <FormMessages offers="toast" />
      </Harness>
    ));
    publish((s) => s.add('session', [{ text: 'queued' }]));
    // Empty but for Solid's markers: no element and no text.
    expect(container.childElementCount).toBe(0);
    expect(container.textContent).toBe('');
    expect(screen.getByText('queued')).toBeInTheDocument();
  });

  it('renders the messages that resolved to its placement', () => {
    render(() => (
      <Harness>
        <FormMessages offers="top" />
      </Harness>
    ));
    publish((s) => s.add('load', [{ text: 'scope conflict' }]));
    expect(screen.getByText('scope conflict')).toBeInTheDocument();
  });

  it('carries the level onto the card', () => {
    render(() => (
      <Harness>
        <FormMessages offers="top" />
      </Harness>
    ));
    publish((s) => s.add('load', [{ text: 'read failed', level: 'negative' }]));
    expect(screen.getByText('read failed').closest('.ds-notification')).toHaveClass('ds-notification--negative');
  });

  it('keeps publish order, oldest first', () => {
    const { container } = render(() => (
      <Harness>
        <FormMessages offers="top" />
      </Harness>
    ));
    publish((s) => s.add('load', [{ text: 'first' }, { text: 'second' }]));
    const texts = Array.from(container.querySelectorAll('.ds-notification__text')).map((el) => el.textContent);
    expect(texts).toEqual(['first', 'second']);
  });

  describe('registration', () => {
    /** Mounting is what makes a placement available to the fallback chain. */
    it("takes its bucket's messages once its placement is mounted", () => {
      const { container } = render(() => (
        <Harness>
          <FormMessages offers="bottom" class="at-bottom" />
          <FormMessages offers="actionbar" class="at-bar" />
        </Harness>
      ));
      publish((s) => s.add('action', [{ text: 'blocked' }]));
      expect(container.querySelector('.at-bottom')).toBeNull();
      expect(container.querySelector('.at-bar')).toContainElement(screen.getByText('blocked'));
    });

    it('falls back to another mounted placement when its own is absent', () => {
      const { container } = render(() => (
        <Harness>
          <FormMessages offers="bottom" class="at-bottom" />
        </Harness>
      ));
      publish((s) => s.add('action', [{ text: 'blocked' }]));
      expect(container.querySelector('.at-bottom')).toContainElement(screen.getByText('blocked'));
    });

    // A header that collapses on scroll: the message moves, not vanishes.
    it('unregisters on unmount, moving live messages elsewhere', () => {
      const [bar, setBar] = createSignal(true);
      const { container } = render(() => (
        <Harness>
          <FormMessages offers="bottom" class="at-bottom" />
          <Show when={bar()}>
            <FormMessages offers="actionbar" class="at-bar" />
          </Show>
        </Harness>
      ));
      publish((s) => s.add('action', [{ text: 'blocked' }]));
      expect(container.querySelector('.at-bar')).toContainElement(screen.getByText('blocked'));

      setBar(false);
      flush();
      expect(container.querySelector('.at-bottom')).toContainElement(screen.getByText('blocked'));
    });

    it('shows a message that had nowhere to go once a placement appears', () => {
      // With nothing mounted to take it, the service says so.
      expectConsole();
      const [bar, setBar] = createSignal(false);
      render(() => (
        <Harness>
          <Show when={bar()} fallback={<span />}>
            <FormMessages offers="actionbar" />
          </Show>
        </Harness>
      ));
      publish((s) => s.add('action', [{ text: 'blocked' }]));
      expect(screen.queryByText('blocked')).not.toBeInTheDocument();

      setBar(true);
      flush();
      expect(screen.getByText('blocked')).toBeInTheDocument();
    });
  });

  describe('dismissal', () => {
    it('gives a toast card a close button', () => {
      render(() => (
        <Harness>
          <FormMessages offers="toast" />
        </Harness>
      ));
      publish((s) => s.add('session', [{ text: 'queued' }]));
      expect(screen.getByRole('button', { name: 'Dismiss message' })).toBeInTheDocument();
    });

    it('removes the card the user closed, leaving the rest', () => {
      render(() => (
        <Harness>
          <FormMessages offers="toast" />
        </Harness>
      ));
      publish((s) => s.add('session', [{ text: 'a' }, { text: 'b' }]));
      fireEvent.click(screen.getAllByRole('button', { name: 'Dismiss message' })[0]);
      flush();
      expect(screen.queryByText('a')).not.toBeInTheDocument();
      expect(screen.getByText('b')).toBeInTheDocument();
    });

    it('offers no close button in an inline placement', () => {
      render(() => (
        <Harness>
          <FormMessages offers="top" />
        </Harness>
      ));
      publish((s) => s.add('load', [{ text: 'scope conflict' }]));
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
  });

  describe('placement', () => {
    it("portals the toast placement out of the caller's tree", () => {
      const { container } = render(() => (
        <Harness>
          <FormMessages offers="toast" />
        </Harness>
      ));
      publish((s) => s.add('session', [{ text: 'queued' }]));
      const stack = document.body.querySelector('.ds-notification-stack--toast');
      expect(stack).toBeInTheDocument();
      expect(container.contains(stack)).toBe(false);
    });

    it('keeps every other placement inline', () => {
      const { container } = render(() => (
        <Harness>
          <FormMessages offers="top" />
        </Harness>
      ));
      publish((s) => s.add('load', [{ text: 'scope conflict' }]));
      expect(container.querySelector('.ds-notification-stack--inline')).toBeInTheDocument();
    });
  });

  describe('detail', () => {
    const withDetail: FormMessageOptions = { action: { showDetail: true } };

    it('shows it when the options ask for it', () => {
      render(() => (
        <Harness options={withDetail}>
          <FormMessages offers="actionbar" />
        </Harness>
      ));
      publish((s) => s.add('action', [{ text: 'blocked', detail: 'rule X^c5e3' }]));
      expect(screen.getByText('rule X^c5e3')).toBeInTheDocument();
    });

    it('hides it by default — it names the rule and its sys_id', () => {
      render(() => (
        <Harness>
          <FormMessages offers="actionbar" />
        </Harness>
      ));
      publish((s) => s.add('action', [{ text: 'blocked', detail: 'rule X^c5e3' }]));
      expect(screen.getByText('blocked')).toBeInTheDocument();
      expect(screen.queryByText('rule X^c5e3')).not.toBeInTheDocument();
    });
  });
});
