import type { ButtonVariant } from '../Button';
import type { MessageLevel } from './messages';

export type FormMode = 'create' | 'edit' | 'readonly' | 'display';

/** A button in the form's action bar. */
export type FormAction = {
  name: string;
  label: string;
  /** A tooltip. */
  title?: string;
  variant?: ButtonVariant;
  /** This is the form's submit button. */
  submit?: boolean;
  /** Ask first. A string is the question; an object sets the whole dialog. */
  confirm?: string | FormActionConfirm;
  hidden?: (ctx: FormActionContext) => boolean;
  disabled?: (ctx: FormActionContext) => boolean;
  onClick?: (ctx: FormActionContext) => void | Promise<void>;
};

export type FormActionConfirm = {
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ButtonVariant;
};

/** What an action's handlers are given. `data` and `mode` are read when asked for. */
export type FormActionContext = {
  readonly data: Record<string, unknown>;
  readonly mode: FormMode;
  readonly table?: string;
  readonly sysId?: string;
  /** Load the record again. Resolves once it has been fetched. */
  reload: () => Promise<void>;
  /** Report what the action did through the form's own messages. */
  addMessages: (messages: FormActionMessage[]) => void;
};

export type FormActionMessage = {
  level?: MessageLevel;
  text: string;
  detail?: string;
};

export type DefaultActionOptions = {
  hasSubmit: boolean;
  submitLabel: string;
  submitVariant?: ButtonVariant;
  hideSubmit?: boolean;
  onDelete?: (ctx: FormActionContext) => void | Promise<void>;
  deleteLabel: string;
  deleteVariant?: ButtonVariant;
  hideDelete?: boolean;
  onCancel?: () => void;
  cancelLabel: string;
  cancelVariant?: ButtonVariant;
  hideCancel?: boolean;
  extraActions?: FormAction[];
};

/** The bar, in order: Delete, the extras, Cancel, Save. */
export function buildDefaultActions(options: DefaultActionOptions): FormAction[] {
  const actions: FormAction[] = [];
  if (options.onDelete && options.hideDelete !== true) {
    actions.push({
      name: 'delete',
      label: options.deleteLabel,
      variant: options.deleteVariant ?? 'negative',
      confirm: {
        title: 'Delete this record',
        description: "This permanently deletes the record. This can't be undone.",
        confirmLabel: options.deleteLabel,
      },
      // There is no record to delete yet, unless the caller insists.
      hidden: options.hideDelete === false ? undefined : (ctx) => ctx.mode === 'create',
      onClick: options.onDelete,
    });
  }
  if (options.extraActions?.length) actions.push(...options.extraActions);
  if (options.onCancel && options.hideCancel !== true) {
    const onCancel = options.onCancel;
    actions.push({
      name: 'cancel',
      label: options.cancelLabel,
      variant: options.cancelVariant ?? 'secondary',
      onClick: () => onCancel(),
    });
  }
  if (options.hasSubmit && options.hideSubmit !== true) {
    actions.push({
      name: 'save',
      label: options.submitLabel,
      variant: options.submitVariant ?? 'primary',
      submit: true,
    });
  }
  return actions;
}
