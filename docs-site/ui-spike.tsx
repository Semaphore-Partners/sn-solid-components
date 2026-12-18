// A page to look at the /ui spike in a real browser. Not part of the docs
// site's navigation; open /ui.html while `pnpm docs` runs.
import { createSignal, For } from 'solid-js';
import { render } from '@solidjs/web';
import { Button, type ButtonSize, type ButtonVariant } from '../src/ui/Button';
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
} from '../src/ui/Dialog';

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'tertiary', 'negative', 'bare'];
const SIZES: ButtonSize[] = ['xs', 'sm', 'md', 'lg', 'xl'];

function Star() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true">
      <path d="M7.5 1l1.9 4.2 4.6.5-3.4 3.1.9 4.5-4-2.3-4 2.3.9-4.5L1 5.7l4.6-.5z" fill="currentColor" />
    </svg>
  );
}

function Spike() {
  const [dark, setDark] = createSignal(false);
  const [clicks, setClicks] = createSignal(0);
  return (
    <main
      style={{
        padding: '24px',
        'min-height': '100vh',
        background: 'var(--ds-bg-surface)',
        color: 'var(--ds-text-primary)',
        'font-family': 'var(--ds-font-family-body)',
      }}
    >
      <h1>/ui spike</h1>
      <p>
        {/* The theme goes on the root element: a dialog is portalled to the
            body, outside anything nested deeper. */}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            const next = !dark();
            document.documentElement.dataset.theme = next ? 'dark' : 'light';
            setDark(next);
          }}
        >
          {dark() ? 'Light theme' : 'Dark theme'}
        </Button>{' '}
        <span id="clicks">Clicks: {clicks()}</span>
      </p>

      <h2>Button</h2>
      <For each={SIZES}>
        {(size) => (
          <p style={{ display: 'flex', gap: '8px', 'align-items': 'center' }}>
            <For each={VARIANTS}>
              {(variant) => (
                <Button variant={variant} size={size} onClick={() => setClicks((count) => count + 1)}>
                  {variant} {size}
                </Button>
              )}
            </For>
            <Button size={size} startIcon={<Star />}>
              Icon
            </Button>
            <Button size={size} variant="secondary" iconOnly aria-label="Favourite">
              <Star />
            </Button>
            <Button size={size} disabled>
              Disabled
            </Button>
          </p>
        )}
      </For>

      <h2>Dialog</h2>
      <p style={{ display: 'flex', gap: '8px' }}>
        <Dialog>
          <DialogTrigger as={Button} variant="primary" id="open-dialog">
            Open dialog
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete the record?</DialogTitle>
              <DialogDescription>This removes INC0010001 and can't be undone.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <p>The record's work notes and attachments go with it.</p>
            </DialogBody>
            <DialogFooter>
              <DialogClose as={Button} variant="secondary">
                Cancel
              </DialogClose>
              <DialogClose as={Button} variant="negative">
                Delete
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog>
          <DialogTrigger as={Button} variant="secondary" id="open-sheet">
            Open side sheet
          </DialogTrigger>
          <DialogContent placement="end" size="sm">
            <DialogTitle>Details</DialogTitle>
            <DialogDescription>A sheet docked at the inline end.</DialogDescription>
          </DialogContent>
        </Dialog>
      </p>
    </main>
  );
}

render(() => <Spike />, document.getElementById('root')!);
