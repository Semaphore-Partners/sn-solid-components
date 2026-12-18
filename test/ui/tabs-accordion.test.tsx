import { describe, it, expect, vi, afterEach } from 'vitest';
import { flush } from 'solid-js';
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
    expect(host.querySelector('[role=tabpanel]')!.textContent).toBe('History panel');
    expect(host.querySelector('[role=tabpanel]')!.getAttribute('data-state')).toBe('active');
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
        <AccordionTrigger class="mine">Second</AccordionTrigger>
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
