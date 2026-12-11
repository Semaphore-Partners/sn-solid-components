import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export type FormActionBarActionClicked<P = any> = NowEventHandler<P>;

export interface FormActionBarProps extends BaseComponentProps {
  onActionClicked?: FormActionBarActionClicked;
}

export const FormActionBar = /* @__PURE__ */ createNowComponent<FormActionBarProps>({
  tagName: 'now-record-common-uiactionbar',
  eventMap: {
    onActionClicked: ServiceNowEvents.FORM_ACTION_BAR.ACTION_CLICKED,
  },
});
