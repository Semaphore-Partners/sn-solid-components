import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import * as KAccordion from '@kobalte/core/accordion';
import { useCollapsibleContext } from '@kobalte/core/collapsible';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';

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

export type AccordionTriggerProps = PolymorphicProps<'button', KAccordion.AccordionTriggerProps<'button'>>;

/** The item's heading and the button that opens it. */
export function AccordionTrigger(props: AccordionTriggerProps): JSX.Element {
  return (
    <KAccordion.Header class="ds-accordion-header" data-state={stateOf()}>
      <KAccordion.Trigger
        {...omit(props, 'class', 'children')}
        class={['ds-accordion-trigger', props.class]}
        data-state={stateOf()}
      >
        <span>{props.children}</span>
        <ChevronDownIcon />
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

// Radix Icons' chevron-down (MIT).
function ChevronDownIcon(): JSX.Element {
  return (
    <svg
      class="ds-accordion-trigger__chevron"
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.13523 6.15803C3.3241 5.95657 3.64052 5.94637 3.84197 6.13523L7.5 9.56464L11.158 6.13523C11.3595 5.94637 11.6759 5.95657 11.8648 6.15803C12.0536 6.35949 12.0434 6.67591 11.842 6.86477L7.84197 10.6148C7.64964 10.7951 7.35036 10.7951 7.15803 10.6148L3.15803 6.86477C2.95657 6.67591 2.94637 6.35949 3.13523 6.15803Z"
        fill="currentColor"
        fill-rule="evenodd"
        clip-rule="evenodd"
      />
    </svg>
  );
}
