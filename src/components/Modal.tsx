import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export interface FooterAction { label?: string; variant?: string; disabled?: boolean; tooltipContent?: string; bare?: boolean; icon?: string; iconStart?: string; iconEnd?: string; clickActionType?: string; configAria?: { button: NowAriaAttributes }; }
export type ModalFooterActionClicked = NowEventHandler<{ action: FooterAction }>;
export type ModalOpenedSet = NowEventHandler<{ value: boolean }>;
export type ModalResizableEnd = NowEventHandler<{ width: number; height: number; left: number; top: number }>;
export type ModalDomReady<P = any> = NowEventHandler<P>;

export interface ModalProps extends BaseComponentProps {
  size?: 'sm' | 'md' | 'lg' | 'fullscreen' | 'custom';
  customSize?: { height: string; width: string };
  opened?: boolean;
  disableClose?: boolean;
  resizableConfig?: { enableResizable?: boolean; resizableMinWidth?: number; resizableMinHeight?: number; resizableMaxWidth?: number; resizableMaxHeight?: number };
  headerLabel?: string;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  content?: string;
  hidePadding?: boolean;
  contentFullWidth?: boolean;
  footerActions?: FooterAction[];
  configAria?: { dialog: NowAriaAttributes; document: NowAriaAttributes };
  hideOverlay?: boolean;
  onFooterActionClicked?: ModalFooterActionClicked;
  onOpenedSet?: ModalOpenedSet;
  onResizableEnd?: ModalResizableEnd;
  onDomReady?: ModalDomReady;
}

export const Modal = /* @__PURE__ */ createNowComponent<ModalProps>({
  tagName: 'now-modal',
  eventMap: {
    onFooterActionClicked: ServiceNowEvents.MODAL.FOOTER_ACTION_CLICKED,
    onOpenedSet: ServiceNowEvents.MODAL.OPENED_SET,
    onResizableEnd: ServiceNowEvents.MODAL.RESIZABLE_END,
    onDomReady: ServiceNowEvents.MODAL.DOM_READY,
  },
});
