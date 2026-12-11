import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

export interface CollapseProps extends BaseComponentProps {
  expanded?: boolean;
  ariaHidden?: 'true' | 'false';
}

export const Collapse = /* @__PURE__ */ createNowComponent<CollapseProps>({ tagName: 'now-collapse' });
