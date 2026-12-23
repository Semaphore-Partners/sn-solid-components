import { children, createUniqueId, For, omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import * as KSlider from '@kobalte/core/slider';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';

export type SliderProps = PolymorphicProps<
  'div',
  KSlider.SliderRootProps<'div'> & {
    /** A visible label above the slider. */
    label?: JSX.Element;
    /** A name for each thumb, for a range: `["From", "To"]`. */
    thumbLabels?: string[];
  }
>;

/**
 * One value, or a range with two. `value` is always a list, one number per
 * thumb; the default is a single thumb at 50.
 */
export function Slider(props: SliderProps): JSX.Element {
  const rest = omit(props, 'class', 'label', 'thumbLabels', 'children', 'aria-label', 'aria-labelledby');
  const label = children(() => props.label);
  const labelId = `${createUniqueId()}-label`;
  const values = () => props.value ?? props.defaultValue ?? [50];
  const labelledBy = () =>
    props['aria-labelledby'] ?? (props['aria-label'] === undefined && label() ? labelId : undefined);
  const thumbName = (index: number) => {
    const explicit = props.thumbLabels?.[index];
    if (explicit) return { 'aria-label': explicit };
    if (values().length === 1) {
      const by = labelledBy();
      if (by) return { 'aria-labelledby': by };
      if (props['aria-label']) return { 'aria-label': props['aria-label'] };
    }
    return { 'aria-label': `Value ${index + 1}` };
  };

  const slider = () => (
    <KSlider.Root
      defaultValue={[50]}
      {...rest}
      // The root is a group, so it takes the slider's name as its thumbs do.
      aria-label={props['aria-label']}
      aria-labelledby={labelledBy()}
      // One thumb is named itself, and a group around it would say its name twice.
      role={values().length > 1 ? 'group' : 'presentation'}
      class={['ds-slider', props.class]}
    >
      <KSlider.Track class="ds-slider__track">
        <KSlider.Fill class="ds-slider__range" />
      </KSlider.Track>
      {/* Beside the track, not in it: the styles centre the thumbs on the root. */}
      <For each={values()}>
        {(_, index) => (
          // Named on the thumb, which is what takes focus, as well as on its input.
          <KSlider.Thumb class="ds-slider__thumb" {...thumbName(index())}>
            {/* There to post with a form. The thumb is the slider a screen
                reader meets; a second one inside it would be read twice. */}
            <KSlider.Input {...thumbName(index())} aria-hidden="true" />
          </KSlider.Thumb>
        )}
      </For>
    </KSlider.Root>
  );
  return (
    <Show when={label()} fallback={slider()}>
      <div
        class="ds-slider-field"
        data-disabled={props.disabled ? '' : undefined}
      >
        <span id={labelId} class="ds-slider-field__label">
          {label()}
        </span>
        {slider()}
      </div>
    </Show>
  );
}
