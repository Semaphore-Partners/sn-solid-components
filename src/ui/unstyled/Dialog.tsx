import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import * as KDialog from '@kobalte/core/dialog';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';
import { Icon } from './icons';
import * as paths from './iconPaths';

/**
 * ServiceNow's stylesheets select on Radix's `data-state`. Kobalte marks the
 * same thing with `data-expanded` and `data-closed`, so each part that the
 * styles animate also carries `data-state`.
 */
const stateOf = () => (KDialog.useDialogContext().isOpen() ? 'open' : 'closed');

/**
 * Kobalte names every close button "Dismiss" unless it is given a name, and
 * that name replaces the button's own text ("Cancel", "Reassign") for a
 * screen reader. With none to fall back on, the text is the name.
 */
export const UNNAMED_CLOSE = { dismiss: undefined as unknown as string };

/** The dialog's root: holds the open state. Renders no element of its own. */
export function Dialog(props: DialogProps): JSX.Element {
  return <KDialog.Root translations={UNNAMED_CLOSE} {...props} />;
}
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
  const mount = usePortalMount();
  const rest = omit(props, 'class', 'children', 'hideCloseButton', 'size', 'placement');
  return (
    <KDialog.Portal mount={mount()}>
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
            <Icon path={paths.cross} />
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

