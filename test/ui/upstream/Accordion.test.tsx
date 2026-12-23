/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Accordion.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback. Radix's
 * `type="single"` has no counterpart, because one-at-a-time is Kobalte's
 * default (`multiple` is the opt-in), so it is dropped; `defaultValue` is a
 * list of open items, where Radix's single form takes one string.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { render, screen, userEvent } from './harness';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../../../src/ui/unstyled/Accordion';

function BasicAccordion(props: { defaultValue?: string }) {
  return (
    <Accordion collapsible defaultValue={props.defaultValue ? [props.defaultValue] : undefined} data-testid="root">
      <AccordionItem value="item-1" data-testid="item1">
        <AccordionTrigger data-testid="trigger1">Section 1</AccordionTrigger>
        <AccordionContent data-testid="content1">Body 1</AccordionContent>
      </AccordionItem>
      <AccordionItem value="item-2" data-testid="item2">
        <AccordionTrigger data-testid="trigger2">Section 2</AccordionTrigger>
        <AccordionContent data-testid="content2">Body 2</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

describe('Accordion', () => {
  describe('base class', () => {
    it('always applies ds-accordion to root', () => {
      render(() => <BasicAccordion />);
      expect(screen.getByTestId('root')).toHaveClass('ds-accordion');
    });
  });

  describe('className', () => {
    it('merges custom className on root', () => {
      render(() => (
        <Accordion data-testid="root" class="extra">
          <AccordionItem value="a">
            <AccordionTrigger>A</AccordionTrigger>
            <AccordionContent>Content A</AccordionContent>
          </AccordionItem>
        </Accordion>
      ));
      expect(screen.getByTestId('root')).toHaveClass('ds-accordion', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the root element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <Accordion ref={(element: HTMLElement) => (ref = element)} data-testid="root">
          <AccordionItem value="a">
            <AccordionTrigger>A</AccordionTrigger>
            <AccordionContent>Content A</AccordionContent>
          </AccordionItem>
        </Accordion>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByTestId('root'));
    });
  });
});

describe('AccordionItem', () => {
  describe('base class', () => {
    it('always applies ds-accordion-item', () => {
      render(() => <BasicAccordion />);
      expect(screen.getByTestId('item1')).toHaveClass('ds-accordion-item');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => (
        <Accordion>
          <AccordionItem value="a" data-testid="item" class="extra">
            <AccordionTrigger>A</AccordionTrigger>
            <AccordionContent>Content A</AccordionContent>
          </AccordionItem>
        </Accordion>
      ));
      expect(screen.getByTestId('item')).toHaveClass('ds-accordion-item', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the item element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <Accordion>
          <AccordionItem value="a" ref={(element: HTMLElement) => (ref = element)} data-testid="item">
            <AccordionTrigger>A</AccordionTrigger>
            <AccordionContent>Content A</AccordionContent>
          </AccordionItem>
        </Accordion>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByTestId('item'));
    });
  });
});

describe('AccordionTrigger', () => {
  describe('base class', () => {
    it('always applies ds-accordion-trigger', () => {
      render(() => <BasicAccordion />);
      expect(screen.getByTestId('trigger1')).toHaveClass('ds-accordion-trigger');
    });
  });

  describe('structure', () => {
    it('wraps children in a span', () => {
      render(() => <BasicAccordion />);
      const trigger = screen.getByTestId('trigger1');
      const span = trigger.querySelector('span');
      expect(span).toBeInTheDocument();
      expect(span?.textContent).toBe('Section 1');
    });

    it('renders a chevron icon', () => {
      render(() => <BasicAccordion />);
      const trigger = screen.getByTestId('trigger1');
      expect(trigger.querySelector('.ds-accordion-trigger__chevron')).toBeInTheDocument();
    });

    it('is wrapped in a ds-accordion-header element', () => {
      render(() => <BasicAccordion />);
      const trigger = screen.getByTestId('trigger1');
      expect(trigger.closest('.ds-accordion-header')).toBeInTheDocument();
    });
  });

  describe('open/close state', () => {
    it('opens an item when clicked', async () => {
      render(() => <BasicAccordion />);
      await userEvent.click(screen.getByTestId('trigger1'));
      expect(screen.getByTestId('trigger1')).toHaveAttribute('data-state', 'open');
    });

    it('is open by default when defaultValue matches', () => {
      render(() => <BasicAccordion defaultValue="item-1" />);
      expect(screen.getByTestId('trigger1')).toHaveAttribute('data-state', 'open');
      expect(screen.getByTestId('trigger2')).toHaveAttribute('data-state', 'closed');
    });

    it('closes an open item when clicked again', async () => {
      render(() => <BasicAccordion defaultValue="item-1" />);
      await userEvent.click(screen.getByTestId('trigger1'));
      expect(screen.getByTestId('trigger1')).toHaveAttribute('data-state', 'closed');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => (
        <Accordion>
          <AccordionItem value="a">
            <AccordionTrigger data-testid="trigger" class="extra">
              A
            </AccordionTrigger>
            <AccordionContent>Content A</AccordionContent>
          </AccordionItem>
        </Accordion>
      ));
      expect(screen.getByTestId('trigger')).toHaveClass('ds-accordion-trigger', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the trigger button', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <Accordion>
          <AccordionItem value="a">
            <AccordionTrigger ref={(element: HTMLElement) => (ref = element)} data-testid="trigger">
              A
            </AccordionTrigger>
            <AccordionContent>Content A</AccordionContent>
          </AccordionItem>
        </Accordion>
      ));
      expect(ref).toBeInstanceOf(HTMLButtonElement);
      expect(ref).toBe(screen.getByTestId('trigger'));
    });
  });
});

describe('AccordionContent', () => {
  describe('base class', () => {
    it('always applies ds-accordion-content', () => {
      render(() => <BasicAccordion defaultValue="item-1" />);
      expect(screen.getByTestId('content1')).toHaveClass('ds-accordion-content');
    });
  });

  describe('structure', () => {
    it('wraps children in a ds-accordion-content__inner div', () => {
      render(() => <BasicAccordion defaultValue="item-1" />);
      const content = screen.getByTestId('content1');
      const inner = content.querySelector('.ds-accordion-content__inner');
      expect(inner).toBeInTheDocument();
      expect(inner?.textContent).toBe('Body 1');
    });
  });

  describe('className', () => {
    it('merges custom className', () => {
      render(() => (
        <Accordion defaultValue={['a']}>
          <AccordionItem value="a">
            <AccordionTrigger>A</AccordionTrigger>
            <AccordionContent data-testid="content" class="extra">
              Content A
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      ));
      expect(screen.getByTestId('content')).toHaveClass('ds-accordion-content', 'extra');
    });
  });

  describe('ref', () => {
    it('forwards ref to the content element', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <Accordion defaultValue={['a']}>
          <AccordionItem value="a">
            <AccordionTrigger>A</AccordionTrigger>
            <AccordionContent ref={(element: HTMLElement) => (ref = element)} data-testid="content">
              Content A
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      ));
      expect(ref).toBeInstanceOf(HTMLDivElement);
      expect(ref).toBe(screen.getByTestId('content'));
    });
  });
});
