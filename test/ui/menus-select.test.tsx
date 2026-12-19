import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../src/ui/unstyled/DropdownMenu';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '../../src/ui/unstyled/ContextMenu';
import { ScrollArea } from '../../src/ui/unstyled/ScrollArea';
import { Select, SelectContent, SelectTrigger, SelectValue } from '../../src/ui/unstyled/Select';
import { Slider } from '../../src/ui/unstyled/Slider';

let dispose: (() => void) | undefined;
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
  flush();
  return host;
}
const settle = async (ms = 20) => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, ms));
  flush();
};
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});

describe('DropdownMenu', () => {
  it('opens a menu marked the way the styles expect, and runs an item', async () => {
    const onSelect = vi.fn();
    const onChange = vi.fn();
    mount(() => (
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent class="mine">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Record</DropdownMenuLabel>
            <DropdownMenuItem onSelect={onSelect} shortcut="⌘S">
              Save
            </DropdownMenuItem>
            <DropdownMenuItem variant="negative">Delete</DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem checked onChange={onChange}>
            Watch
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ));
    await settle();
    const menu = document.querySelector<HTMLElement>('[role=menu]')!;
    expect(menu.className).toContain('ds-panel ds-menu-content mine');
    expect(menu.getAttribute('data-state')).toBe('open');
    expect(menu.getAttribute('data-side')).toBe('bottom');
    expect(menu.style.getPropertyValue('--radix-dropdown-menu-content-available-height')).toBe(
      'var(--kb-popper-content-available-height)',
    );
    expect(menu.querySelector('.ds-menu-label')!.textContent).toBe('Record');
    expect(menu.querySelector('.ds-menu-separator')).not.toBeNull();
    const [save, remove] = menu.querySelectorAll<HTMLElement>('.ds-menu-item');
    expect(save.querySelector('.ds-menu-item__shortcut')!.textContent).toBe('⌘S');
    expect(remove.getAttribute('data-variant')).toBe('negative');
    expect(save.hasAttribute('data-variant')).toBe(false);
    const watch = menu.querySelector<HTMLElement>('.ds-menu-checkbox-item')!;
    expect(watch.getAttribute('aria-checked')).toBe('true');
    expect(watch.querySelector('.ds-menu-item__indicator svg')).not.toBeNull();
    save.click();
    await settle(60);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role=menu]')).toBeNull();
  });
});

describe('ContextMenu', () => {
  it('opens on a right-click of its trigger', async () => {
    mount(() => (
      <ContextMenu>
        <ContextMenuTrigger data-row="">Row</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Copy sys_id</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    ));
    const trigger = document.querySelector<HTMLElement>('[data-row]')!;
    trigger.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    await settle();
    const menu = document.querySelector<HTMLElement>('[role=menu]')!;
    expect(menu.className).toContain('ds-panel ds-menu-content');
    expect(menu.getAttribute('data-state')).toBe('open');
    expect(menu.querySelector('.ds-menu-item')!.textContent).toBe('Copy sys_id');
  });
});

describe('Select', () => {
  const options = [
    { value: '1', label: 'Critical' },
    { value: '2', label: 'High' },
    { value: '3', label: 'Moderate', disabled: true },
  ];

  it('shows the placeholder, then the chosen option, and reports its value', async () => {
    const onChange = vi.fn();
    const host = mount(() => (
      <form>
        <Select options={options} placeholder="Pick one" onChange={onChange} name="priority">
          <SelectTrigger size="sm" class="mine" aria-label="Priority">
            <SelectValue />
          </SelectTrigger>
          <SelectContent />
        </Select>
      </form>
    ));
    await settle();
    const trigger = host.querySelector<HTMLElement>('button')!;
    expect(trigger.className).toContain('ds-select-trigger ds-select-trigger--sm mine');
    expect(trigger.hasAttribute('data-placeholder')).toBe(true);
    expect(trigger.textContent).toContain('Pick one');
    expect(trigger.querySelector('.ds-select-trigger__icon svg')).not.toBeNull();

    trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
    trigger.click();
    await settle();
    const list = document.querySelector<HTMLElement>('.ds-select-content')!;
    expect(list.querySelector('.ds-select-viewport')!.hasAttribute('data-radix-select-viewport')).toBe(true);
    const items = [...list.querySelectorAll<HTMLElement>('.ds-select-item')];
    expect(items.map((item) => item.textContent)).toEqual(['Critical', 'High', 'Moderate']);
    expect(items[2].hasAttribute('data-disabled')).toBe(true);
    items[1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
    items[1].dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerType: 'mouse' }));
    items[1].click();
    await settle(60);
    expect(onChange).toHaveBeenCalledWith('2');
    expect(trigger.textContent).toContain('High');
    expect(trigger.hasAttribute('data-placeholder')).toBe(false);
    expect(new FormData(host.querySelector('form')!).get('priority')).toBe('2');
  });

  it('follows its owner when controlled', async () => {
    const [value, setValue] = createSignal<string | null>('1');
    const host = mount(() => (
      <Select options={options} value={value()}>
        <SelectTrigger aria-label="Priority">
          <SelectValue />
        </SelectTrigger>
        <SelectContent />
      </Select>
    ));
    await settle();
    const trigger = host.querySelector<HTMLElement>('button')!;
    expect(trigger.textContent).toContain('Critical');
    setValue('2');
    await settle();
    expect(trigger.textContent).toContain('High');
    setValue(null);
    await settle();
    expect(trigger.hasAttribute('data-placeholder')).toBe(true);
  });
});

describe('Slider', () => {
  it('is one thumb at 50 by default, named by its label', async () => {
    const host = mount(() => <Slider label="Volume" class="mine" />);
    await settle();
    const field = host.querySelector('.ds-slider-field')!;
    const label = field.querySelector('.ds-slider-field__label')!;
    expect(label.textContent).toBe('Volume');
    expect(field.querySelector('.ds-slider')!.classList.contains('mine')).toBe(true);
    expect(field.querySelector('.ds-slider__track .ds-slider__range')).not.toBeNull();
    const thumbs = field.querySelectorAll('.ds-slider__thumb');
    expect(thumbs.length).toBe(1);
    const input = thumbs[0].querySelector('input')!;
    expect(input.getAttribute('aria-labelledby')).toBe(label.id);
    expect(input.value).toBe('50');
  });

  it('is a range with two values, each thumb named', async () => {
    const host = mount(() => <Slider defaultValue={[20, 80]} thumbLabels={['From', 'To']} aria-label="Range" />);
    await settle();
    const inputs = [...host.querySelectorAll<HTMLInputElement>('.ds-slider__thumb input')];
    expect(inputs.map((input) => input.getAttribute('aria-label'))).toEqual(['From', 'To']);
    expect(inputs.map((input) => input.value)).toEqual(['20', '80']);
  });
});

describe('ScrollArea', () => {
  it('wraps its content in a scrolling viewport', () => {
    const host = mount(() => (
      <ScrollArea class="mine" viewportClass="inner" style={{ height: '100px' }}>
        <p>Long</p>
      </ScrollArea>
    ));
    const root = host.firstElementChild as HTMLElement;
    expect(root.className).toBe('ds-scroll-root mine');
    const viewport = root.firstElementChild as HTMLElement;
    expect(viewport.className).toBe('ds-scroll-viewport inner');
    expect(viewport.style.overflow).toBe('auto');
    expect(viewport.textContent).toBe('Long');
  });

  it('draws groups under their labels, ruled off from what is above', async () => {
    const onChange = vi.fn();
    const grouped = [
      { value: 'none', label: 'None' },
      { label: 'Hardware', options: [{ value: 'laptop', label: 'Laptop' }, { value: 'phone', label: 'Phone', disabled: true }] },
      { label: 'Software', options: [{ value: 'email', label: 'Email' }] },
    ];
    const host = mount(() => (
      <Select options={grouped} defaultValue="email" onChange={onChange}>
        <SelectTrigger aria-label="Category">
          <SelectValue />
        </SelectTrigger>
        <SelectContent />
      </Select>
    ));
    const trigger = host.querySelector<HTMLElement>('button')!;
    // A grouped option is found for the value given.
    expect(trigger.textContent).toBe('Email');
    trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
    trigger.click();
    await settle();
    const list = document.querySelector<HTMLElement>('.ds-select-viewport')!;
    expect([...list.children].map((child) => child.className.split(' ')[0] + ':' + child.textContent)).toEqual([
      'ds-select-item:None',
      'ds-select-separator:',
      'ds-select-label:Hardware',
      'ds-select-item:Laptop',
      'ds-select-item:Phone',
      'ds-select-separator:',
      'ds-select-label:Software',
      'ds-select-item:Email',
    ]);
    expect(list.querySelector('.ds-select-label')!.getAttribute('role')).toBe('presentation');
    const laptop = [...list.querySelectorAll<HTMLElement>('.ds-select-item')][1];
    laptop.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
    laptop.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerType: 'mouse' }));
    laptop.click();
    await settle(60);
    expect(onChange).toHaveBeenCalledWith('laptop');
    expect(trigger.textContent).toBe('Laptop');
  });

  it('has no rule above a group that comes first', async () => {
    const host = mount(() => (
      <Select options={[{ label: 'Hardware', options: [{ value: 'laptop', label: 'Laptop' }] }]}>
        <SelectTrigger aria-label="Category">
          <SelectValue />
        </SelectTrigger>
        <SelectContent />
      </Select>
    ));
    const trigger = host.querySelector<HTMLElement>('button')!;
    trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
    trigger.click();
    await settle();
    expect(document.querySelector('.ds-select-separator')).toBeNull();
    expect(document.querySelector('.ds-select-label')!.textContent).toBe('Hardware');
  });
});

describe('Select and Slider, found in review', () => {
  it('keeps its value when the chosen option is chosen again', async () => {
    const onChange = vi.fn();
    const host = mount(() => (
      <Select options={[{ value: '1', label: 'Critical' }, { value: '2', label: 'High' }]} defaultValue="1" onChange={onChange}>
        <SelectTrigger aria-label="Priority">
          <SelectValue />
        </SelectTrigger>
        <SelectContent />
      </Select>
    ));
    await settle();
    const trigger = host.querySelector<HTMLElement>('button')!;
    trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
    trigger.click();
    await settle();
    const item = document.querySelector<HTMLElement>('.ds-select-item')!;
    // The label is the span the stylesheet cuts short.
    expect(item.querySelector(':scope > span:last-child')!.textContent).toBe('Critical');
    item.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
    item.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerType: 'mouse' }));
    item.click();
    await settle(60);
    expect(onChange).not.toHaveBeenCalledWith(null);
    expect(trigger.textContent).toContain('Critical');
  });

  it('names the thumb that takes focus', async () => {
    const host = mount(() => <Slider defaultValue={[20, 80]} thumbLabels={['From', 'To']} />);
    await settle();
    const thumbs = [...host.querySelectorAll('[role=slider]')];
    expect(thumbs.map((thumb) => thumb.getAttribute('aria-label'))).toEqual(['From', 'To']);
  });
});

describe('DropdownMenu, found in review', () => {
  it('draws a label that is not in a group', async () => {
    mount(() => (
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Record</DropdownMenuLabel>
          <DropdownMenuItem>Save</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ));
    await settle();
    expect(document.querySelector('.ds-menu-label')!.textContent).toBe('Record');
    expect(document.querySelector('[role=menuitem]')!.textContent).toBe('Save');
  });
});
