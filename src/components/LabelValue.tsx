import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

export interface LabelValueProps extends BaseComponentProps {
  label?: string;
  value?: string;
  reversed?: boolean;
  truncated?: boolean;
}

// HDS ships inline/stacked/tabbed variants; there is no plain `now-label-value`.
export const LabelValue = /* @__PURE__ */ createNowComponent<LabelValueProps>({ tagName: 'now-label-value-inline' });

// LabelValueStacked
export interface LabelValueStackedItem { label: string; value?: any; icon?: string; presence?: string; }

export interface LabelValueStackedProps extends BaseComponentProps {
  items?: LabelValueStackedItem[];
  layout?: 'vertical' | 'horizontal';
  size?: 'sm' | 'md';
  separator?: boolean;
}

export const LabelValueStacked = /* @__PURE__ */ createNowComponent<LabelValueStackedProps>({ tagName: 'now-label-value-stacked' });
