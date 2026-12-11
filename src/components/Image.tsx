import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { NowAriaAttributes, BaseComponentProps } from '../utils/types';

export type ImageClicked<P = any> = NowEventHandler<P>;

export interface ImageProps extends BaseComponentProps {
  src: string;
  sources?: Array<{ srcset: string; type?: string; media?: string; sizes?: string }>;
  alt: string;
  width?: number;
  height?: number;
  fit?: 'fill' | 'contain' | 'cover' | 'none' | 'scale-down';
  position?: string;
  href?: string;
  landmark?: boolean;
  supportRtl?: boolean;
  onClicked?: ImageClicked;
  configAria?: { link?: NowAriaAttributes };
}

export const Image = /* @__PURE__ */ createNowComponent<ImageProps>({
  tagName: 'now-image',
  eventMap: { onClicked: ServiceNowEvents.IMAGE.CLICKED },
});
