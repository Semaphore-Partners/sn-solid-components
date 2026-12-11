import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

export type FormColumnLayoutFieldValueChanged<P = any> = NowEventHandler<P>;

export interface FormColumnLayoutProps extends BaseComponentProps {
  onFieldValueChanged?: FormColumnLayoutFieldValueChanged;
}

export const FormColumnLayout = /* @__PURE__ */ createNowComponent<FormColumnLayoutProps>({
  tagName: 'now-record-form-section-column-layout',
  eventMap: {
    onFieldValueChanged: ServiceNowEvents.FORM_COLUMN_LAYOUT.FIELD_VALUE_CHANGED,
  },
});
