import { omit } from 'solid-js';
import { Dynamic } from '@solidjs/web';
import type { JSX } from '@solidjs/web';

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type HeadingProps = JSX.HTMLAttributes<HTMLHeadingElement> & {
  /** Which of `h1` to `h6` to render, and its size. Default `1`. */
  level?: HeadingLevel;
};

export function Heading(props: HeadingProps): JSX.Element {
  const rest = omit(props, 'level', 'class');
  return (
    <Dynamic
      component={`h${props.level ?? 1}`}
      class={['ds-heading', `ds-heading--h${props.level ?? 1}`, props.class]}
      {...rest}
    />
  );
}
