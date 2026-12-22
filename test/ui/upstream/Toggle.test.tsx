/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Toggle.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; `Toggle`'s
 * `onPressedChange` is our `onChange`. Radix's `type="single"` on the group
 * has no counterpart, because one-at-a-time is Kobalte's default (`multiple`
 * is the opt-in), so it is dropped.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, userEvent } from './harness';
import { Toggle, ToggleGroup, ToggleGroupItem } from '../../../src/ui/unstyled/Toggle';

describe('Toggle', () => {
  describe('base class', () => {
    it('always applies ds-toggle', () => {
      render(() => <Toggle>B</Toggle>);
      expect(screen.getByRole('button')).toHaveClass('ds-toggle');
    });
  });

  describe('pressed state', () => {
    it('is unpressed by default', () => {
      render(() => <Toggle>B</Toggle>);
      expect(screen.getByRole('button')).toHaveAttribute('data-state', 'off');
    });

    it('reflects pressed state when defaultPressed is true', () => {
      render(() => <Toggle defaultPressed>B</Toggle>);
      expect(screen.getByRole('button')).toHaveAttribute('data-state', 'on');
    });

    it('toggles on click', async () => {
      const onPressedChange = vi.fn();
      render(() => <Toggle onChange={onPressedChange}>B</Toggle>);
      await userEvent.click(screen.getByRole('button'));
      expect(onPressedChange).toHaveBeenCalledWith(true);
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => <Toggle class="extra">B</Toggle>);
      expect(screen.getByRole('button')).toHaveClass('ds-toggle', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the button element', () => {
      let ref: HTMLButtonElement | undefined;
      render(() => <Toggle ref={(element) => (ref = element)}>B</Toggle>);
      expect(ref).toBeInstanceOf(HTMLButtonElement);
      expect(ref).toBe(screen.getByRole('button'));
    });
  });
});

describe('ToggleGroup', () => {
  describe('base class', () => {
    it('always applies ds-toggle-group', () => {
      render(() => (
        <ToggleGroup data-testid="group">
          <ToggleGroupItem value="a">A</ToggleGroupItem>
        </ToggleGroup>
      ));
      expect(screen.getByTestId('group')).toHaveClass('ds-toggle-group');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => (
        <ToggleGroup data-testid="group" class="extra">
          <ToggleGroupItem value="a">A</ToggleGroupItem>
        </ToggleGroup>
      ));
      expect(screen.getByTestId('group')).toHaveClass('ds-toggle-group', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the group element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <ToggleGroup ref={(element: HTMLElement) => (ref = element)} data-testid="group">
          <ToggleGroupItem value="a">A</ToggleGroupItem>
        </ToggleGroup>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByTestId('group'));
    });
  });
});

describe('ToggleGroupItem', () => {
  describe('base class', () => {
    it('always applies ds-toggle', () => {
      render(() => (
        <ToggleGroup>
          <ToggleGroupItem value="a" data-testid="item">
            A
          </ToggleGroupItem>
        </ToggleGroup>
      ));
      expect(screen.getByTestId('item')).toHaveClass('ds-toggle');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => (
        <ToggleGroup>
          <ToggleGroupItem value="a" data-testid="item" class="extra">
            A
          </ToggleGroupItem>
        </ToggleGroup>
      ));
      expect(screen.getByTestId('item')).toHaveClass('ds-toggle', 'extra');
    });
  });

  describe('selection', () => {
    it('reflects active state when its value is the group value', () => {
      render(() => (
        <ToggleGroup defaultValue="a">
          <ToggleGroupItem value="a" data-testid="item-a">
            A
          </ToggleGroupItem>
          <ToggleGroupItem value="b" data-testid="item-b">
            B
          </ToggleGroupItem>
        </ToggleGroup>
      ));
      expect(screen.getByTestId('item-a')).toHaveAttribute('data-state', 'on');
      expect(screen.getByTestId('item-b')).toHaveAttribute('data-state', 'off');
    });
  });

  describe('ref', () => {
    it('forwards ref to the button element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <ToggleGroup>
          <ToggleGroupItem value="a" ref={(element: HTMLElement) => (ref = element)} data-testid="item">
            A
          </ToggleGroupItem>
        </ToggleGroup>
      ));
      expect(ref).toBeInstanceOf(HTMLButtonElement);
      expect(ref).toBe(screen.getByTestId('item'));
    });
  });
});
