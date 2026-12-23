import { createSignal } from 'solid-js';
import type { JSX } from '@solidjs/web';
import * as KContextMenu from '@kobalte/core/context-menu';
import { createMenuParts, menuGroup, MenuOpenContext } from './menuParts';

export type {
  MenuCheckboxItemProps as ContextMenuCheckboxItemProps,
  MenuContentProps as ContextMenuContentProps,
  MenuItemProps as ContextMenuItemProps,
  MenuLabelProps as ContextMenuLabelProps,
  MenuRadioItemProps as ContextMenuRadioItemProps,
  MenuSeparatorProps as ContextMenuSeparatorProps,
  MenuSubContentProps as ContextMenuSubContentProps,
  MenuSubProps as ContextMenuSubProps,
  MenuSubTriggerProps as ContextMenuSubTriggerProps,
} from './menuParts';

export type ContextMenuProps = KContextMenu.ContextMenuRootProps;

/** A menu that opens where its trigger is right-clicked, or long-pressed. */
export function ContextMenu(props: ContextMenuProps): JSX.Element {
  const [open, setOpen] = createSignal(false);
  return (
    <MenuOpenContext value={open}>
      <KContextMenu.Root
        {...props}
        onOpenChange={(next) => {
          setOpen(next);
          props.onOpenChange?.(next);
        }}
      />
    </MenuOpenContext>
  );
}

/** The area that answers a right-click. */
export const ContextMenuTrigger = KContextMenu.Trigger;
export const ContextMenuGroup = menuGroup(KContextMenu.Group);
export const ContextMenuRadioGroup = menuGroup(KContextMenu.RadioGroup);

const parts = createMenuParts(KContextMenu, 'context-menu');
export const ContextMenuContent = parts.Content;
export const ContextMenuItem = parts.Item;
export const ContextMenuCheckboxItem = parts.CheckboxItem;
export const ContextMenuRadioItem = parts.RadioItem;
export const ContextMenuLabel = parts.Label;
export const ContextMenuSeparator = parts.Separator;
export const ContextMenuSub = parts.Sub;
export const ContextMenuSubTrigger = parts.SubTrigger;
export const ContextMenuSubContent = parts.SubContent;
