import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';

export type SkeletonProps = Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'style'> & {
  width?: string;
  height?: string;
  radius?: string;
};

/** A grey block that stands where content is loading. */
export function Skeleton(props: SkeletonProps): JSX.Element {
  return (
    <span
      aria-hidden="true"
      {...omit(props, 'class', 'width', 'height', 'radius')}
      class={['ds-skeleton', props.class]}
      style={{ width: props.width, height: props.height, 'border-radius': props.radius }}
    />
  );
}
