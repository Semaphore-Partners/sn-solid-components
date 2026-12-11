import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export type LoaderActionClicked = NowEventHandler<{ action: string }>;

export interface LoaderProps extends BaseComponentProps {
  label?: string;
  size?: 'md' | 'lg';
  action?: string;
  announceLabel?: boolean;
  onActionClicked?: LoaderActionClicked;
}

export const Loader = /* @__PURE__ */ createNowComponent<LoaderProps>({
  tagName: 'now-loader',
  eventMap: { onActionClicked: ServiceNowEvents.LOADER.ACTION_CLICKED },
});
