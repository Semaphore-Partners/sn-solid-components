import { children, createContext, omit, Show, useContext } from 'solid-js';
import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import type * as KDropdownMenu from '@kobalte/core/dropdown-menu';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';
import { createControllable } from './controllable';
import { Icon } from './icons';
import * as paths from './iconPaths';
import { radixOrigin, sideOf } from './popper';

/** Whether a menu part is inside a group, which a label has to know. */
const MenuGroupContext = createContext(false);

/** Kobalte's group, telling what is inside that it is in one. */
export function menuGroup<P extends object>(Group: (props: P) => JSX.Element): (props: P) => JSX.Element {
  return (props) => (
    <MenuGroupContext value={true}>
      <Group {...props} />
    </MenuGroupContext>
  );
}

/**
 * The parts a dropdown menu and a context menu share. Kobalte builds both on
 * one menu, so the same wrappers serve either: pass its namespace in.
 */
type MenuNamespace = Pick<
  typeof KDropdownMenu,
  | 'Portal' | 'Content' | 'Item' | 'CheckboxItem' | 'RadioItem' | 'ItemIndicator' | 'GroupLabel' | 'Separator'
  | 'Sub' | 'SubTrigger' | 'SubContent'
>;

/**
 * Whether the nearest menu, or submenu, is open. ServiceNow's styles animate
 * on Radix's `data-state`, and Kobalte doesn't expose its menu's state, so
 * each root keeps its own and hands it down.
 */
export const MenuOpenContext = createContext<Accessor<boolean> | null>(null);
const stateOf = () => (useContext(MenuOpenContext)?.() ? 'open' : 'closed');

export type MenuItemProps = PolymorphicProps<
  'div',
  KDropdownMenu.DropdownMenuItemProps<'div'> & {
    /** A keyboard shortcut, shown at the far end. */
    shortcut?: JSX.Element;
    /** `"negative"` for an item that destroys something. */
    variant?: 'bare' | 'negative';
  }
>;
export type MenuContentProps = PolymorphicProps<'div', KDropdownMenu.DropdownMenuContentProps<'div'>>;
export type MenuCheckboxItemProps = PolymorphicProps<'div', KDropdownMenu.DropdownMenuCheckboxItemProps<'div'>>;
export type MenuRadioItemProps = PolymorphicProps<'div', KDropdownMenu.DropdownMenuRadioItemProps<'div'>>;
export type MenuLabelProps = PolymorphicProps<'span', KDropdownMenu.DropdownMenuGroupLabelProps<'span'>>;
export type MenuSeparatorProps = PolymorphicProps<'div', KDropdownMenu.DropdownMenuSeparatorProps<'div'>>;
export type MenuSubProps = KDropdownMenu.DropdownMenuSubProps;
export type MenuSubTriggerProps = PolymorphicProps<'div', KDropdownMenu.DropdownMenuSubTriggerProps<'div'>>;
export type MenuSubContentProps = PolymorphicProps<'div', KDropdownMenu.DropdownMenuSubContentProps<'div'>>;

export function createMenuParts(K: MenuNamespace, kind: 'dropdown-menu' | 'context-menu') {
  const contentStyle = {
    ...radixOrigin('menu'),
    // Focus shows on the highlighted item, so the menu itself has no ring.
    outline: 'none',
    [`--radix-${kind}-content-available-height`]: 'var(--kb-popper-content-available-height)',
    [`--radix-${kind}-content-available-width`]: 'var(--kb-popper-content-available-width)',
  };

  function Content(props: MenuContentProps): JSX.Element {
    const mount = usePortalMount();
    return (
      <K.Portal mount={mount()}>
        <K.Content
          {...omit(props, 'class', 'style')}
          class={['ds-panel', 'ds-menu-content', props.class]}
          data-state={stateOf()}
          data-side={sideOf()}
          style={contentStyle}
        />
      </K.Portal>
    );
  }

  function Item(props: MenuItemProps): JSX.Element {
    const shortcut = children(() => props.shortcut);
    return (
      <K.Item
        {...omit(props, 'class', 'children', 'shortcut', 'variant')}
        class={['ds-menu-item', props.class]}
        data-variant={props.variant === 'negative' ? 'negative' : undefined}
      >
        {props.children}
        <Show when={shortcut()}>
          <span class="ds-menu-item__shortcut">{shortcut()}</span>
        </Show>
      </K.Item>
    );
  }

  function CheckboxItem(props: MenuCheckboxItemProps): JSX.Element {
    return (
      <K.CheckboxItem {...omit(props, 'class', 'children')} class={['ds-menu-checkbox-item', props.class]}>
        <K.ItemIndicator class="ds-menu-item__indicator">
          <Icon path={paths.check} size={12} />
        </K.ItemIndicator>
        {props.children}
      </K.CheckboxItem>
    );
  }

  function RadioItem(props: MenuRadioItemProps): JSX.Element {
    return (
      <K.RadioItem {...omit(props, 'class', 'children')} class={['ds-menu-radio-item', props.class]}>
        <K.ItemIndicator class="ds-menu-item__indicator">
          <Icon path={paths.dotFilled} />
        </K.ItemIndicator>
        {props.children}
      </K.RadioItem>
    );
  }

  function Label(props: MenuLabelProps): JSX.Element {
    // In a group it names the group. Kobalte's label throws outside one, so
    // a label on its own is a plain heading, as in ui-react.
    return (
      <Show
        when={useContext(MenuGroupContext)}
        fallback={
          <span
            {...(omit(props, 'class') as JSX.HTMLAttributes<HTMLSpanElement>)}
            class={['ds-menu-label', props.class]}
          />
        }
      >
        <K.GroupLabel {...omit(props, 'class')} class={['ds-menu-label', props.class]} />
      </Show>
    );
  }

  function Separator(props: MenuSeparatorProps): JSX.Element {
    return <K.Separator as="div" {...omit(props, 'class')} class={['ds-menu-separator', props.class]} />;
  }

  function Sub(props: MenuSubProps): JSX.Element {
    const [open, setOpen] = createControllable<boolean>(
      () => props.open,
      () => props.defaultOpen ?? false,
      (next) => props.onOpenChange?.(next),
    );
    return (
      <MenuOpenContext value={open}>
        {/* A submenu's own content is not in the group its trigger is in. */}
        <MenuGroupContext value={false}>
          <K.Sub gutter={6} {...props} open={open()} onOpenChange={setOpen} />
        </MenuGroupContext>
      </MenuOpenContext>
    );
  }

  function SubTrigger(props: MenuSubTriggerProps): JSX.Element {
    return (
      <K.SubTrigger
        {...omit(props, 'class', 'children')}
        class={['ds-menu-subtrigger', props.class]}
        data-state={stateOf()}
      >
        {props.children}
        <Icon path={paths.chevronRight} class="ds-menu-subtrigger__chevron" />
      </K.SubTrigger>
    );
  }

  function SubContent(props: MenuSubContentProps): JSX.Element {
    const mount = usePortalMount();
    return (
      <K.Portal mount={mount()}>
        <K.SubContent
          {...omit(props, 'class', 'style')}
          class={['ds-panel', 'ds-menu-content', props.class]}
          data-state={stateOf()}
          data-side={sideOf()}
          style={contentStyle}
        />
      </K.Portal>
    );
  }

  return { Content, Item, CheckboxItem, RadioItem, Label, Separator, Sub, SubTrigger, SubContent };
}
