import { type Component, For } from 'solid-js';
import { useRecord } from '../record/RecordContext';
import { Alert } from '../components/Alert';
import type { NotificationItem } from '../record/types';

export interface NotificationsProps {
  /** Override notifications from context — useful for storybook/testing */
  items?: NotificationItem[];
}

/**
 * Notifications — displays the current record's notification queue as Alert components.
 *
 * Unlike React's version which had a useNotifications hook wrapping useState,
 * this reads directly from the record context's notifications signal.
 * The <For> loop reacts granularly when items change.
 */
export const Notifications: Component<NotificationsProps> = (props) => {
  const record = useRecord();
  const items = () => props.items ?? record.notifications.items();

  return (
    <For each={items()}>
      {(item) => (
        <Alert
          status={(item.status as any) ?? 'info'}
          content={item.content}
          icon={item.icon}
          action={{ type: 'dismiss' }}
          onActionClicked={() => record.notifications.clearNotifications()}
        />
      )}
    </For>
  );
};
