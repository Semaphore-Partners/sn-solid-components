/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/NavigationMenu.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuViewport,
} from '../../../src/ui/unstyled/NavigationMenu';

function BasicNav() {
  return (
    <NavigationMenu data-testid="root">
      <NavigationMenuList data-testid="list">
        <NavigationMenuItem>
          <NavigationMenuTrigger data-testid="trigger">Products</NavigationMenuTrigger>
          <NavigationMenuContent data-testid="content">Overview</NavigationMenuContent>
        </NavigationMenuItem>
        {/* Link as a direct nav item (not inside Content) so it always renders */}
        <NavigationMenuItem>
          <NavigationMenuLink href="#" data-testid="link">
            Home
          </NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
      <NavigationMenuViewport class="ds-nav-viewport" />
    </NavigationMenu>
  );
}

describe('NavigationMenu', () => {
  describe('base class', () => {
    it('applies ds-nav-root', () => {
      render(() => <BasicNav />);
      expect(screen.getByTestId('root')).toHaveClass('ds-nav-root');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => (
        <NavigationMenu data-testid="root" class="extra">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuLink href="#">Link</NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      ));
      expect(screen.getByTestId('root')).toHaveClass('ds-nav-root', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the root nav element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <NavigationMenu ref={(element) => (ref = element)} data-testid="root">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuLink href="#">Link</NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      ));
      expect(ref).toBe(screen.getByTestId('root'));
    });
  });
});

describe('NavigationMenuList', () => {
  it('applies ds-nav-list', () => {
    render(() => <BasicNav />);
    expect(screen.getByTestId('list')).toHaveClass('ds-nav-list');
  });

  it('merges className', () => {
    render(() => (
      <NavigationMenu>
        <NavigationMenuList data-testid="list" class="extra">
          <NavigationMenuItem>
            <NavigationMenuLink href="#">Link</NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ));
    expect(screen.getByTestId('list')).toHaveClass('ds-nav-list', 'extra');
  });
});

describe('NavigationMenuTrigger', () => {
  it('applies ds-nav-trigger', () => {
    render(() => <BasicNav />);
    expect(screen.getByTestId('trigger')).toHaveClass('ds-nav-trigger');
  });

  it('renders children and a caret icon', () => {
    render(() => <BasicNav />);
    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveTextContent('Products');
    expect(trigger.querySelector('.ds-nav-trigger__caret')).toBeInTheDocument();
  });

  it('merges className', () => {
    render(() => (
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger data-testid="trigger" class="extra">
              Item
            </NavigationMenuTrigger>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ));
    expect(screen.getByTestId('trigger')).toHaveClass('ds-nav-trigger', 'extra');
  });

  it('forwards ref to the trigger button', () => {
    let ref: HTMLButtonElement | undefined;
    render(() => (
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger ref={(element) => (ref = element)} data-testid="trigger">
              Item
            </NavigationMenuTrigger>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ));
    expect(ref).toBeInstanceOf(HTMLButtonElement);
    expect(ref).toBe(screen.getByTestId('trigger'));
  });
});

describe('NavigationMenuLink', () => {
  it('applies ds-nav-link', () => {
    render(() => <BasicNav />);
    expect(screen.getByTestId('link')).toHaveClass('ds-nav-link');
  });

  it('merges className', () => {
    render(() => (
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuLink href="#" data-testid="link" class="extra">
              Link
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ));
    expect(screen.getByTestId('link')).toHaveClass('ds-nav-link', 'extra');
  });

  it('forwards ref', () => {
    let ref: HTMLAnchorElement | undefined;
    render(() => (
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuLink href="#" ref={(element) => (ref = element)} data-testid="link">
              Link
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ));
    expect(ref).toBeInstanceOf(HTMLAnchorElement);
    expect(ref).toBe(screen.getByTestId('link'));
  });
});

describe('NavigationMenuViewport', () => {
  it('mounts without error inside a NavigationMenu', () => {
    expect(() => render(() => <BasicNav />)).not.toThrow();
  });

  it('accepts a custom className without error', () => {
    expect(() =>
      render(() => (
        <NavigationMenu>
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuLink href="#">Link</NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
          <NavigationMenuViewport class="extra" />
        </NavigationMenu>
      )),
    ).not.toThrow();
  });
});
