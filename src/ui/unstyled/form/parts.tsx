import { createEffect, createSignal, For, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Button } from '../Button';
import type { ButtonVariant } from '../Button';
import { NotificationMessage, NotificationStack } from '../NotificationMessage';
import {
  FormActionsContext,
  FormActionsRegistry,
  FormDirtyContext,
  FormDirtyRegistry,
  FormMessagesContext,
  FormMessagesRegistry,
  useFormActions,
  useFormMessagesService,
} from './context';
import type { FormActionsState, FormDirtyState } from './context';
import type { FormMessagesService, MessagePlacement } from './messages';
import { Skeleton } from './Skeleton';

export type OfferedPlacement = Exclude<MessagePlacement, 'hidden'>;

export type FormMessagesProps = {
  /** The placement this renderer is: it shows the messages bound for it. */
  offers: OfferedPlacement;
  class?: JSX.HTMLAttributes<HTMLDivElement>['class'];
};

/**
 * Shows a form's messages for one placement. `NowForm` has its own at the
 * top, the bottom, in the action bar and as toasts; put another anywhere
 * under the form or its `NowFormProvider`.
 */
export function FormMessages(props: FormMessagesProps): JSX.Element {
  const service = useFormMessagesService();
  // Tells the form this placement exists, so messages can be sent to it.
  createEffect(
    () => ({ service: service(), offers: props.offers }),
    (now) => now.service?.register(now.offers),
  );
  const messages = () => service()?.messagesFor(props.offers) ?? [];
  const dismissable = () => props.offers === 'toast';
  return (
    <Show when={messages().length > 0}>
      <NotificationStack placement={dismissable() ? 'toast' : 'inline'} class={props.class}>
        <For each={messages()} keyed={(message) => message.id}>
          {(message) => (
            <NotificationMessage
              level={message().level}
              detail={message().detail}
              onDismiss={dismissable() ? () => service()?.dismiss(message().id) : undefined}
            >
              {message().text}
            </NotificationMessage>
          )}
        </For>
      </NotificationStack>
    </Show>
  );
}

export type FormActionOverride = {
  label?: string;
  variant?: ButtonVariant;
};

export type NowFormActionsProps = {
  class?: JSX.HTMLAttributes<HTMLDivElement>['class'];
  /** Relabel or restyle an action in this bar, by its `name`. */
  actionOverrides?: Record<string, FormActionOverride>;
};

/**
 * A form's action bar: Save, Delete, Cancel and the rest. `NowForm` puts one
 * at its foot; put another in a header by wrapping both in a
 * `NowFormProvider`. Its Save submits the form from wherever it is.
 */
export function NowFormActions(props: NowFormActionsProps): JSX.Element {
  const read = useFormActions();
  return (
    <Show when={read()?.actions.length ? read() : null}>
      {(state) => (
        <div class={['ds-form__actions', props.class]}>
          <For each={state().actions} keyed={(action) => action.name}>
            {(action) => {
              const override = () => props.actionOverrides?.[action().name];
              const label = () => override()?.label ?? action().label;
              const disabled = () => state().busy || !!action().disabled?.(state().actionCtx);
              return (
                <Show
                  when={action().submit}
                  fallback={
                    <Button
                      data-action={action().name}
                      type="button"
                      variant={override()?.variant ?? action().variant ?? 'secondary'}
                      title={action().title}
                      disabled={disabled()}
                      onClick={() => state().runAction(action())}
                    >
                      {state().busyAction === action().name ? 'Working…' : label()}
                    </Button>
                  }
                >
                  <Button
                    data-action={action().name}
                    type="submit"
                    form={state().formId}
                    variant={override()?.variant ?? action().variant ?? 'primary'}
                    disabled={disabled()}
                  >
                    {state().submitting ? 'Saving…' : label()}
                  </Button>
                </Show>
              );
            }}
          </For>
          <FormMessages offers="actionbar" class="ds-form__actions-messages" />
        </div>
      )}
    </Show>
  );
}

/**
 * Lets parts outside a `NowForm` reach it: wrap the form and, say, a header
 * holding a `NowFormActions`, and the header's bar drives the form. The same
 * goes for `useFormDirty` and `FormMessages`. It adds no element.
 */
export function NowFormProvider(props: { children?: JSX.Element }): JSX.Element {
  const [actions, setActions] = createSignal<FormActionsState | null>(null);
  const [dirty, setDirty] = createSignal<FormDirtyState | null>(null);
  const [messages, setMessages] = createSignal<FormMessagesService | null>(null);
  return (
    <FormActionsRegistry value={(value) => setActions(() => value)}>
      <FormActionsContext value={actions}>
        <FormDirtyRegistry value={(value) => setDirty(() => value)}>
          <FormDirtyContext value={dirty}>
            <FormMessagesRegistry value={(value) => setMessages(() => value)}>
              <FormMessagesContext value={messages}>{props.children}</FormMessagesContext>
            </FormMessagesRegistry>
          </FormDirtyContext>
        </FormDirtyRegistry>
      </FormActionsContext>
    </FormActionsRegistry>
  );
}

/** What a table form shows while its record loads. */
export function FormSkeleton(props: { class?: JSX.HTMLAttributes<HTMLDivElement>['class'] }): JSX.Element {
  return (
    <>
      <span role="status" class="ds-form__sr-status">
        Loading…
      </span>
      <div class={['ds-form', props.class]} aria-busy="true">
        <div class="ds-form__section">
          <div class="ds-form__section-rows">
            <For each={[0, 1, 2]}>
              {() => (
                <div class="ds-form__row" style={{ 'grid-template-columns': 'repeat(2, minmax(0, 1fr))' }}>
                  <For each={[0, 1]}>
                    {() => (
                      <div class="ds-form__field">
                        <Skeleton width="30%" />
                        <Skeleton height="40px" radius="var(--ds-radius-md)" />
                      </div>
                    )}
                  </For>
                </div>
              )}
            </For>
          </div>
        </div>
      </div>
    </>
  );
}
