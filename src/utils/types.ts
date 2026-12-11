import type { JSX } from '@solidjs/web';

/** ARIA attributes that can be set on web component sub-elements */
export interface NowAriaAttributes {
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-expanded'?: boolean | 'true' | 'false';
  'aria-hidden'?: boolean | 'true' | 'false';
  'aria-live'?: 'polite' | 'assertive' | 'off';
  'aria-pressed'?: boolean | 'true' | 'false' | 'mixed';
  'aria-selected'?: boolean | 'true' | 'false';
  'aria-checked'?: boolean | 'true' | 'false' | 'mixed';
  'aria-disabled'?: boolean | 'true' | 'false';
  'aria-controls'?: string;
  'aria-owns'?: string;
  'aria-haspopup'?: boolean | 'true' | 'false' | 'menu' | 'listbox' | 'tree' | 'grid' | 'dialog';
  'aria-busy'?: boolean | 'true' | 'false';
  'aria-valuemin'?: number;
  'aria-valuemax'?: number;
  'aria-valuenow'?: number;
  'aria-valuetext'?: string;
  role?: string;
  [key: `aria-${string}`]: string | boolean | number | undefined;
}

/** Make specific keys required */
export type WithRequired<T, K extends keyof T> = T & { [P in K]-?: T[P] };

/**
 * Heading level for the HDS components that render an `<h1>`–`<h6>`.
 *
 * The underlying elements validate this against a *string* enum and log a
 * schema error for a numeric value, but the React library types it as a
 * number. Both are accepted here; prefer the string form.
 */
export type NowHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6 | '1' | '2' | '3' | '4' | '5' | '6';

/** Base props that all component wrappers accept */
export interface BaseComponentProps {
  ref?: HTMLElement | ((el: HTMLElement) => void);
  children?: JSX.Element;
  class?: string;
  style?: JSX.CSSProperties | string;
}
