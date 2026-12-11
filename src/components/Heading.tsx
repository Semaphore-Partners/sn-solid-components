import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps, NowHeadingLevel } from '../utils/types';

export interface HeadingProps extends BaseComponentProps {
  label: string;
  level?: NowHeadingLevel;
  variant?: 'header-hero' | 'header-primary' | 'header-secondary' | 'header-tertiary' | 'title-primary' | 'title-secondary' | 'title-tertiary';
  hasNoMargin?: boolean;
  wontWrap?: boolean;
  align?: 'start' | 'center' | 'end' | 'justify';
}

export const Heading = /* @__PURE__ */ createNowComponent<HeadingProps>({ tagName: 'now-heading' });
