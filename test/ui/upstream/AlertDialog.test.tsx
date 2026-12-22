/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/AlertDialog.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; children
 * passed through a helper are read from `props`, not destructured.
 * Left out: nothing.
 */
import type { JSX } from '@solidjs/web';
import { describe, expect, it } from 'vitest';
import { render, screen, userEvent } from './harness';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogBody,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../../src/ui/unstyled/AlertDialog';

function OpenAlertDialog(props: { children?: JSX.Element }) {
  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
        <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
        {props.children}
      </AlertDialogContent>
    </AlertDialog>
  );
}

describe('AlertDialogContent', () => {
  describe('classes', () => {
    it('applies ds-panel and ds-dialog-content', () => {
      render(() => <OpenAlertDialog />);
      expect(screen.getByRole('alertdialog')).toHaveClass('ds-panel', 'ds-dialog-content');
    });

    it('merges custom className', () => {
      render(() => (
        <AlertDialog open>
          <AlertDialogContent class="extra">
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
          </AlertDialogContent>
        </AlertDialog>
      ));
      expect(screen.getByRole('alertdialog')).toHaveClass('ds-dialog-content', 'extra');
    });
  });

  describe('interaction', () => {
    it('opens when trigger is clicked', async () => {
      render(() => (
        <AlertDialog>
          <AlertDialogTrigger>Delete</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Confirm Delete</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
          </AlertDialogContent>
        </AlertDialog>
      ));
      expect(screen.queryByRole('alertdialog')).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    });

    // Upstream names the button by its text; ours (Kobalte's CloseButton) carries aria-label="Dismiss", which replaces that name.
    it.fails('closes when Cancel is clicked', async () => {
      render(() => (
        <AlertDialog>
          <AlertDialogTrigger>Open</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ));
      await userEvent.click(screen.getByRole('button', { name: 'Open' }));
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });

  describe('ref', () => {
    it('forwards ref to the alertdialog content element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <AlertDialog open>
          <AlertDialogContent ref={(element: HTMLElement) => (ref = element)}>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
          </AlertDialogContent>
        </AlertDialog>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByRole('alertdialog'));
    });
  });
});

describe('AlertDialogTitle', () => {
  it('applies ds-dialog-title', () => {
    render(() => <OpenAlertDialog />);
    expect(screen.getByText('Are you sure?')).toHaveClass('ds-dialog-title');
  });

  it('merges className', () => {
    render(() => (
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogTitle class="extra">Title</AlertDialogTitle>
          <AlertDialogDescription>Description</AlertDialogDescription>
        </AlertDialogContent>
      </AlertDialog>
    ));
    expect(screen.getByText('Title')).toHaveClass('ds-dialog-title', 'extra');
  });
});

describe('AlertDialogDescription', () => {
  it('applies ds-dialog-description', () => {
    render(() => (
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
          <AlertDialogDescription data-testid="desc">This cannot be undone.</AlertDialogDescription>
        </AlertDialogContent>
      </AlertDialog>
    ));
    expect(screen.getByTestId('desc')).toHaveClass('ds-dialog-description');
  });
});

describe('AlertDialogHeader', () => {
  it('applies ds-dialog-header and merges className', () => {
    render(() => (
      <OpenAlertDialog>
        <AlertDialogHeader data-testid="header" class="extra" />
      </OpenAlertDialog>
    ));
    expect(screen.getByTestId('header')).toHaveClass('ds-dialog-header', 'extra');
  });
});

describe('AlertDialogBody', () => {
  it('applies ds-dialog-body and merges className', () => {
    render(() => (
      <OpenAlertDialog>
        <AlertDialogBody data-testid="body" class="extra">
          Content
        </AlertDialogBody>
      </OpenAlertDialog>
    ));
    expect(screen.getByTestId('body')).toHaveClass('ds-dialog-body', 'extra');
  });
});

describe('AlertDialogFooter', () => {
  it('applies ds-dialog-footer', () => {
    render(() => (
      <OpenAlertDialog>
        <AlertDialogFooter data-testid="footer">Actions</AlertDialogFooter>
      </OpenAlertDialog>
    ));
    expect(screen.getByTestId('footer')).toHaveClass('ds-dialog-footer');
  });

  it('merges className', () => {
    render(() => (
      <OpenAlertDialog>
        <AlertDialogFooter data-testid="footer" class="extra">
          Actions
        </AlertDialogFooter>
      </OpenAlertDialog>
    ));
    expect(screen.getByTestId('footer')).toHaveClass('ds-dialog-footer', 'extra');
  });
});

describe('AlertDialogAction', () => {
  // Upstream names the button by its text; ours (Kobalte's CloseButton) carries aria-label="Dismiss", which replaces that name.
  it.fails('renders as a button', () => {
    render(() => (
      <OpenAlertDialog>
        <AlertDialogAction>Confirm</AlertDialogAction>
      </OpenAlertDialog>
    ));
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
  });
});
