import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';

export type ProgressTone = 'accent' | 'positive' | 'caution' | 'negative';

export type ProgressProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** How far along, from 0 to `max`. `null` means it can't be measured yet. Default `0`. */
  value?: number | null;
  /** Default `100`. */
  max?: number;
  /** Default `"accent"`. */
  tone?: ProgressTone;
};

export function Progress(props: ProgressProps): JSX.Element {
  const rest = omit(props, 'value', 'max', 'tone', 'class', 'children');
  const max = () => props.max ?? 100;
  const value = () => {
    const given = props.value === undefined ? 0 : props.value;
    return given === null ? null : Math.min(Math.max(given, 0), max());
  };
  const percent = () => ((value() ?? 0) / max()) * 100;
  const state = () => (value() === null ? 'indeterminate' : value() === max() ? 'complete' : 'loading');
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max()}
      aria-valuenow={value() ?? undefined}
      data-state={state()}
      class={['ds-progress', { [`ds-progress--${props.tone}`]: !!props.tone && props.tone !== 'accent' }, props.class]}
      {...rest}
    >
      <div
        class="ds-progress__indicator"
        data-state={state()}
        style={{ transform: `translateX(-${100 - percent()}%)` }}
      />
    </div>
  );
}
