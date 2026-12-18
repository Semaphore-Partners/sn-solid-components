import { usePopperContext } from '@kobalte/core/popper';

/**
 * ServiceNow's styles are written for Radix's popper: the side the content
 * landed on as `data-side`, and where it grows from as a CSS variable.
 * Kobalte knows both under its own names.
 */
export const sideOf = (): string => usePopperContext().currentPlacement().split('-')[0];

export const radixOrigin = (kind: 'tooltip' | 'popover' | 'hovercard' | 'menu' | 'select' | 'combobox') => ({
  '--radix-popper-transform-origin': `var(--kb-${kind}-content-transform-origin)`,
});
