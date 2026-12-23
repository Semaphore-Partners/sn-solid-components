import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import * as KAlertDialog from '@kobalte/core/alert-dialog';
import { useDialogContext } from '@kobalte/core/dialog';
import { UNNAMED_CLOSE } from './Dialog';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';

const stateOf = () => (useDialogContext().isOpen() ? 'open' : 'closed');

/**
 * A dialog that interrupts for an answer: it has no close button in the
 * corner and a click outside does not dismiss it. Holds the open state.
 */
export function AlertDialog(props: AlertDialogProps): JSX.Element {
  return <KAlertDialog.Root translations={UNNAMED_CLOSE} {...props} />;
}
export type AlertDialogProps = KAlertDialog.AlertDialogRootProps;

export const AlertDialogTrigger = KAlertDialog.Trigger;
/** The button that goes ahead. It closes the dialog; do the work in its `onClick`. */
export const AlertDialogAction = KAlertDialog.CloseButton;
/** The button that backs out. */
export const AlertDialogCancel = KAlertDialog.CloseButton;

export type AlertDialogContentProps = PolymorphicProps<'div', KAlertDialog.AlertDialogContentProps<'div'>>;

export function AlertDialogContent(props: AlertDialogContentProps): JSX.Element {
  const mount = usePortalMount();
  return (
    <KAlertDialog.Portal mount={mount()}>
      <KAlertDialog.Overlay class="ds-overlay" data-state={stateOf()} />
      <KAlertDialog.Content
        // It asks a question, so only its buttons and Escape answer it.
        onInteractOutside={(event) => event.preventDefault()}
        {...omit(props, 'class')}
        class={['ds-panel', 'ds-dialog-content', props.class]}
        data-state={stateOf()}
      />
    </KAlertDialog.Portal>
  );
}

export type AlertDialogTitleProps = PolymorphicProps<'h2', KAlertDialog.AlertDialogTitleProps<'h2'>>;

export function AlertDialogTitle(props: AlertDialogTitleProps): JSX.Element {
  return <KAlertDialog.Title {...omit(props, 'class')} class={['ds-dialog-title', props.class]} />;
}

export type AlertDialogDescriptionProps = PolymorphicProps<'p', KAlertDialog.AlertDialogDescriptionProps<'p'>>;

export function AlertDialogDescription(props: AlertDialogDescriptionProps): JSX.Element {
  return <KAlertDialog.Description {...omit(props, 'class')} class={['ds-dialog-description', props.class]} />;
}

type DivProps = JSX.HTMLAttributes<HTMLDivElement>;

export function AlertDialogHeader(props: DivProps): JSX.Element {
  return <div {...omit(props, 'class')} class={['ds-dialog-header', props.class]} />;
}

export function AlertDialogBody(props: DivProps): JSX.Element {
  return <div {...omit(props, 'class')} class={['ds-dialog-body', props.class]} />;
}

export function AlertDialogFooter(props: DivProps): JSX.Element {
  return <div {...omit(props, 'class')} class={['ds-dialog-footer', props.class]} />;
}
