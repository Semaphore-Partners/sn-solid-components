import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type AlertAction = { type: 'dismiss' | 'acknowledge'; href?: string; label?: string } | { type: 'open'; href?: string; label?: string };
export type AlertExpandedSet = NowEventHandler<{ value: boolean }>;
export type AlertActionClicked<AA extends AlertAction = AlertAction> = NowEventHandler<{ action: AA }>;
export type AlertTextLinkClicked<P = any> = NowEventHandler<P>;
export type AlertAutoDismiss<P = any> = NowEventHandler<P>;

export interface AlertProps<AA extends AlertAction = AlertAction> extends BaseComponentProps {
  status?: 'critical' | 'high' | 'moderate' | 'warning' | 'info' | 'positive' | 'low';
  icon?: string;
  header?: string;
  content?: string | { type: 'string' | 'html'; value: string };
  enableFocus?: boolean;
  textLinkProps?: { label: string; href: string; variant?: 'primary' | 'secondary'; iconStart?: string; iconEnd?: string; underlined?: boolean; opensWindow?: boolean; download?: string | boolean; configAria?: NowAriaAttributes };
  action?: AA;
  expanded?: boolean;
  manageExpanded?: boolean;
  maxHeight?: number;
  autoDismissConfig?: { enableAutoDismiss: boolean; duration?: number; showTimer?: boolean; hideProgressBar?: boolean };
  onExpandedSet?: AlertExpandedSet;
  onActionClicked?: AlertActionClicked<AA>;
  onTextLinkClicked?: AlertTextLinkClicked;
  onAutoDismiss?: AlertAutoDismiss;
  configAria?: { action: NowAriaAttributes; alert: NowAriaAttributes };
}

export const Alert = /* @__PURE__ */ createNowComponent<AlertProps>({
  tagName: 'now-alert',
  eventMap: {
    onExpandedSet: ServiceNowEvents.ALERT.EXPANDED_SET,
    onActionClicked: ServiceNowEvents.ALERT.ACTION_CLICKED,
    onTextLinkClicked: ServiceNowEvents.ALERT.TEXT_LINK_CLICKED,
    onAutoDismiss: ServiceNowEvents.ALERT.AUTO_DISMISS,
  },
});
