import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import * as KImage from '@kobalte/core/image';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';

export type AvatarSize = 'sm' | 'md' | 'lg';

export type AvatarProps = PolymorphicProps<
  'span',
  KImage.ImageRootProps<'span'> & {
    /** The picture. While it loads, or if it fails, `fallback` shows. */
    src?: string;
    alt?: string;
    /** Usually initials. */
    fallback?: JSX.Element;
    /** Default `"md"`. */
    size?: AvatarSize;
  }
>;

export function Avatar(props: AvatarProps): JSX.Element {
  const rest = omit(props, 'src', 'alt', 'fallback', 'size', 'class', 'children');
  return (
    // A picture that loads fast never flashes the fallback first.
    <KImage.Root
      fallbackDelay={props.src ? 200 : 0}
      {...rest}
      class={['ds-avatar', `ds-avatar--${props.size ?? 'md'}`, props.class]}
    >
      <Show when={props.src}>
        <KImage.Img class="ds-avatar__image" src={props.src} alt={props.alt ?? ''} />
      </Show>
      <KImage.Fallback class="ds-avatar__fallback">{props.fallback}</KImage.Fallback>
    </KImage.Root>
  );
}
