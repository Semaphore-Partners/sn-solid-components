import type { JSX } from '@solidjs/web';
import * as KDropdownMenu from '@kobalte/core/dropdown-menu';
import { createControllable } from './controllable';
import { createMenuParts, MenuOpenContext } from './menuParts';

export type {
  MenuCheckboxItemProps as DropdownMenuCheckboxItemProps,
  MenuContentProps as DropdownMenuContentProps,
  MenuItemProps as DropdownMenuItemProps,
  MenuLabelProps as DropdownMenuLabelProps,
  MenuRadioItemProps as DropdownMenuRadioItemProps,
  MenuSeparatorProps as DropdownMenuSeparatorProps,
  MenuSubContentProps as DropdownMenuSubContentProps,
  MenuSubProps as DropdownMenuSubProps,
  MenuSubTriggerProps as DropdownMenuSubTriggerProps,
} from './menuParts';

export type DropdownMenuProps = KDropdownMenu.DropdownMenuRootProps;

/** A menu that opens from a button. `placement` and `gutter` (default 6px) say where. */
export function DropdownMenu(props: DropdownMenuProps): JSX.Element {
  const [open, setOpen] = createControllable<boolean>(
    () => props.open,
    () => props.defaultOpen ?? false,
    (next) => props.onOpenChange?.(next),
  );
  return (
    <MenuOpenContext value={open}>
      <KDropdownMenu.Root gutter={6} {...props} open={open()} onOpenChange={setOpen} />
    </MenuOpenContext>
  );
}

export const DropdownMenuTrigger = KDropdownMenu.Trigger;
export const DropdownMenuGroup = KDropdownMenu.Group;
/** Radio items that share one `value`. */
export const DropdownMenuRadioGroup = KDropdownMenu.RadioGroup;

const parts = createMenuParts(KDropdownMenu, 'dropdown-menu');
export const DropdownMenuContent = parts.Content;
/** A command. `onSelect` runs it, by click or keyboard. */
export const DropdownMenuItem = parts.Item;
export const DropdownMenuCheckboxItem = parts.CheckboxItem;
export const DropdownMenuRadioItem = parts.RadioItem;
/** A heading for a group. Put it inside the group it names. */
export const DropdownMenuLabel = parts.Label;
export const DropdownMenuSeparator = parts.Separator;
export const DropdownMenuSub = parts.Sub;
export const DropdownMenuSubTrigger = parts.SubTrigger;
export const DropdownMenuSubContent = parts.SubContent;
