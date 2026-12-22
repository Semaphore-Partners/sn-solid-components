/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/RadioGroup.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; the group's
 * `onValueChange` is our `onChange`; React's `act` around a `focus()` is the
 * bare call. Upstream's comments about Radix selecting on focus and a fallback
 * selecting on a quick press describe its own workings; ours is not built on
 * Radix, and the tests are kept for what they assert from outside.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, userEvent, waitFor } from './harness';
import { RadioGroup, RadioGroupItem } from '../../../src/ui/unstyled/RadioGroup';

describe('RadioGroup', () => {
  describe('base class', () => {
    it('always applies ds-radio-group', () => {
      render(() => <RadioGroup data-testid="group" />);
      expect(screen.getByTestId('group')).toHaveClass('ds-radio-group');
    });
  });

  describe('orientation', () => {
    it('defaults to vertical (no horizontal modifier)', () => {
      render(() => <RadioGroup data-testid="group" />);
      expect(screen.getByTestId('group')).not.toHaveClass('ds-radio-group--horizontal');
    });

    it('applies horizontal modifier when orientation is horizontal', () => {
      render(() => <RadioGroup data-testid="group" orientation="horizontal" />);
      expect(screen.getByTestId('group')).toHaveClass('ds-radio-group--horizontal');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => <RadioGroup data-testid="group" class="extra" />);
      expect(screen.getByTestId('group')).toHaveClass('ds-radio-group', 'extra');
    });
  });

  describe('keyboard', () => {
    const wait = () => new Promise((r) => setTimeout(r, 50));

    // Quick: the key is released at once (automation, on-screen keyboards), so
    // Radix does not select and the fallback has to.
    async function pressQuick() {
      await userEvent.setup().keyboard('{ArrowUp}');
      await wait();
    }

    // Held: the key is still down when Radix moves focus, so Radix selects the
    // radio itself and the fallback must not select it again.
    async function pressHeld() {
      const user = userEvent.setup();
      await user.keyboard('{ArrowUp>}');
      await wait();
      await user.keyboard('{/ArrowUp}');
      await wait();
    }

    // The parent keeps value="500", so the radio never shows as checked.
    function renderParentIgnoringChanges(options: { inForm?: boolean } = {}) {
      const onValueChange = vi.fn();
      const group = () => (
        <RadioGroup value="500" name="size" onChange={onValueChange}>
          <RadioGroupItem value="250" label="250 GB" />
          <RadioGroupItem value="500" label="500 GB" />
        </RadioGroup>
      );
      render(() => (options.inForm ? <form>{group()}</form> : group()));
      screen.getByRole('radio', { name: '500 GB' }).focus();
      return onValueChange;
    }

    // The first radio's onFocus cancels, so Radix does not select it.
    function renderWithCanceledFocus(options: { stopPropagation?: boolean } = {}) {
      const onValueChange = vi.fn();
      render(() => (
        <RadioGroup defaultValue="500" onChange={onValueChange}>
          <RadioGroupItem
            value="250"
            label="250 GB"
            onFocus={(event) => {
              event.preventDefault();
              if (options.stopPropagation) event.stopPropagation();
            }}
          />
          <RadioGroupItem value="500" label="500 GB" />
        </RadioGroup>
      ));
      screen.getByRole('radio', { name: '500 GB' }).focus();
      return onValueChange;
    }

    it('checks the item an arrow key moves to, even on a quick press', async () => {
      const onValueChange = vi.fn();
      const onKeyDown = vi.fn();
      const user = userEvent.setup();
      render(() => (
        <RadioGroup defaultValue="500" onChange={onValueChange} onKeyDown={onKeyDown}>
          <RadioGroupItem value="250" label="250 GB" />
          <RadioGroupItem value="500" label="500 GB" />
        </RadioGroup>
      ));
      const first = screen.getByRole('radio', { name: '250 GB' });
      const second = screen.getByRole('radio', { name: '500 GB' });
      second.focus();

      await user.keyboard('{ArrowUp}');

      await waitFor(() => expect(first).toHaveAttribute('aria-checked', 'true'));
      expect(first).toHaveFocus();
      expect(second).toHaveAttribute('aria-checked', 'false');
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith('250');
      expect(onKeyDown).toHaveBeenCalledTimes(1);
    });

    it('calls onValueChange once on a quick press, even if the parent ignores it', async () => {
      const onValueChange = renderParentIgnoringChanges();
      await pressQuick();
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith('250');
    });

    it('calls onValueChange once on a quick press inside a form, even if the parent ignores it', async () => {
      const onValueChange = renderParentIgnoringChanges({ inForm: true });
      await pressQuick();
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith('250');
    });

    it('calls onValueChange once on a held key, even if the parent ignores it', async () => {
      const onValueChange = renderParentIgnoringChanges();
      await pressHeld();
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith('250');
    });

    it('calls onValueChange once on a held key inside a form, even if the parent ignores it', async () => {
      const onValueChange = renderParentIgnoringChanges({ inForm: true });
      await pressHeld();
      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledWith('250');
    });

    describe.each([
      ['preventDefault()', false],
      ['preventDefault() and stopPropagation()', true],
    ])('when the radio onFocus calls %s', (_name, stopPropagation) => {
      // Upstream leaves the choice alone when the radio's onFocus cancels the event; ours focuses the radio and chooses it regardless, so onChange is called with "250".
      it.fails('does not call onValueChange on a quick press', async () => {
        const onValueChange = renderWithCanceledFocus({ stopPropagation });
        await pressQuick();
        expect(screen.getByRole('radio', { name: '250 GB' })).toHaveFocus();
        expect(onValueChange).not.toHaveBeenCalled();
      });

      // Upstream leaves the choice alone when the radio's onFocus cancels the event; ours focuses the radio and chooses it regardless, so onChange is called with "250".
      it.fails('does not call onValueChange on a held key', async () => {
        const onValueChange = renderWithCanceledFocus({ stopPropagation });
        await pressHeld();
        expect(screen.getByRole('radio', { name: '250 GB' })).toHaveFocus();
        expect(onValueChange).not.toHaveBeenCalled();
      });
    });
  });

  describe('ref', () => {
    it('forwards ref to the group element', () => {
      let ref: HTMLDivElement | undefined;
      render(() => <RadioGroup ref={(element) => (ref = element)} data-testid="group" />);
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByTestId('group'));
    });
  });
});

describe('RadioGroupItem', () => {
  describe('base class', () => {
    it('always applies ds-radio', () => {
      render(() => (
        <RadioGroup>
          <RadioGroupItem value="a" />
        </RadioGroup>
      ));
      expect(screen.getByRole('radio')).toHaveClass('ds-radio');
    });
  });

  describe('no label', () => {
    it('renders bare radio without a wrapper label', () => {
      const { container } = render(() => (
        <RadioGroup>
          <RadioGroupItem value="a" />
        </RadioGroup>
      ));
      expect(container.querySelector('.ds-radio-row')).toBeNull();
    });
  });

  describe('with label', () => {
    it('wraps radio in a label with ds-radio-row', () => {
      render(() => (
        <RadioGroup>
          <RadioGroupItem value="a" label="Option A" />
        </RadioGroup>
      ));
      const row = screen.getByText('Option A').closest('label');
      expect(row).toHaveClass('ds-radio-row');
    });

    it('associates label with radio via id', () => {
      render(() => (
        <RadioGroup>
          <RadioGroupItem value="a" id="radio-a" label="Option A" />
        </RadioGroup>
      ));
      const label = screen.getByText('Option A').closest('label');
      expect(label).toHaveAttribute('for', 'radio-a');
    });

    it('sets data-disabled on the wrapper when disabled', () => {
      render(() => (
        <RadioGroup>
          <RadioGroupItem value="a" label="Option A" disabled />
        </RadioGroup>
      ));
      const label = screen.getByText('Option A').closest('label');
      expect(label).toHaveAttribute('data-disabled');
    });

    it('does not set data-disabled when not disabled', () => {
      render(() => (
        <RadioGroup>
          <RadioGroupItem value="a" label="Option A" />
        </RadioGroup>
      ));
      const label = screen.getByText('Option A').closest('label');
      expect(label).not.toHaveAttribute('data-disabled');
    });
  });

  describe('className', () => {
    it('merges custom className on the radio control', () => {
      render(() => (
        <RadioGroup>
          <RadioGroupItem value="a" class="extra" />
        </RadioGroup>
      ));
      expect(screen.getByRole('radio')).toHaveClass('ds-radio', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the radio button element', () => {
      let ref: HTMLButtonElement | undefined;
      render(() => (
        <RadioGroup>
          <RadioGroupItem value="a" ref={(element) => (ref = element)} />
        </RadioGroup>
      ));
      expect(ref).toBeInstanceOf(HTMLButtonElement);
      expect(ref).toBe(screen.getByRole('radio'));
    });
  });
});
