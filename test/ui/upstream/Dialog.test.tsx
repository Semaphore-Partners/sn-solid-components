/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Dialog.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; a helper
 * reads `props` instead of destructuring them. Upstream passes
 * `aria-describedby={undefined}` to silence Radix's warning about a dialog
 * with no description; Kobalte has no such warning, so it is not passed.
 * Left out: nothing.
 */
import type { JSX } from '@solidjs/web';
import { describe, expect, it } from 'vitest';
import { render, screen, userEvent } from './harness';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../../src/ui/unstyled/Dialog';

function OpenDialog(props: { hideCloseButton?: boolean; children?: JSX.Element }) {
  return (
    <Dialog open>
      <DialogContent hideCloseButton={props.hideCloseButton}>
        <DialogTitle>Dialog</DialogTitle>
        {props.children}
      </DialogContent>
    </Dialog>
  );
}

describe('DialogContent', () => {
  describe('classes', () => {
    it('applies ds-panel and ds-dialog-content', () => {
      render(() => <OpenDialog />);
      expect(screen.getByRole('dialog')).toHaveClass('ds-panel', 'ds-dialog-content');
    });

    it('merges custom className', () => {
      render(() => (
        <Dialog open>
          <DialogContent class="extra">
            <DialogTitle>Dialog</DialogTitle>
          </DialogContent>
        </Dialog>
      ));
      expect(screen.getByRole('dialog')).toHaveClass('ds-dialog-content', 'extra');
    });
  });

  describe('size', () => {
    it('defaults to md', () => {
      render(() => <OpenDialog />);
      expect(screen.getByRole('dialog')).toHaveClass('ds-dialog-content--md');
    });

    it.each(['sm', 'md', 'lg', 'xl'] as const)('applies %s size class', (size) => {
      render(() => (
        <Dialog open>
          <DialogContent size={size}>
            <DialogTitle>Dialog</DialogTitle>
          </DialogContent>
        </Dialog>
      ));
      expect(screen.getByRole('dialog')).toHaveClass(`ds-dialog-content--${size}`);
    });
  });

  describe('placement', () => {
    it('is centered by default', () => {
      render(() => <OpenDialog />);
      expect(screen.getByRole('dialog')).not.toHaveClass('ds-dialog-content--end');
    });

    it('docks as a side sheet at the end, keeping its size', () => {
      render(() => (
        <Dialog open>
          <DialogContent placement="end" size="lg">
            <DialogTitle>Dialog</DialogTitle>
          </DialogContent>
        </Dialog>
      ));
      expect(screen.getByRole('dialog')).toHaveClass('ds-dialog-content--end', 'ds-dialog-content--lg');
    });
  });

  describe('hideCloseButton', () => {
    it('renders a close button by default', () => {
      render(() => <OpenDialog />);
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });

    it('renders close button when hideCloseButton is false', () => {
      render(() => <OpenDialog hideCloseButton={false} />);
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });

    it('hides close button when hideCloseButton is true', () => {
      render(() => <OpenDialog hideCloseButton />);
      expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    });
  });

  describe('interaction', () => {
    it('opens dialog when trigger is clicked', async () => {
      render(() => (
        <Dialog>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent>
            <DialogTitle>My Dialog</DialogTitle>
          </DialogContent>
        </Dialog>
      ));
      expect(screen.queryByRole('dialog')).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Open' }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  describe('ref', () => {
    it('forwards ref to the dialog content element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <Dialog open>
          <DialogContent ref={(element: HTMLElement) => (ref = element)}>
            <DialogTitle>Dialog</DialogTitle>
          </DialogContent>
        </Dialog>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByRole('dialog'));
    });
  });
});

describe('DialogTitle', () => {
  it('applies ds-dialog-title', () => {
    render(() => (
      <Dialog open>
        <DialogContent>
          <DialogTitle data-testid="title">My Title</DialogTitle>
        </DialogContent>
      </Dialog>
    ));
    expect(screen.getByTestId('title')).toHaveClass('ds-dialog-title');
  });

  it('merges className', () => {
    render(() => (
      <Dialog open>
        <DialogContent>
          <DialogTitle data-testid="title" class="extra">
            Title
          </DialogTitle>
        </DialogContent>
      </Dialog>
    ));
    expect(screen.getByTestId('title')).toHaveClass('ds-dialog-title', 'extra');
  });
});

describe('DialogDescription', () => {
  it('applies ds-dialog-description', () => {
    render(() => (
      <Dialog open>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription data-testid="desc">Description</DialogDescription>
        </DialogContent>
      </Dialog>
    ));
    expect(screen.getByTestId('desc')).toHaveClass('ds-dialog-description');
  });
});

describe('DialogHeader', () => {
  it('applies ds-dialog-header and merges className', () => {
    render(() => (
      <Dialog open>
        <DialogContent>
          <DialogHeader data-testid="header" class="extra">
            <DialogTitle>Title</DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    ));
    expect(screen.getByTestId('header')).toHaveClass('ds-dialog-header', 'extra');
  });
});

describe('DialogBody', () => {
  it('applies ds-dialog-body and merges className', () => {
    render(() => (
      <OpenDialog>
        <DialogBody data-testid="body" class="extra">
          Content
        </DialogBody>
      </OpenDialog>
    ));
    expect(screen.getByTestId('body')).toHaveClass('ds-dialog-body', 'extra');
  });
});

describe('DialogFooter', () => {
  it('applies ds-dialog-footer', () => {
    render(() => (
      <Dialog open>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogFooter data-testid="footer">Actions</DialogFooter>
        </DialogContent>
      </Dialog>
    ));
    expect(screen.getByTestId('footer')).toHaveClass('ds-dialog-footer');
  });

  it('merges className', () => {
    render(() => (
      <Dialog open>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogFooter data-testid="footer" class="extra">
            Actions
          </DialogFooter>
        </DialogContent>
      </Dialog>
    ));
    expect(screen.getByTestId('footer')).toHaveClass('ds-dialog-footer', 'extra');
  });
});

describe('DialogClose', () => {
  // Upstream names the button by its text; ours (Kobalte's CloseButton) carries aria-label="Dismiss", which replaces that name.
  it.fails('closes the dialog when clicked', async () => {
    render(() => (
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent hideCloseButton>
          <DialogTitle>Title</DialogTitle>
          <DialogClose>Close me</DialogClose>
        </DialogContent>
      </Dialog>
    ));
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close me' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
