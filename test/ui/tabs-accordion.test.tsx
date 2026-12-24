import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../src/ui/unstyled/Tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../../src/ui/unstyled/Accordion';

let dispose: (() => void) | undefined;
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
  return host;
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

describe('Tabs', () => {
  const view = (onChange?: (value: string) => void) => () => (
    <Tabs defaultValue="notes" onChange={onChange} class="mine">
      <TabsList size="sm" aria-label="Record">
        <TabsTrigger value="notes">Notes</TabsTrigger>
        <TabsTrigger value="history">History</TabsTrigger>
      </TabsList>
      <TabsContent value="notes">Notes panel</TabsContent>
      <TabsContent value="history">History panel</TabsContent>
    </Tabs>
  );

  it('renders a tablist with the first tab chosen, marked the way the styles expect', async () => {
    const host = mount(view());
    await settle();
    expect(host.querySelector('.ds-tabs')!.classList.contains('mine')).toBe(true);
    const list = host.querySelector('[role=tablist]')!;
    expect(list.className).toContain('ds-tabs-list ds-tabs-list--sm');
    const [notes, history] = host.querySelectorAll<HTMLElement>('[role=tab]');
    expect(notes.className).toContain('ds-tabs-trigger');
    expect(notes.getAttribute('data-state')).toBe('active');
    expect(notes.getAttribute('aria-selected')).toBe('true');
    expect(history.getAttribute('data-state')).toBe('inactive');
    expect(host.querySelector('[role=tabpanel]')!.textContent).toBe('Notes panel');
  });

  it('changes tab on a click and reports it', async () => {
    const onChange = vi.fn();
    const host = mount(view(onChange));
    await settle();
    const [notes, history] = host.querySelectorAll<HTMLElement>('[role=tab]');
    history.click();
    await settle();
    expect(onChange).toHaveBeenCalledWith('history');
    expect(history.getAttribute('data-state')).toBe('active');
    expect(notes.getAttribute('data-state')).toBe('inactive');
    expect(host.querySelector('[role=tabpanel]:not([hidden])')!.textContent).toBe('History panel');
    expect(host.querySelector('[role=tabpanel]:not([hidden])')!.getAttribute('data-state')).toBe('active');
  });

  const press = (target: Element, key: string) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  it('ties each tab to its panel and keeps one tab stop', async () => {
    const host = mount(view());
    await settle();
    const [notes, history] = host.querySelectorAll<HTMLElement>('[role=tab]');
    const panel = host.querySelector<HTMLElement>('[role=tabpanel]')!;
    expect(notes.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(notes.id);
    expect(notes.getAttribute('type')).toBe('button');
    expect(notes.tabIndex).toBe(0);
    expect(history.tabIndex).toBe(-1);
    expect(host.querySelector('.ds-tabs')!.getAttribute('data-orientation')).toBe('horizontal');
    expect(host.querySelector('[role=tablist]')!.getAttribute('data-orientation')).toBe('horizontal');
  });

  it('moves and chooses with the arrow keys, Home and End, passing a disabled tab', async () => {
    const onChange = vi.fn();
    const host = mount(() => (
      <Tabs defaultValue="a" onChange={onChange}>
        <TabsList>
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b" disabled>
            B
          </TabsTrigger>
          <TabsTrigger value="c">C</TabsTrigger>
        </TabsList>
        <TabsContent value="a">Panel A</TabsContent>
        <TabsContent value="c">Panel C</TabsContent>
      </Tabs>
    ));
    await settle();
    const [a, b, c] = host.querySelectorAll<HTMLElement>('[role=tab]');
    expect(b.hasAttribute('data-disabled')).toBe(true);
    a.focus();
    press(a, 'ArrowRight');
    await settle();
    expect(document.activeElement).toBe(c);
    expect(onChange).toHaveBeenLastCalledWith('c');
    expect(host.querySelector('[role=tabpanel]:not([hidden])')!.textContent).toBe('Panel C');
    press(c, 'ArrowRight');
    await settle();
    expect(document.activeElement).toBe(a);
    press(a, 'End');
    await settle();
    expect(document.activeElement).toBe(c);
    press(c, 'Home');
    await settle();
    expect(document.activeElement).toBe(a);
    expect(onChange).toHaveBeenCalledTimes(4);
  });

  it('waits for Enter when activation is manual, and uses the up and down keys when vertical', async () => {
    const host = mount(() => (
      <Tabs defaultValue="a" activationMode="manual" orientation="vertical">
        <TabsList loop={false}>
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b">B</TabsTrigger>
        </TabsList>
        <TabsContent value="a">Panel A</TabsContent>
        <TabsContent value="b">Panel B</TabsContent>
      </Tabs>
    ));
    await settle();
    const [a, b] = host.querySelectorAll<HTMLElement>('[role=tab]');
    expect(host.querySelector('[role=tablist]')!.getAttribute('aria-orientation')).toBe('vertical');
    a.focus();
    press(a, 'ArrowRight');
    await settle();
    expect(document.activeElement).toBe(a);
    press(a, 'ArrowDown');
    await settle();
    expect(document.activeElement).toBe(b);
    expect(a.getAttribute('data-state')).toBe('active');
    press(b, 'ArrowDown');
    await settle();
    expect(document.activeElement).toBe(b);
    b.click();
    await settle();
    expect(b.getAttribute('data-state')).toBe('active');
  });

  it('chooses the first tab that is not disabled when none is named, follows a held value, and can keep panels mounted', async () => {
    const [value, setValue] = createSignal<string | undefined>(undefined);
    const host = mount(() => (
      <Tabs value={value()}>
        <TabsList>
          <TabsTrigger value="a" disabled>
            A
          </TabsTrigger>
          <TabsTrigger value="b c">B</TabsTrigger>
          <TabsTrigger value="d">D</TabsTrigger>
        </TabsList>
        <TabsContent value="b c" forceMount>
          Panel B
        </TabsContent>
        <TabsContent value="d" forceMount>
          Panel D
        </TabsContent>
      </Tabs>
    ));
    await settle();
    const [, b, d] = host.querySelectorAll<HTMLElement>('[role=tab]');
    expect(b.getAttribute('data-state')).toBe('active');
    expect(b.getAttribute('aria-controls')).not.toContain(' ');
    const panels = host.querySelectorAll<HTMLElement>('[role=tabpanel]');
    expect(panels.length).toBe(2);
    expect(panels[0].hidden).toBe(false);
    expect(panels[1].hidden).toBe(true);
    // Held by the caller: a click reports and changes nothing on its own.
    setValue('b c');
    await settle();
    d.click();
    await settle();
    expect(b.getAttribute('data-state')).toBe('active');
    setValue('d');
    await settle();
    expect(d.getAttribute('data-state')).toBe('active');
    expect(panels[1].hidden).toBe(false);
  });
});

describe('Accordion', () => {
  const view = (multiple = false) => () => (
    <Accordion collapsible multiple={multiple} defaultValue={['a']}>
      <AccordionItem value="a">
        <AccordionTrigger>First</AccordionTrigger>
        <AccordionContent>First body</AccordionContent>
      </AccordionItem>
      <AccordionItem value="b">
        <AccordionTrigger class="mine" headingLevel={4}>Second</AccordionTrigger>
        <AccordionContent>Second body</AccordionContent>
      </AccordionItem>
    </Accordion>
  );

  it('renders headings with buttons, the open one marked the way the styles expect', async () => {
    const host = mount(view());
    await settle();
    expect(host.querySelector('.ds-accordion')).not.toBeNull();
    expect(host.querySelectorAll('.ds-accordion-item').length).toBe(2);
    const [first, second] = host.querySelectorAll<HTMLElement>('.ds-accordion-trigger');
    expect(first.closest('.ds-accordion-header')).not.toBeNull();
    expect(first.getAttribute('aria-expanded')).toBe('true');
    expect(first.getAttribute('data-state')).toBe('open');
    expect(first.querySelector('span')!.textContent).toBe('First');
    expect(first.querySelector('svg.ds-accordion-trigger__chevron')).not.toBeNull();
    expect(second.getAttribute('data-state')).toBe('closed');
    expect(second.classList.contains('mine')).toBe(true);
    // A heading of the level asked for, the third when none is, and the prop stays off the button
    expect(first.closest('.ds-accordion-header')!.tagName).toBe('H3');
    expect(second.closest('.ds-accordion-header')!.tagName).toBe('H4');
    expect(second.hasAttribute('headinglevel')).toBe(false);
    const content = host.querySelector<HTMLElement>('.ds-accordion-content')!;
    expect(content.getAttribute('data-state')).toBe('open');
    expect(content.querySelector('.ds-accordion-content__inner')!.textContent).toBe('First body');
    expect(content.style.getPropertyValue('--radix-accordion-content-height')).toBe(
      'var(--kb-accordion-content-height)',
    );
  });

  it('opens one item at a time', async () => {
    const host = mount(view());
    await settle();
    const [first, second] = host.querySelectorAll<HTMLElement>('.ds-accordion-trigger');
    second.click();
    await settle();
    expect(second.getAttribute('data-state')).toBe('open');
    expect(first.getAttribute('data-state')).toBe('closed');
  });

  it('keeps several open when multiple', async () => {
    const host = mount(view(true));
    await settle();
    const [first, second] = host.querySelectorAll<HTMLElement>('.ds-accordion-trigger');
    second.click();
    await settle();
    expect(first.getAttribute('data-state')).toBe('open');
    expect(second.getAttribute('data-state')).toBe('open');
  });
});
