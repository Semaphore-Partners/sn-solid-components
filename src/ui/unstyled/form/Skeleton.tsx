import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';

export type SkeletonProps = Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'style'> & {
  /** A CSS length, or a number of pixels. */
  width?: string | number;
  height?: string | number;
  radius?: string | number;
};

const lengthOf = (size: string | number | undefined) => (typeof size === 'number' ? `${size}px` : size);

/** A grey block that stands where content is loading. */
export function Skeleton(props: SkeletonProps): JSX.Element {
  return (
    <span
      aria-hidden="true"
      {...omit(props, 'class', 'width', 'height', 'radius')}
      class={['ds-skeleton', props.class]}
      style={{ width: lengthOf(props.width), height: lengthOf(props.height), 'border-radius': lengthOf(props.radius) }}
    />
  );
}
