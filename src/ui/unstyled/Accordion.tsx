import { createContext, createEffect, createSignal, createUniqueId, omit, Show, untrack, useContext } from 'solid-js';
import { dynamic } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { createControllable } from './controllable';
import { Icon } from './icons';
import * as paths from './iconPaths';

/*
 * Written here, not taken from Kobalte: its accordion is a selectable list
 * with a collection and a selection manager behind it, about 40 kB for
 * buttons that open panels. The markup and keyboard behaviour are Radix's,
 * which ServiceNow's styles are written for: a heading holding a button, a
 * region it controls, `data-state` on each, and the panel's height in
 * `--radix-accordion-content-height` for the opening and closing animation.
 */

type AccordionState = {
  isOpen: (value: string) => boolean;
  toggle: (value: string) => void;
  /** Whether a click on the open item can close it. */
  canClose: () => boolean;
  disabled: () => boolean;
};

type ItemState = {
  open: () => boolean;
  toggle: () => void;
  disabled: () => boolean;
  /** Open, and not able to be closed by its own button. */
  held: () => boolean;
  forceMount: () => boolean;
  triggerId: string;
  contentId: string;
};

const AccordionContext = createContext<AccordionState | null>(null);
const ItemContext = createContext<ItemState | null>(null);

function useAccordion(): AccordionState {
  const state = useContext(AccordionContext);
  if (!state) throw new Error('An <AccordionItem> must be inside <Accordion>.');
  return state;
}

function useItem(): ItemState {
  const state = useContext(ItemContext);
  if (!state) throw new Error('An accordion part must be inside <AccordionItem>.');
  return state;
}

/** Runs the caller's handler, then ours unless theirs called `preventDefault`. */
function after<E extends Event>(theirs: unknown, ours: (event: E) => void) {
  return (event: E) => {
    if (typeof theirs === 'function') (theirs as (event: E) => void)(event);
    if (!event.defaultPrevented) ours(event);
  };
}

const stateOf = (open: boolean) => (open ? 'open' : 'closed');

export type AccordionProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, 'onChange'> & {
  /** Let several items be open at once. Without it, opening one closes the other. */
  multiple?: boolean;
  /** With one item at a time, let the open one be closed again. With `multiple`, any can. */
  collapsible?: boolean;
  /** The open items. Give it with `onChange` to hold them yourself. */
  value?: string[];
  /** The items open at first. */
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  /** Stop every item from opening or closing. */
  disabled?: boolean;
};

const enabledTriggers = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLButtonElement>('.ds-accordion-trigger')].filter(
    (trigger) => !trigger.disabled && trigger.closest('.ds-accordion') === root,
  );

/**
 * A stack of sections that open and close. One at a time unless `multiple`;
 * `collapsible` lets the open one be closed again.
 */
export function Accordion(props: AccordionProps): JSX.Element {
  const [open, setOpen] = createControllable<string[]>(
    () => props.value,
    () => props.defaultValue ?? [],
    (next) => props.onChange?.(next),
  );
  const state: AccordionState = {
    isOpen: (value) => open().includes(value),
    canClose: () => !!props.multiple || !!props.collapsible,
    disabled: () => !!props.disabled,
    toggle: (value) => {
      const now = open();
      if (now.includes(value)) {
        if (state.canClose()) setOpen(now.filter((each) => each !== value));
      } else setOpen(props.multiple ? [...now, value] : [value]);
    },
  };
  let root!: HTMLDivElement;

  // The arrow keys, Home and End move between the headings' buttons.
  const onKeyDown = (event: KeyboardEvent) => {
    const current = (event.target as HTMLElement).closest<HTMLButtonElement>('.ds-accordion-trigger');
    if (!current || event.altKey || event.ctrlKey || event.metaKey) return;
    const all = enabledTriggers(root);
    const at = all.indexOf(current);
    if (at < 0) return;
    let to: number;
    if (event.key === 'ArrowDown') to = (at + 1) % all.length;
    else if (event.key === 'ArrowUp') to = (at - 1 + all.length) % all.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = all.length - 1;
    else return;
    event.preventDefault();
    all[to].focus();
  };

  return (
    <AccordionContext value={state}>
      <div
        {...omit(props, 'class', 'multiple', 'collapsible', 'value', 'defaultValue', 'onChange', 'disabled', 'ref')}
        ref={(element) => {
          root = element;
          if (typeof props.ref === 'function') props.ref(element);
        }}
        class={['ds-accordion', props.class]}
        data-orientation="vertical"
        onKeyDown={after(props.onKeyDown, onKeyDown)}
      />
    </AccordionContext>
  );
}

export type AccordionItemProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** What names this item in the accordion's `value`. */
  value: string;
  disabled?: boolean;
  /** Keep the panel's content in the page, hidden, while the item is closed. */
  forceMount?: boolean;
};

export function AccordionItem(props: AccordionItemProps): JSX.Element {
  const accordion = useAccordion();
  const id = createUniqueId();
  const open = () => accordion.isOpen(props.value);
  const disabled = () => accordion.disabled() || !!props.disabled;
  const state: ItemState = {
    open,
    toggle: () => accordion.toggle(props.value),
    disabled,
    held: () => open() && !accordion.canClose(),
    forceMount: () => !!props.forceMount,
    triggerId: `${id}-trigger`,
    contentId: `${id}-content`,
  };
  return (
    <ItemContext value={state}>
      <div
        {...omit(props, 'class', 'value', 'disabled', 'forceMount')}
        class={['ds-accordion-item', props.class]}
        data-state={stateOf(open())}
        data-disabled={disabled() ? '' : undefined}
      />
    </ItemContext>
  );
}

export type AccordionTriggerProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
  /** The heading the button sits in, `<h1>` to `<h6>`: pick the level that fits the page's outline. Default `3`. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
};

/** The item's heading and the button that opens it. */
export function AccordionTrigger(props: AccordionTriggerProps): JSX.Element {
  const item = useItem();
  const disabled = () => item.disabled() || !!props.disabled;
  const Heading = dynamic<'h3'>(() => `h${props.headingLevel ?? 3}` as 'h3');
  return (
    <Heading
      class="ds-accordion-header"
      data-state={stateOf(item.open())}
      data-disabled={disabled() ? '' : undefined}
    >
      <button
        type="button"
        {...omit(props, 'class', 'children', 'headingLevel', 'disabled')}
        id={item.triggerId}
        class={['ds-accordion-trigger', props.class]}
        aria-expanded={item.open() ? 'true' : 'false'}
        // Named only while it is in the page: a reference to nothing is an error.
        aria-controls={item.open() || item.forceMount() ? item.contentId : undefined}
        // Open and not able to close: still focusable, but it does nothing.
        aria-disabled={item.held() ? 'true' : undefined}
        disabled={disabled()}
        data-state={stateOf(item.open())}
        data-disabled={disabled() ? '' : undefined}
        onClick={after(props.onClick, item.toggle)}
      >
        <span>{props.children}</span>
        <Icon path={paths.chevronDown} class="ds-accordion-trigger__chevron" />
      </button>
    </Heading>
  );
}

export type AccordionContentProps = JSX.HTMLAttributes<HTMLDivElement>;

const HEIGHT = '--radix-accordion-content-height';

/**
 * Whether `element` is being animated now, so there is an end to wait for.
 * Nothing animates where nothing is drawn (a panel in a tab that is not
 * showing, say), and there no `animationend` would ever come.
 */
const animates = (element: HTMLElement): boolean => (element.getAnimations?.().length ?? 0) > 0;

export function AccordionContent(props: AccordionContentProps): JSX.Element {
  const item = useItem();
  // In the page while open, and while a closing animation plays out.
  const [present, setPresent] = createSignal(untrack(item.open));
  let element: HTMLDivElement | undefined;
  // An item open from the start is simply open: nothing slides in.
  let settled = false;

  // The styles open to this height and close from it.
  const measure = () => element?.style.setProperty(HEIGHT, `${element.scrollHeight}px`);
  /*
   * The styles animate a panel for as long as it is open or closed, and a
   * browser starts such an animation again whenever the panel is drawn anew:
   * when a tab it is in is shown again, say. So the animation is let through
   * only for a change of state, and held off (`quiet`) once that has played.
   */
  const quiet = () => element?.style.setProperty('animation-name', 'none');
  const animate = () => element?.style.removeProperty('animation-name');
  /** Holds the animation off once it has played, or if there is none to play. */
  const quietWhenDone = () => {
    const playing = element?.getAnimations?.() ?? [];
    if (playing.every((each) => each.playState === 'finished')) quiet();
  };
  /** Where nothing is drawn nothing plays, and no end would come to wait for. */
  const quietIfIdle = () =>
    requestAnimationFrame(() => {
      if (element && !animates(element)) quiet();
    });
  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.target !== element) return;
    if (!item.open()) setPresent(false);
    quietWhenDone();
  };

  createEffect(
    () => item.open(),
    (open, was) => {
      if (was === undefined) return;
      settled = true;
      animate();
      if (open) {
        setPresent(true);
        return void quietIfIdle();
      }
      // Taken afresh: what is in the panel may have changed since it opened.
      measure();
      if (!element || !animates(element)) {
        setPresent(false);
        quiet();
      }
    },
  );
  // Once it shows, it has a height to give.
  createEffect(present, (showing) => {
    if (showing) measure();
  });

  return (
    <Show when={present() || item.forceMount()}>
      <div
        {...omit(props, 'class', 'children', 'ref')}
        ref={(mounted) => {
          element = mounted;
          if (!settled) quiet();
          // Once it is in the page it has a height to give the styles.
          queueMicrotask(() => {
            measure();
            quietIfIdle();
          });
          if (typeof props.ref === 'function') props.ref(mounted);
        }}
        id={item.contentId}
        role="region"
        aria-labelledby={item.triggerId}
        class={['ds-accordion-content', props.class]}
        data-state={stateOf(item.open())}
        hidden={!present()}
        onAnimationEnd={after(props.onAnimationEnd, onAnimationEnd)}
      >
        <div class="ds-accordion-content__inner">{props.children}</div>
      </div>
    </Show>
  );
}
