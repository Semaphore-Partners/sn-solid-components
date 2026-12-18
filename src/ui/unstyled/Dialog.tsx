import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import * as KDialog from '@kobalte/core/dialog';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';

/**
 * ServiceNow's stylesheets select on Radix's `data-state`. Kobalte marks the
 * same thing with `data-expanded` and `data-closed`, so each part that the
 * styles animate also carries `data-state`.
 */
const stateOf = () => (KDialog.useDialogContext().isOpen() ? 'open' : 'closed');

/** The dialog's root: holds the open state. Renders no element of its own. */
export const Dialog = KDialog.Root;
export type DialogProps = KDialog.DialogRootProps;

/** The button that opens the dialog. */
export const DialogTrigger = KDialog.Trigger;
/** A button that closes the dialog. */
export const DialogClose = KDialog.CloseButton;

/** Dialog width: sm 300px, md 512px, lg 800px, xl 1140px. */
export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';
/** Where the dialog sits: centred, or a full-height sheet at the inline end. */
export type DialogPlacement = 'center' | 'end';

export type DialogContentProps = PolymorphicProps<
  'div',
  KDialog.DialogContentProps<'div'> & {
    /**
     * Hide the built-in close button in the corner. Set only when the dialog
     * offers another way out. Escape and a click on the overlay still close it.
     */
    hideCloseButton?: boolean;
    /** Width. Never wider than the viewport less a 16px gutter. Default `"md"`. */
    size?: DialogSize;
    /** `"end"` docks the dialog as a full-height side sheet. Default `"center"`. */
    placement?: DialogPlacement;
  }
>;

/** The dialog's panel, portalled to the body over a dimmed overlay. */
export function DialogContent(props: DialogContentProps): JSX.Element {
  const rest = omit(props, 'class', 'children', 'hideCloseButton', 'size', 'placement');
  return (
    <KDialog.Portal>
      <KDialog.Overlay class="ds-overlay" data-state={stateOf()} />
      <KDialog.Content
        class={[
          'ds-panel',
          'ds-dialog-content',
          `ds-dialog-content--${props.size ?? 'md'}`,
          { 'ds-dialog-content--end': props.placement === 'end' },
          props.class,
        ]}
        data-state={stateOf()}
        {...rest}
      >
        {props.children}
        <Show when={!props.hideCloseButton}>
          <KDialog.CloseButton class="ds-dialog-close" aria-label="Close">
            <CloseIcon />
          </KDialog.CloseButton>
        </Show>
      </KDialog.Content>
    </KDialog.Portal>
  );
}

/** The dialog's accessible name. Renders an `<h2>`. */
export function DialogTitle(props: PolymorphicProps<'h2', KDialog.DialogTitleProps<'h2'>>): JSX.Element {
  const rest = omit(props, 'class');
  return <KDialog.Title class={['ds-dialog-title', props.class]} {...rest} />;
}

/** The dialog's accessible description. Renders a `<p>`. */
export function DialogDescription(props: PolymorphicProps<'p', KDialog.DialogDescriptionProps<'p'>>): JSX.Element {
  const rest = omit(props, 'class');
  return <KDialog.Description class={['ds-dialog-description', props.class]} {...rest} />;
}

/**
 * Top section of a sectioned dialog: holds the title and description. Use it
 * with `DialogBody` so the header and footer stay put while the body scrolls.
 */
export function DialogHeader(props: JSX.HTMLAttributes<HTMLDivElement>): JSX.Element {
  const rest = omit(props, 'class');
  return <div class={['ds-dialog-header', props.class]} {...rest} />;
}

/** Scrolling middle section of a sectioned dialog. */
export function DialogBody(props: JSX.HTMLAttributes<HTMLDivElement>): JSX.Element {
  const rest = omit(props, 'class');
  return <div class={['ds-dialog-body', props.class]} {...rest} />;
}

/** Bottom section of a dialog: its buttons. */
export function DialogFooter(props: JSX.HTMLAttributes<HTMLDivElement>): JSX.Element {
  const rest = omit(props, 'class');
  return <div class={['ds-dialog-footer', props.class]} {...rest} />;
}

// The cross from Radix Icons (MIT), which `@servicenow/ui-react` uses here.
function CloseIcon(): JSX.Element {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
      <path
        d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
        fill="currentColor"
        fill-rule="evenodd"
        clip-rule="evenodd"
      />
    </svg>
  );
}
