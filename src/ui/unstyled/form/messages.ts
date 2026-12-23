import { createEffect, createMemo, createSignal, untrack } from 'solid-js';
import { STRIP_MARKUP_DEFAULT, stripMessageHtml } from '@servicenow/ui-sdk';

/** Which kind of message it is. Selects the options and the default placement. */
export type MessageBucket = 'load' | 'action' | 'session';
/** Where a message renders. `'hidden'` means no renderer receives it. */
export type MessagePlacement = 'top' | 'bottom' | 'actionbar' | 'toast' | 'hidden';
export type MessageLevel = 'neutral' | 'caution' | 'negative';
/** What produced a message: the handle `onMessage` matches on. */
export type MessageOperation = 'load' | 'validate' | 'save' | 'delete' | 'ui-action';

export type MessageInput = {
  operation?: MessageOperation;
  level?: MessageLevel;
  text: string;
  detail?: string;
};

export type PublishedMessage = {
  id: number;
  bucket: MessageBucket;
  operation?: MessageOperation;
  level: MessageLevel;
  text: string;
  detail?: string;
  /** Set by `onMessage`; wins over the bucket's `display` option. */
  displayOverride?: MessagePlacement;
};

/** Passed to `onMessage` once per published message. */
export type FormMessageEvent = PublishedMessage & {
  /** Drop the message. It is never stored and no renderer sees it. */
  preventDefault: () => void;
  /** Send it somewhere other than its bucket's placement. */
  setDisplay: (placement: MessagePlacement) => void;
};

export type BucketOptions = {
  /** Where this bucket's messages go. Defaults to the head of its fallback chain. */
  display?: MessagePlacement;
  /**
   * Reduce message text (and `detail`) to its text content before storing
   * it. Defaults to `true` for `load` and `session`, `false` for `action`.
   */
  stripMarkup?: boolean;
};

export type FormMessageOptions = {
  /** Messages the server sent with the record. */
  load?: BucketOptions;
  /** What a validation, save, delete or action reported. */
  action?: BucketOptions & {
    /** Show a failure's technical detail under its message. Default false. */
    showDetail?: boolean;
  };
  /** What the instance's rules said while they ran. */
  session?: BucketOptions;
  /** Sees every message before it is stored. */
  onMessage?: (event: FormMessageEvent) => void;
};

/**
 * Each bucket's placement preference, most wanted first. The head is the
 * default; the rest is where a message goes when nothing offers its first choice.
 */
export const FALLBACK: Record<MessageBucket, readonly MessagePlacement[]> = {
  load: ['top', 'bottom', 'actionbar', 'toast'],
  action: ['actionbar', 'bottom', 'top', 'toast'],
  session: ['toast', 'top', 'bottom', 'actionbar'],
};

const STRIP_BY_DEFAULT: Record<MessageBucket, boolean> = {
  load: STRIP_MARKUP_DEFAULT,
  session: true,
  action: false,
};

export type MessagesState = {
  messages: readonly PublishedMessage[];
  nextId: number;
};
export const EMPTY_STATE: MessagesState = { messages: [], nextId: 1 };
const NO_MESSAGES: readonly PublishedMessage[] = [];

export function publish(
  state: MessagesState,
  bucket: MessageBucket,
  inputs: readonly MessageInput[],
  options: FormMessageOptions = {},
  mode: 'set' | 'add' = 'add',
): MessagesState {
  const kept = mode === 'set' ? state.messages.filter((message) => message.bucket !== bucket) : state.messages;
  const dropped = kept.length !== state.messages.length;
  if (inputs.length === 0) return dropped ? { ...state, messages: kept } : state;
  const strip = options[bucket]?.stripMarkup ?? STRIP_BY_DEFAULT[bucket];
  const added: PublishedMessage[] = [];
  let nextId = state.nextId;
  for (const input of inputs) {
    const text = strip ? stripMessageHtml(input.text) : input.text;
    if (text.trim() === '') continue;
    const message: PublishedMessage = {
      id: nextId,
      bucket,
      level: input.level ?? 'neutral',
      text,
      ...(input.operation ? { operation: input.operation } : {}),
      ...(input.detail ? { detail: strip ? stripMessageHtml(input.detail) : input.detail } : {}),
    };
    let prevented = false;
    let override: MessagePlacement | undefined;
    options.onMessage?.({
      ...message,
      preventDefault: () => {
        prevented = true;
      },
      setDisplay: (placement) => {
        override = placement;
      },
    });
    if (prevented) continue;
    nextId += 1;
    added.push(override ? { ...message, displayOverride: override } : message);
  }
  if (added.length === 0) return dropped ? { ...state, messages: kept } : state;
  return { messages: [...kept, ...added], nextId };
}

export function removeFrom(
  state: MessagesState,
  bucket: MessageBucket,
  match: (message: PublishedMessage) => boolean,
): MessagesState {
  const kept = state.messages.filter((message) => message.bucket !== bucket || !match(message));
  return kept.length === state.messages.length ? state : { ...state, messages: kept };
}

export function wantedPlacement(message: PublishedMessage, options: FormMessageOptions): MessagePlacement {
  return message.displayOverride ?? options[message.bucket]?.display ?? FALLBACK[message.bucket][0];
}

export function resolvePlacement(
  message: PublishedMessage,
  options: FormMessageOptions,
  registered: ReadonlySet<MessagePlacement>,
): MessagePlacement | null {
  const wanted = wantedPlacement(message, options);
  if (wanted === 'hidden') return null;
  if (registered.has(wanted)) return wanted;
  return FALLBACK[message.bucket].find((placement) => registered.has(placement)) ?? null;
}

export function partition(
  state: MessagesState,
  options: FormMessageOptions,
  registered: ReadonlySet<MessagePlacement>,
  dismissed: ReadonlySet<number>,
): Map<MessagePlacement, PublishedMessage[]> {
  const byPlacement = new Map<MessagePlacement, PublishedMessage[]>();
  const showActionDetail = options.action?.showDetail ?? false;
  for (const message of state.messages) {
    if (dismissed.has(message.id)) continue;
    const placement = resolvePlacement(message, options, registered);
    if (!placement) continue;
    const showDetail = message.bucket !== 'action' || showActionDetail;
    const ready = message.detail && !showDetail ? { ...message, detail: undefined } : message;
    const group = byPlacement.get(placement);
    if (group) group.push(ready);
    else byPlacement.set(placement, [ready]);
  }
  return byPlacement;
}

/**
 * One form's messages. Publishers push with `set` (start a batch) and `add`
 * (contribute to it). Renderers read `messagesFor` the placement they offer,
 * and `register` it so the service knows what exists.
 */
export type FormMessagesService = {
  set: (bucket: MessageBucket, messages: readonly MessageInput[]) => void;
  add: (bucket: MessageBucket, messages: readonly MessageInput[]) => void;
  remove: (bucket: MessageBucket, match: (message: PublishedMessage) => boolean) => void;
  dismiss: (id: number) => void;
  /** Reactive: read it in JSX or a memo. */
  messagesFor: (placement: MessagePlacement) => readonly PublishedMessage[];
  /** Returns the function that takes the placement back out. */
  register: (placement: MessagePlacement) => () => void;
};

/** The messages no mounted `FormMessages` will show: not dismissed, not hidden, and with nowhere in their chain. */
export function unclaimedMessages(
  state: MessagesState,
  options: FormMessageOptions,
  registered: ReadonlySet<MessagePlacement>,
  dismissed: ReadonlySet<number>,
): PublishedMessage[] {
  return state.messages.filter(
    (message) =>
      !dismissed.has(message.id) &&
      wantedPlacement(message, options) !== 'hidden' &&
      resolvePlacement(message, options, registered) === null,
  );
}

export function createFormMessages(options: () => FormMessageOptions | undefined): FormMessagesService {
  const [state, setState] = createSignal<MessagesState>(EMPTY_STATE);
  // Counted, so two renderers offering one placement don't cancel each other.
  const [offers, setOffers] = createSignal<Readonly<Partial<Record<MessagePlacement, number>>>>({});
  const [dismissed, setDismissed] = createSignal<ReadonlySet<number>>(new Set());
  const current = () => options() ?? {};
  const registered = createMemo<ReadonlySet<MessagePlacement>>(
    () => new Set((Object.keys(offers()) as MessagePlacement[]).filter((placement) => (offers()[placement] ?? 0) > 0)),
  );
  const byPlacement = createMemo(() => partition(state(), current(), registered(), dismissed()));

  const warned = new Set<number>();
  createEffect(
    () => unclaimedMessages(state(), current(), registered(), dismissed()),
    (unclaimed) => {
      for (const message of unclaimed) {
        if (warned.has(message.id)) continue;
        warned.add(message.id);
        const from = message.operation ? ` from ${message.operation}` : '';
        console.warn(
          `[sn-solid-components] A "${message.bucket}" message${from} asked for the "${wantedPlacement(message, untrack(current))}" placement and has nowhere to render: no <FormMessages> offers any of ${FALLBACK[message.bucket].join(', ')}.`,
        );
      }
    },
  );

  // Publishing is an event: a message is stripped, and shown to `onMessage`,
  // under the options in force when it is published, wherever that happens.
  const now = () => untrack(current);
  return {
    set: (bucket, messages) => setState((prev) => publish(prev, bucket, messages, now(), 'set')),
    add: (bucket, messages) => setState((prev) => publish(prev, bucket, messages, now(), 'add')),
    remove: (bucket, match) => setState((prev) => removeFrom(prev, bucket, match)),
    dismiss: (id) => setDismissed((prev) => (prev.has(id) ? prev : new Set(prev).add(id))),
    messagesFor: (placement) => byPlacement().get(placement) ?? NO_MESSAGES,
    register: (placement) => {
      setOffers((prev) => ({ ...prev, [placement]: (prev[placement] ?? 0) + 1 }));
      return () => setOffers((prev) => ({ ...prev, [placement]: Math.max(0, (prev[placement] ?? 0) - 1) }));
    },
  };
}
