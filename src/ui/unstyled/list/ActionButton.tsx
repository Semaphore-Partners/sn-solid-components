import type { JSX } from '@solidjs/web';
import { Button } from '../Button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../Tooltip';

/** How long a pointer rests on one of the list's buttons before its tooltip shows. */
const TOOLTIP_DELAY_MS = 300;

export type ListActionButtonProps = {
  /** The button's accessible name, and its tooltip. */
  label: string;
  icon: JSX.Element;
  /** Shown after the icon: the count of applied filters, say. */
  badge?: JSX.Element;
  /** Makes it a toggle, with `aria-pressed`. */
  pressed?: boolean;
  class?: string;
  onClick: () => void;
};

/** One of the list's icon buttons: Refresh, Edit columns, Show or Hide filters, and the filter row's clear buttons. */
export function ListActionButton(props: ListActionButtonProps): JSX.Element {
  return (
    <Tooltip openDelay={TOOLTIP_DELAY_MS} ignoreSafeArea>
      <TooltipTrigger
        as={Button}
        variant="bare"
        iconOnly
        class={props.class ?? 'ds-list__toolbar-btn'}
        aria-label={props.label}
        aria-pressed={props.pressed === undefined ? undefined : props.pressed ? 'true' : 'false'}
        onClick={() => props.onClick()}
      >
        {props.icon}
        {props.badge}
      </TooltipTrigger>
      <TooltipContent>{props.label}</TooltipContent>
    </Tooltip>
  );
}

/** Holds a clear button's place while there is nothing to clear, so its column keeps its width when the button appears. */
export function RemoveButtonSlot(): JSX.Element {
  return <span class="ds-list__filter-remove-slot" aria-hidden="true" />;
}
