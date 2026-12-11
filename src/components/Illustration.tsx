import { createNowComponent } from '../utils/createNowComponent';
import type { BaseComponentProps } from '../utils/types';

/** The illustration assets bundled with HDS. */
export type IllustrationName =
  | 'add-attachment'
  | 'add-data'
  | 'completed-tasks'
  | 'error'
  | 'first-time-user'
  | 'interrupted'
  | 'no-activities'
  | 'no-data'
  | 'no-search-results'
  | 'offline'
  | 'permissions'
  | 'unconfigured';

export interface IllustrationProps extends BaseComponentProps {
  /** Illustration asset. Required by the element. */
  illustration: IllustrationName;
  size?: 'auto' | 'sm' | 'md' | 'lg';
  alt?: string;
}

export const Illustration = /* @__PURE__ */ createNowComponent<IllustrationProps>({ tagName: 'now-illustration' });
