import { createContext, createSignal, createUniqueId, omit, onSettled, Show, useContext } from 'solid-js';
import type { JSX } from '@solidjs/web';

/*
 * Written here, not taken from Kobalte: its tabs copy the selection from
 * signal to signal in effects, which Solid 2 reports in every consumer's
 * console. The markup and keyboard behaviour are Radix's, which ServiceNow's
 * styles are written for: a tablist of buttons with one tab stop, arrow keys
 * that move and choose, and only the chosen panel's content in the page.
 */

type Orientation = 'horizontal' | 'vertical';

type TabsState = {
  selected: () => string | undefined;
  select: (value: string) => void;
  orientation: () => Orientation;
  manual: () => boolean;
  /** Called by the list once its tabs are in the page. */
  offerFirst: (value: string) => void;
  id: (part: 'trigger' | 'content', value: string) => string;
};

const TabsContext = createContext<TabsState | null>(null);

/** Runs the caller's handler, then ours unless theirs called `preventDefault`. */
function after<E extends Event>(theirs: unknown, ours: (event: E) => void) {
  return (event: E) => {
    if (typeof theirs === 'function') (theirs as (event: E) => void)(event);
    if (!event.defaultPrevented) ours(event);
  };
}

function useTabs(): TabsState {
  const state = useContext(TabsContext);
  if (!state) throw new Error('A tabs part must be inside <Tabs>.');
  return state;
}

export type TabsProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, 'onChange'> & {
  /** The chosen tab. Give it with `onChange` to hold the choice yourself. */
  value?: string;
  /** The tab chosen at first. Without it the first tab that isn't disabled is. */
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Default `"horizontal"`. */
  orientation?: Orientation;
  /** `"automatic"` (default) chooses a tab as the arrow keys reach it; `"manual"` waits for Enter or Space. */
  activationMode?: 'automatic' | 'manual';
};

/** Holds which tab is chosen: `value` and `onChange`, or `defaultValue`. */
export function Tabs(props: TabsProps): JSX.Element {
  const base = createUniqueId();
  const [own, setOwn] = createSignal<string | undefined>(() => props.defaultValue);
  const [first, setFirst] = createSignal<string>();
  const orientation = () => props.orientation ?? 'horizontal';
  const state: TabsState = {
    selected: () => props.value ?? own() ?? first(),
    select: (value) => {
      if (value === state.selected()) return;
      setOwn(value);
      props.onChange?.(value);
    },
    orientation,
    manual: () => props.activationMode === 'manual',
    offerFirst: setFirst,
    // An id can't hold a space, and `aria-controls` would read one as two ids.
    id: (part, value) => `${base}-${part}-${value.replace(/\s+/g, '-')}`,
  };
  return (
    <TabsContext value={state}>
      <div
        {...omit(props, 'class', 'value', 'defaultValue', 'onChange', 'orientation', 'activationMode')}
        class={['ds-tabs', props.class]}
        data-orientation={orientation()}
      />
    </TabsContext>
  );
}

export type TabsListSize = 'xs' | 'sm' | 'md' | 'lg';
export type TabsListProps = JSX.HTMLAttributes<HTMLDivElement> & {
  size?: TabsListSize;
  /** Whether the arrow keys wrap from the last tab to the first. Default `true`. */
  loop?: boolean;
};

const enabledTabs = (list: HTMLElement) =>
  [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')].filter(
    (tab) => !tab.disabled && tab.closest('[role="tablist"]') === list,
  );

export function TabsList(props: TabsListProps): JSX.Element {
  const tabs = useTabs();
  let list!: HTMLDivElement;

  // With nothing chosen, the first tab that can be is.
  onSettled(() => {
    const value = enabledTabs(list)[0]?.dataset.value;
    if (value != null) tabs.offerFirst(value);
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const current = (event.target as HTMLElement).closest<HTMLButtonElement>('[role="tab"]');
    if (!current || event.altKey || event.ctrlKey || event.metaKey) return;
    const all = enabledTabs(list);
    const at = all.indexOf(current);
    if (at < 0) return;
    const vertical = tabs.orientation() === 'vertical';
    const rtl = !vertical && getComputedStyle(list).direction === 'rtl';
    const forward = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    const loop = props.loop !== false;
    let to: number;
    if (event.key === forward) to = at + 1 < all.length ? at + 1 : loop ? 0 : at;
    else if (event.key === back) to = at > 0 ? at - 1 : loop ? all.length - 1 : at;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = all.length - 1;
    else return;
    event.preventDefault();
    // Focusing a tab chooses it, unless activation is manual.
    all[to].focus();
  };

  return (
    <div
      role="tablist"
      aria-orientation={tabs.orientation()}
      {...omit(props, 'class', 'size', 'loop')}
      ref={(element) => {
        list = element;
        if (typeof props.ref === 'function') props.ref(element);
      }}
      class={['ds-tabs-list', `ds-tabs-list--${props.size ?? 'md'}`, props.class]}
      data-orientation={tabs.orientation()}
      onKeyDown={after(props.onKeyDown, onKeyDown)}
    />
  );
}

export type TabsTriggerProps = Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'value'> & {
  /** Which panel this tab shows. */
  value: string;
};

export function TabsTrigger(props: TabsTriggerProps): JSX.Element {
  const tabs = useTabs();
  const selected = () => tabs.selected() === props.value;
  return (
    <button
      type="button"
      {...omit(props, 'class', 'value')}
      role="tab"
      id={tabs.id('trigger', props.value)}
      class={['ds-tabs-trigger', props.class]}
      aria-selected={selected() ? 'true' : 'false'}
      aria-controls={tabs.id('content', props.value)}
      // One tab stop for the list: the chosen tab.
      tabindex={selected() ? 0 : -1}
      data-value={props.value}
      data-state={selected() ? 'active' : 'inactive'}
      data-orientation={tabs.orientation()}
      data-disabled={props.disabled ? '' : undefined}
      onClick={after(props.onClick, () => tabs.select(props.value))}
      onFocus={after(props.onFocus, () => {
        if (!tabs.manual()) tabs.select(props.value);
      })}
    />
  );
}

export type TabsContentProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** The tab that shows this panel. */
  value: string;
  /** Keep the panel's content in the page, hidden, while another tab is chosen. */
  forceMount?: boolean;
};

export function TabsContent(props: TabsContentProps): JSX.Element {
  const tabs = useTabs();
  const selected = () => tabs.selected() === props.value;
  return (
    // The panel's element is always in the page, so the tab's `aria-controls`
    // has something to point at. What is in it is there only while it shows.
    <div
      tabindex={0}
      {...omit(props, 'class', 'value', 'forceMount', 'children')}
      role="tabpanel"
      id={tabs.id('content', props.value)}
      class={['ds-tabs-content', props.class]}
      aria-labelledby={tabs.id('trigger', props.value)}
      hidden={!selected()}
      data-state={selected() ? 'active' : 'inactive'}
      data-orientation={tabs.orientation()}
    >
      <Show when={selected() || props.forceMount}>{props.children}</Show>
    </div>
  );
}
