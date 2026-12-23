import { createMemo, omit, Show } from 'solid-js';
import { Dynamic } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { hintOf, isDisplayMode, isEditable, labelOf } from '@servicenow/ui-sdk';
import type { UIOptions, WidgetContext } from '@servicenow/ui-sdk';
import { useFieldA11y } from './fieldA11y';
import { Tooltip, TooltipContent, TooltipTrigger } from './Tooltip';

export { FieldA11yContext, useFieldA11y } from './fieldA11y';
export type { FieldA11y } from './fieldA11y';

/**
 * Splits a field's UI options into a class and the HTML attributes to put on
 * its wrapper. Everything that is not a `ui:` option is an attribute.
 */
export function extraHtmlAttrs(ui: UIOptions | undefined): {
  extraClass: string | undefined;
  attrs: Record<string, unknown>;
} {
  let extraClass: string | undefined;
  const attrs: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(ui ?? {})) {
    if (key.startsWith('ui:')) continue;
    if (key === 'class' || key === 'className') extraClass = value as string;
    else attrs[key] = value;
  }
  return { extraClass, attrs };
}

export type FieldShellProps = {
  /** The wrapper's element. Default `"div"`. */
  as?: 'div' | 'fieldset';
  /** Given, the whole field shows it in a tooltip on hover or focus. */
  hint?: string;
  class?: JSX.HTMLAttributes<HTMLDivElement>['class'];
  children?: JSX.Element;
  [attribute: string]: unknown;
};

/** A field's outer element, which is also what its hint's tooltip hangs on. */
export function FieldShell(props: FieldShellProps): JSX.Element {
  const rest = omit(props, 'as', 'hint');
  return (
    <Show when={props.hint} fallback={<Dynamic component={props.as ?? 'div'} {...rest} />}>
      <Tooltip openDelay={300} ignoreSafeArea>
        <TooltipTrigger as={props.as ?? 'div'} {...rest} />
        <TooltipContent>{props.hint}</TooltipContent>
      </Tooltip>
    </Show>
  );
}

const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: '0',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  'white-space': 'nowrap',
  border: '0',
} as const;

export type FieldWrapperProps = {
  /** The field, as a widget receives it. */
  ctx: WidgetContext;
  /** Adds `ds-form__field--<modifier>`. */
  modifier?: string;
  hideLabel?: boolean;
  /** `"legend"` when the wrapper is a fieldset. Default `"label"`. */
  labelTag?: 'label' | 'legend';
  children?: JSX.Element;
};

/**
 * The frame every form field sits in: its label, its required mark and its
 * hint, around the control. A custom widget wraps its control in this to
 * look and read like the built-in ones.
 */
export function FieldWrapper(props: FieldWrapperProps): JSX.Element {
  const a11y = useFieldA11y();
  const extra = createMemo(() => extraHtmlAttrs(props.ctx.ui));
  const hint = () => hintOf(props.ctx);
  const showRequired = () => !!props.ctx.required && isEditable(props.ctx) && !isDisplayMode(props.ctx);
  const labelTag = () => props.labelTag ?? 'label';
  return (
    <FieldShell
      hint={hint()}
      class={['ds-form__field', props.modifier && `ds-form__field--${props.modifier}`, extra().extraClass]}
      data-field={props.ctx.name}
      {...extra().attrs}
    >
      <Show when={!props.hideLabel}>
        <Dynamic
          component={labelTag()}
          class={['ds-form__label', { 'ds-form__label--required': showRequired() }]}
          id={a11y()?.labelId}
          for={labelTag() === 'label' ? a11y()?.id : undefined}
        >
          {labelOf(props.ctx)}
          <Show when={showRequired()}>
            <span class="ds-form__required-marker" aria-hidden="true">
              {' *'}
            </span>
          </Show>
        </Dynamic>
      </Show>
      {/* In the page while the tooltip is closed, for aria-describedby. */}
      <Show when={hint() && a11y()?.hintId}>
        <span id={a11y()?.hintId} style={VISUALLY_HIDDEN}>
          {hint()}
        </span>
      </Show>
      {props.children}
    </FieldShell>
  );
}
