import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import * as KAccordion from '@kobalte/core/accordion';
import { useCollapsibleContext } from '@kobalte/core/collapsible';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';
import { Icon } from './icons';
import * as paths from './iconPaths';

/**
 * ServiceNow's styles select on Radix's `data-state` and size the opening
 * panel from Radix's height variable; Kobalte has its own names for both.
 */
const stateOf = () => (useCollapsibleContext().isOpen() ? 'open' : 'closed');
const radixHeight = { '--radix-accordion-content-height': 'var(--kb-accordion-content-height)' };

export type AccordionProps = PolymorphicProps<'div', KAccordion.AccordionRootProps<'div'>>;

/**
 * A stack of sections that open and close. One at a time unless `multiple`;
 * `collapsible` lets the open one be closed again.
 */
export function Accordion(props: AccordionProps): JSX.Element {
  return <KAccordion.Root {...omit(props, 'class')} class={['ds-accordion', props.class]} />;
}

export type AccordionItemProps = PolymorphicProps<'div', KAccordion.AccordionItemProps>;

export function AccordionItem(props: AccordionItemProps): JSX.Element {
  return <KAccordion.Item {...omit(props, 'class')} class={['ds-accordion-item', props.class]} />;
}

export type AccordionTriggerProps = PolymorphicProps<'button', KAccordion.AccordionTriggerProps<'button'>> & {
  /** The heading the button sits in, `<h1>` to `<h6>`: pick the level that fits the page's outline. Default `3`. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
};

/** The item's heading and the button that opens it. */
export function AccordionTrigger(props: AccordionTriggerProps): JSX.Element {
  return (
    <KAccordion.Header as={`h${props.headingLevel ?? 3}`} class="ds-accordion-header" data-state={stateOf()}>
      <KAccordion.Trigger
        {...omit(props, 'class', 'children', 'headingLevel')}
        class={['ds-accordion-trigger', props.class]}
        data-state={stateOf()}
      >
        <span>{props.children}</span>
        <Icon path={paths.chevronDown} class="ds-accordion-trigger__chevron" />
      </KAccordion.Trigger>
    </KAccordion.Header>
  );
}

export type AccordionContentProps = PolymorphicProps<'div', KAccordion.AccordionContentProps<'div'>>;

export function AccordionContent(props: AccordionContentProps): JSX.Element {
  return (
    <KAccordion.Content
      {...omit(props, 'class', 'children', 'style')}
      class={['ds-accordion-content', props.class]}
      data-state={stateOf()}
      style={radixHeight}
    >
      <div class="ds-accordion-content__inner">{props.children}</div>
    </KAccordion.Content>
  );
}
