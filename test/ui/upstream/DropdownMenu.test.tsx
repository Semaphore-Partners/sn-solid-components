/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/DropdownMenu.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; a helper
 * reads `props` instead of destructuring them.
 * Left out: nothing.
 */
import type { JSX } from '@solidjs/web';
import { describe, expect, it } from 'vitest';
import { render, screen, userEvent } from './harness';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../../../src/ui/unstyled/DropdownMenu';

function OpenMenu(props: { children: JSX.Element }) {
  return (
    <DropdownMenu open onOpenChange={() => {}}>
      <DropdownMenuTrigger>Open</DropdownMenuTrigger>
      <DropdownMenuContent>{props.children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

describe('DropdownMenuContent', () => {
  describe('classes', () => {
    it('applies ds-panel and ds-menu-content when open', () => {
      render(() => (
        <OpenMenu>
          <DropdownMenuItem>Action</DropdownMenuItem>
        </OpenMenu>
      ));
      expect(document.querySelector('.ds-menu-content')).toHaveClass('ds-panel', 'ds-menu-content');
    });
  });

  describe('interaction', () => {
    it('opens when trigger is clicked', async () => {
      render(() => (
        <DropdownMenu>
          <DropdownMenuTrigger>Open</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Action</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ));
      expect(document.querySelector('.ds-menu-content')).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Open' }));
      expect(document.querySelector('.ds-menu-content')).toBeInTheDocument();
    });
  });
});

describe('DropdownMenuItem', () => {
  describe('classes', () => {
    it('applies ds-menu-item', () => {
      render(() => (
        <OpenMenu>
          <DropdownMenuItem data-testid="item">Action</DropdownMenuItem>
        </OpenMenu>
      ));
      expect(screen.getByTestId('item')).toHaveClass('ds-menu-item');
    });

    it('merges custom className', () => {
      render(() => (
        <OpenMenu>
          <DropdownMenuItem data-testid="item" class="extra">
            Action
          </DropdownMenuItem>
        </OpenMenu>
      ));
      expect(screen.getByTestId('item')).toHaveClass('ds-menu-item', 'extra');
    });
  });

  describe('shortcut', () => {
    it('renders no shortcut span when shortcut is not provided', () => {
      render(() => (
        <OpenMenu>
          <DropdownMenuItem data-testid="item">Action</DropdownMenuItem>
        </OpenMenu>
      ));
      expect(screen.getByTestId('item').querySelector('.ds-menu-item__shortcut')).toBeNull();
    });

    it('renders shortcut span when shortcut is provided', () => {
      render(() => (
        <OpenMenu>
          <DropdownMenuItem data-testid="item" shortcut="⌘K">
            Action
          </DropdownMenuItem>
        </OpenMenu>
      ));
      const shortcut = screen.getByTestId('item').querySelector('.ds-menu-item__shortcut');
      expect(shortcut).toBeInTheDocument();
      expect(shortcut?.textContent).toBe('⌘K');
    });
  });

  describe('variant', () => {
    it('does not set data-variant for bare variant', () => {
      render(() => (
        <OpenMenu>
          <DropdownMenuItem data-testid="item">Action</DropdownMenuItem>
        </OpenMenu>
      ));
      expect(screen.getByTestId('item')).not.toHaveAttribute('data-variant');
    });

    it('sets data-variant=negative for negative variant', () => {
      render(() => (
        <OpenMenu>
          <DropdownMenuItem data-testid="item" variant="negative">
            Delete
          </DropdownMenuItem>
        </OpenMenu>
      ));
      expect(screen.getByTestId('item')).toHaveAttribute('data-variant', 'negative');
    });
  });

  describe('ref', () => {
    it('forwards ref to the item element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <OpenMenu>
          <DropdownMenuItem ref={(element: HTMLElement) => (ref = element)} data-testid="item">
            Action
          </DropdownMenuItem>
        </OpenMenu>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByTestId('item'));
    });
  });
});

describe('DropdownMenuCheckboxItem', () => {
  it('applies ds-menu-checkbox-item', () => {
    render(() => (
      <OpenMenu>
        <DropdownMenuCheckboxItem data-testid="item" checked>
          Dark mode
        </DropdownMenuCheckboxItem>
      </OpenMenu>
    ));
    expect(screen.getByTestId('item')).toHaveClass('ds-menu-checkbox-item');
  });

  it('merges className', () => {
    render(() => (
      <OpenMenu>
        <DropdownMenuCheckboxItem data-testid="item" checked class="extra">
          Dark mode
        </DropdownMenuCheckboxItem>
      </OpenMenu>
    ));
    expect(screen.getByTestId('item')).toHaveClass('ds-menu-checkbox-item', 'extra');
  });

  it('renders an indicator', () => {
    render(() => (
      <OpenMenu>
        <DropdownMenuCheckboxItem data-testid="item" checked>
          Dark mode
        </DropdownMenuCheckboxItem>
      </OpenMenu>
    ));
    expect(screen.getByTestId('item').querySelector('.ds-menu-item__indicator')).toBeInTheDocument();
  });
});

describe('DropdownMenuRadioItem', () => {
  it('applies ds-menu-radio-item', () => {
    render(() => (
      <OpenMenu>
        <DropdownMenuRadioGroup value="a">
          <DropdownMenuRadioItem value="a" data-testid="item">
            Option A
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </OpenMenu>
    ));
    expect(screen.getByTestId('item')).toHaveClass('ds-menu-radio-item');
  });
});

describe('DropdownMenuLabel', () => {
  it('applies ds-menu-label', () => {
    render(() => (
      <OpenMenu>
        <DropdownMenuLabel data-testid="label">Section</DropdownMenuLabel>
      </OpenMenu>
    ));
    expect(screen.getByTestId('label')).toHaveClass('ds-menu-label');
  });
});

describe('DropdownMenuSeparator', () => {
  it('applies ds-menu-separator', () => {
    render(() => (
      <OpenMenu>
        <DropdownMenuSeparator data-testid="sep" />
      </OpenMenu>
    ));
    expect(screen.getByTestId('sep')).toHaveClass('ds-menu-separator');
  });
});

describe('DropdownMenuSubTrigger', () => {
  // SubTrigger must be inside DropdownMenuSub
  function OpenMenuWithSub() {
    return (
      <DropdownMenu open onOpenChange={() => {}}>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger data-testid="sub">More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Sub Action</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  it('applies ds-menu-subtrigger', () => {
    render(() => <OpenMenuWithSub />);
    expect(screen.getByTestId('sub')).toHaveClass('ds-menu-subtrigger');
  });

  it('renders a chevron icon', () => {
    render(() => <OpenMenuWithSub />);
    expect(screen.getByTestId('sub').querySelector('.ds-menu-subtrigger__chevron')).toBeInTheDocument();
  });

  it('wraps children alongside the chevron', () => {
    render(() => <OpenMenuWithSub />);
    expect(screen.getByTestId('sub')).toHaveTextContent('More');
  });
});
