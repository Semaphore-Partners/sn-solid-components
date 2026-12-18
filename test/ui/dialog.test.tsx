import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../src/ui/unstyled/Dialog';

let dispose: (() => void) | undefined;
function mount(view: () => unknown): void {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
}
const settle = async () => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
};

afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});

function Example(props: { onOpenChange?: (open: boolean) => void; hideCloseButton?: boolean; size?: 'sm' | 'lg' }) {
  return (
    <Dialog onOpenChange={props.onOpenChange}>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent size={props.size} hideCloseButton={props.hideCloseButton} class="mine">
        <DialogHeader>
          <DialogTitle>Delete the record?</DialogTitle>
          <DialogDescription>This can't be undone.</DialogDescription>
        </DialogHeader>
        <DialogBody>Body</DialogBody>
        <DialogFooter>Footer</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('ui Dialog', () => {
  it('renders nothing but the trigger until it opens', () => {
    mount(() => <Example />);
    expect(document.querySelector('.ds-dialog-content')).toBeNull();
    expect(document.querySelector('button')!.textContent).toBe('Open');
  });

  it('opens from the trigger with ServiceNow\'s classes, sections and names', async () => {
    const onOpenChange = vi.fn();
    mount(() => <Example onOpenChange={onOpenChange} size="lg" />);
    document.querySelector('button')!.click();
    await settle();

    const content = document.querySelector<HTMLElement>('.ds-dialog-content')!;
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(content.getAttribute('role')).toBe('dialog');
    expect([...content.classList].sort()).toEqual(
      ['ds-dialog-content', 'ds-dialog-content--lg', 'ds-panel', 'mine'].sort(),
    );
    // What ServiceNow's stylesheets select on
    expect(content.dataset.state).toBe('open');
    expect(document.querySelector<HTMLElement>('.ds-overlay')!.dataset.state).toBe('open');

    const title = content.querySelector('.ds-dialog-title')!;
    const description = content.querySelector('.ds-dialog-description')!;
    expect(title.tagName).toBe('H2');
    expect(content.getAttribute('aria-labelledby')).toBe(title.id);
    expect(content.getAttribute('aria-describedby')).toBe(description.id);
    expect(content.querySelector('.ds-dialog-header')!.contains(title)).toBe(true);
    expect(content.querySelector('.ds-dialog-body')!.textContent).toBe('Body');
    expect(content.querySelector('.ds-dialog-footer')!.textContent).toBe('Footer');
  });

  it('closes from the built-in close button', async () => {
    const onOpenChange = vi.fn();
    mount(() => <Example onOpenChange={onOpenChange} />);
    document.querySelector('button')!.click();
    await settle();
    const close = document.querySelector<HTMLButtonElement>('.ds-dialog-close')!;
    expect(close.getAttribute('aria-label')).toBe('Close');
    close.click();
    await settle();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('leaves the close button out when asked', async () => {
    mount(() => <Example hideCloseButton />);
    document.querySelector('button')!.click();
    await settle();
    expect(document.querySelector('.ds-dialog-content')).not.toBeNull();
    expect(document.querySelector('.ds-dialog-close')).toBeNull();
  });

  it('follows a controlled open state', async () => {
    const [open, setOpen] = createSignal(false);
    mount(() => (
      <Dialog open={open()} onOpenChange={setOpen}>
        <DialogContent placement="end">
          <DialogTitle>Details</DialogTitle>
        </DialogContent>
      </Dialog>
    ));
    expect(document.querySelector('.ds-dialog-content')).toBeNull();
    setOpen(true);
    await settle();
    expect(document.querySelector('.ds-dialog-content')!.classList.contains('ds-dialog-content--end')).toBe(true);
  });
});
