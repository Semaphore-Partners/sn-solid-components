import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import * as KTabs from '@kobalte/core/tabs';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';

/** ServiceNow's styles select the chosen tab on Radix's `data-state="active"`. */
const stateOf = (value: string) =>
  KTabs.useTabsContext().listState().selectedKey() === value ? 'active' : 'inactive';

export type TabsProps = PolymorphicProps<'div', KTabs.TabsRootProps<'div'>>;

/** Holds which tab is chosen: `value` and `onChange`, or `defaultValue`. */
export function Tabs(props: TabsProps): JSX.Element {
  return <KTabs.Root {...omit(props, 'class')} class={['ds-tabs', props.class]} />;
}

export type TabsListSize = 'xs' | 'sm' | 'md' | 'lg';
export type TabsListProps = PolymorphicProps<'div', KTabs.TabsListProps<'div'> & { size?: TabsListSize }>;

export function TabsList(props: TabsListProps): JSX.Element {
  return (
    <KTabs.List
      {...omit(props, 'class', 'size')}
      class={['ds-tabs-list', `ds-tabs-list--${props.size ?? 'md'}`, props.class]}
    />
  );
}

export type TabsTriggerProps = PolymorphicProps<'button', KTabs.TabsTriggerProps<'button'>>;

export function TabsTrigger(props: TabsTriggerProps): JSX.Element {
  return (
    <KTabs.Trigger
      {...omit(props, 'class')}
      class={['ds-tabs-trigger', props.class]}
      data-state={stateOf(props.value)}
    />
  );
}

export type TabsContentProps = PolymorphicProps<'div', KTabs.TabsContentProps<'div'>>;

export function TabsContent(props: TabsContentProps): JSX.Element {
  return (
    <KTabs.Content
      {...omit(props, 'class')}
      class={['ds-tabs-content', props.class]}
      data-state={stateOf(props.value)}
    />
  );
}
