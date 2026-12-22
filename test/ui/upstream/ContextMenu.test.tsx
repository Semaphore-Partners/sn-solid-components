/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/ContextMenu.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; the helper
 * takes the menu's children as a function, so they are created inside the
 * rendered tree.
 * Left out: nothing.
 */
import type { JSX } from '@solidjs/web';
import { describe, expect, it } from 'vitest';
import { render, screen, userEvent } from './harness';
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '../../../src/ui/unstyled/ContextMenu';

async function renderOpenContextMenu(children: () => JSX.Element) {
  render(() => (
    <ContextMenu>
      <ContextMenuTrigger data-testid="ctx-trigger">Right-click me</ContextMenuTrigger>
      <ContextMenuContent>{children()}</ContextMenuContent>
    </ContextMenu>
  ));
  await userEvent.pointer({
    keys: '[MouseRight]',
    target: screen.getByTestId('ctx-trigger'),
  });
}

async function renderOpenContextMenuWithSub() {
  render(() => (
    <ContextMenu>
      <ContextMenuTrigger data-testid="ctx-trigger">Right-click</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuSub>
          <ContextMenuSubTrigger data-testid="sub">More</ContextMenuSubTrigger>
          <ContextMenuSubContent>
            <ContextMenuItem>Sub Action</ContextMenuItem>
          </ContextMenuSubContent>
        </ContextMenuSub>
      </ContextMenuContent>
    </ContextMenu>
  ));
  await userEvent.pointer({
    keys: '[MouseRight]',
    target: screen.getByTestId('ctx-trigger'),
  });
}

describe('ContextMenuContent', () => {
  describe('classes', () => {
    it('applies ds-panel and ds-menu-content when open', async () => {
      await renderOpenContextMenu(() => <ContextMenuItem>Action</ContextMenuItem>);
      expect(document.querySelector('.ds-menu-content')).toHaveClass('ds-panel', 'ds-menu-content');
    });
  });

  describe('interaction', () => {
    it('opens on right-click of the trigger area', async () => {
      render(() => (
        <ContextMenu>
          <ContextMenuTrigger data-testid="trigger">Right-click area</ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem>Action</ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      ));
      expect(document.querySelector('.ds-menu-content')).toBeNull();
      await userEvent.pointer({
        keys: '[MouseRight]',
        target: screen.getByTestId('trigger'),
      });
      expect(document.querySelector('.ds-menu-content')).toBeInTheDocument();
    });
  });
});

describe('ContextMenuItem', () => {
  describe('classes', () => {
    it('applies ds-menu-item', async () => {
      await renderOpenContextMenu(() => <ContextMenuItem data-testid="item">Action</ContextMenuItem>);
      expect(screen.getByTestId('item')).toHaveClass('ds-menu-item');
    });

    it('merges custom className', async () => {
      await renderOpenContextMenu(() => (
        <ContextMenuItem data-testid="item" class="extra">
          Action
        </ContextMenuItem>
      ));
      expect(screen.getByTestId('item')).toHaveClass('ds-menu-item', 'extra');
    });
  });

  describe('shortcut', () => {
    it('renders no shortcut span when omitted', async () => {
      await renderOpenContextMenu(() => <ContextMenuItem data-testid="item">Action</ContextMenuItem>);
      expect(screen.getByTestId('item').querySelector('.ds-menu-item__shortcut')).toBeNull();
    });

    it('renders shortcut span when provided', async () => {
      await renderOpenContextMenu(() => (
        <ContextMenuItem data-testid="item" shortcut="⌘C">
          Copy
        </ContextMenuItem>
      ));
      const shortcut = screen.getByTestId('item').querySelector('.ds-menu-item__shortcut');
      expect(shortcut).toBeInTheDocument();
      expect(shortcut?.textContent).toBe('⌘C');
    });
  });

  describe('variant', () => {
    it('does not set data-variant for bare variant', async () => {
      await renderOpenContextMenu(() => <ContextMenuItem data-testid="item">Action</ContextMenuItem>);
      expect(screen.getByTestId('item')).not.toHaveAttribute('data-variant');
    });

    it('sets data-variant=negative for negative variant', async () => {
      await renderOpenContextMenu(() => (
        <ContextMenuItem data-testid="item" variant="negative">
          Delete
        </ContextMenuItem>
      ));
      expect(screen.getByTestId('item')).toHaveAttribute('data-variant', 'negative');
    });
  });

  describe('ref', () => {
    it('forwards ref to the item element', async () => {
      let ref: HTMLElement | undefined;
      await renderOpenContextMenu(() => (
        <ContextMenuItem ref={(element: HTMLElement) => (ref = element)} data-testid="item">
          Action
        </ContextMenuItem>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByTestId('item'));
    });
  });
});

describe('ContextMenuCheckboxItem', () => {
  it('applies ds-menu-checkbox-item', async () => {
    await renderOpenContextMenu(() => (
      <ContextMenuCheckboxItem data-testid="item" checked>
        Bookmarks
      </ContextMenuCheckboxItem>
    ));
    expect(screen.getByTestId('item')).toHaveClass('ds-menu-checkbox-item');
  });

  it('renders an indicator', async () => {
    await renderOpenContextMenu(() => (
      <ContextMenuCheckboxItem data-testid="item" checked>
        Bookmarks
      </ContextMenuCheckboxItem>
    ));
    expect(screen.getByTestId('item').querySelector('.ds-menu-item__indicator')).toBeInTheDocument();
  });
});

describe('ContextMenuRadioItem', () => {
  it('applies ds-menu-radio-item', async () => {
    await renderOpenContextMenu(() => (
      <ContextMenuRadioGroup value="a">
        <ContextMenuRadioItem value="a" data-testid="item">
          Option A
        </ContextMenuRadioItem>
      </ContextMenuRadioGroup>
    ));
    expect(screen.getByTestId('item')).toHaveClass('ds-menu-radio-item');
  });
});

describe('ContextMenuLabel', () => {
  it('applies ds-menu-label', async () => {
    await renderOpenContextMenu(() => <ContextMenuLabel data-testid="label">Section</ContextMenuLabel>);
    expect(screen.getByTestId('label')).toHaveClass('ds-menu-label');
  });
});

describe('ContextMenuSeparator', () => {
  it('applies ds-menu-separator', async () => {
    await renderOpenContextMenu(() => <ContextMenuSeparator data-testid="sep" />);
    expect(screen.getByTestId('sep')).toHaveClass('ds-menu-separator');
  });
});

describe('ContextMenuSubTrigger', () => {
  it('applies ds-menu-subtrigger', async () => {
    await renderOpenContextMenuWithSub();
    expect(screen.getByTestId('sub')).toHaveClass('ds-menu-subtrigger');
  });

  it('renders a chevron icon', async () => {
    await renderOpenContextMenuWithSub();
    expect(screen.getByTestId('sub').querySelector('.ds-menu-subtrigger__chevron')).toBeInTheDocument();
  });
});
