import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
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
} from '../../src/ui/unstyled/AlertDialog';
import { Avatar } from '../../src/ui/unstyled/Avatar';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '../../src/ui/unstyled/HoverCard';
import { Popover, PopoverClose, PopoverContent, PopoverHeader, PopoverTrigger } from '../../src/ui/unstyled/Popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../src/ui/unstyled/Tooltip';

let dispose: (() => void) | undefined;
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
  flush();
  return host;
}
const settle = async (ms = 0) => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, ms));
  flush();
};
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});

describe('AlertDialog', () => {
  it('opens as an alertdialog with ServiceNow\'s classes, and its action closes it', async () => {
    const onAction = vi.fn();
    mount(() => (
      <AlertDialog>
        <AlertDialogTrigger>Delete</AlertDialogTrigger>
        <AlertDialogContent class="mine">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the record?</AlertDialogTitle>
            <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogBody>Body</AlertDialogBody>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onAction}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    ));
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
    (document.querySelector('button') as HTMLElement).click();
    await settle();
    const dialog = document.querySelector<HTMLElement>('[role=alertdialog]')!;
    expect(dialog.className).toContain('ds-panel ds-dialog-content mine');
    expect(dialog.getAttribute('data-state')).toBe('open');
    expect(document.querySelector('.ds-overlay')!.getAttribute('data-state')).toBe('open');
    expect(dialog.querySelector('.ds-dialog-close')).toBeNull();
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent).toBe('Delete the record?');
    expect(dialog.querySelector('.ds-dialog-header .ds-dialog-description')!.textContent).toBe("This can't be undone.");
    expect(dialog.querySelector('.ds-dialog-body')!.textContent).toBe('Body');
    // A click outside doesn't answer the question.
    const overlay = document.querySelector<HTMLElement>('.ds-overlay')!;
    overlay.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
    overlay.click();
    await settle(50);
    expect(document.querySelector('[role=alertdialog]')).not.toBeNull();
    const [, action] = dialog.querySelectorAll<HTMLElement>('.ds-dialog-footer button');
    action.click();
    await settle(50);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
  });
});

describe('Popover', () => {
  it('opens a panel marked the way the styles expect, and its close button closes it', async () => {
    mount(() => (
      <Popover>
        <PopoverTrigger>Filters</PopoverTrigger>
        <PopoverContent class="mine">
          <PopoverHeader>Filters</PopoverHeader>
          <PopoverClose>Done</PopoverClose>
        </PopoverContent>
      </Popover>
    ));
    (document.querySelector('button') as HTMLElement).click();
    await settle(20);
    const panel = document.querySelector<HTMLElement>('.ds-popover-content')!;
    expect(panel.className).toContain('ds-panel ds-popover-content mine');
    expect(panel.getAttribute('data-state')).toBe('open');
    expect(panel.getAttribute('data-side')).toBe('bottom');
    expect(panel.style.getPropertyValue('--radix-popper-transform-origin')).toBe(
      'var(--kb-popover-content-transform-origin)',
    );
    expect(panel.querySelector('.ds-popover-header')!.textContent).toBe('Filters');
    expect(panel.querySelector('.ds-popper-arrow')).not.toBeNull();
    (panel.querySelector('button') as HTMLElement).click();
    await settle(50);
    expect(document.querySelector('.ds-popover-content')).toBeNull();
  });

  it('can leave the arrow off', async () => {
    mount(() => (
      <Popover defaultOpen placement="top">
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent hideArrow>Body</PopoverContent>
      </Popover>
    ));
    await settle(20);
    const panel = document.querySelector<HTMLElement>('.ds-popover-content')!;
    expect(panel.querySelector('.ds-popper-arrow')).toBeNull();
    expect(panel.getAttribute('data-side')).toBe('top');
  });
});

describe('Tooltip', () => {
  it('shows its content with the tooltip\'s own state name', async () => {
    mount(() => (
      <Tooltip open>
        <TooltipTrigger>Save</TooltipTrigger>
        <TooltipContent>Save the record</TooltipContent>
      </Tooltip>
    ));
    await settle(20);
    const tip = document.querySelector<HTMLElement>('[role=tooltip]')!;
    expect(tip.className).toContain('ds-panel ds-tooltip-content');
    expect(tip.getAttribute('data-state')).toBe('delayed-open');
    expect(tip.getAttribute('data-side')).toBe('top');
    expect(tip.textContent).toContain('Save the record');
    expect(tip.querySelector('.ds-tooltip-arrow')).not.toBeNull();
    expect(document.querySelector('button')!.getAttribute('aria-describedby')).toBe(tip.id);
  });
});

describe('HoverCard', () => {
  it('shows its card', async () => {
    mount(() => (
      <HoverCard open>
        <HoverCardTrigger href="#u">Abel Tuter</HoverCardTrigger>
        <HoverCardContent>Service desk</HoverCardContent>
      </HoverCard>
    ));
    await settle(20);
    const card = document.querySelector<HTMLElement>('.ds-hovercard-content')!;
    expect(card.className).toContain('ds-panel ds-hovercard-content');
    expect(card.getAttribute('data-state')).toBe('open');
    expect(card.textContent).toContain('Service desk');
    expect(document.querySelector('a')!.textContent).toBe('Abel Tuter');
  });
});

describe('Avatar', () => {
  it('shows the fallback when there is no picture', async () => {
    const host = mount(() => <Avatar fallback="AT" size="lg" class="mine" />);
    await settle(10);
    const avatar = host.firstElementChild!;
    expect(avatar.tagName).toBe('SPAN');
    expect(avatar.className).toContain('ds-avatar ds-avatar--lg mine');
    expect(avatar.querySelector('.ds-avatar__fallback')!.textContent).toBe('AT');
    expect(avatar.querySelector('img')).toBeNull();
  });

  it('holds the fallback back while a picture loads, shows the picture once loaded, and starts over for a new one', async () => {
    // jsdom loads no pictures: stand in for Image and settle it by hand.
    const made: HTMLImageElement[] = [];
    const RealImage = window.Image;
    vi.stubGlobal(
      'Image',
      class {
        constructor() {
          const image = new RealImage();
          made.push(image);
          return image;
        }
      },
    );
    const [src, setSrc] = createSignal('a.png');
    const seen: string[] = [];
    const host = mount(() => <Avatar src={src()} alt="Abel" fallback="AT" onLoadingStatusChange={(status) => seen.push(status)} />);
    await settle(10);
    const avatar = host.firstElementChild!;
    expect(avatar.querySelector('.ds-avatar__fallback')).toBeNull();
    expect(avatar.querySelector('img')).toBeNull();

    made[0].onload!(new Event('load'));
    flush();
    expect(avatar.querySelector('img')!.getAttribute('src')).toBe('a.png');
    expect(avatar.querySelector('img')!.getAttribute('alt')).toBe('Abel');
    await settle(250);
    expect(avatar.querySelector('.ds-avatar__fallback')).toBeNull();

    setSrc('b.png');
    flush();
    expect(avatar.querySelector('img')).toBeNull();
    made[1].onerror!(new Event('error'));
    await settle(250);
    expect(avatar.querySelector('.ds-avatar__fallback')!.textContent).toBe('AT');
    expect(seen).toEqual(['loaded', 'error']);
    vi.unstubAllGlobals();
  });
});
