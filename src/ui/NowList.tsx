import './tokens.css';
import './NowList.css';
import './NowListFilters.css';
import './NowListColumnSelector.css';
import './Badge.css';
import './Button.css';
import './Checkbox.css';
import './Dialog.css';
import './Input.css';
import './Menu.css';
import './NotificationMessage.css';
import './Overlay.css';
import './Popover.css';
import './Select.css';
import './Skeleton.css';
import './Tooltip.css';
import type { JSX } from '@solidjs/web';
import { NowList as UnstyledNowList } from './unstyled/NowList';
import type { NowListProps } from './unstyled/NowList';

export type * from './unstyled/NowList';

/**
 * A list of records, as the workspace's list looks. See `NowList` in
 * `/ui/unstyled`. This one keeps its filter row in the page while hidden,
 * because its styles animate the row closed.
 */
export function NowList(props: NowListProps): JSX.Element {
  return <UnstyledNowList {...props} keepFilterRowMounted={props.keepFilterRowMounted ?? true} />;
}
