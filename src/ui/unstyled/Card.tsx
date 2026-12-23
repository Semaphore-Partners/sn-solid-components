import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';

type DivProps = JSX.HTMLAttributes<HTMLDivElement>;

export type CardProps = DivProps & {
  /** Lift the card with a shadow. */
  raised?: boolean;
  /** Style the card as something to click: hover and focus states. */
  interactive?: boolean;
};

export function Card(props: CardProps): JSX.Element {
  const rest = omit(props, 'raised', 'interactive', 'class');
  return (
    <div
      class={['ds-card', { 'ds-card--raised': props.raised, 'ds-card--interactive': props.interactive }, props.class]}
      {...rest}
    />
  );
}

export function CardHeader(props: DivProps): JSX.Element {
  return <div {...omit(props, 'class')} class={['ds-card__header', props.class]} />;
}

export function CardTitle(props: JSX.HTMLAttributes<HTMLHeadingElement>): JSX.Element {
  return <h3 {...omit(props, 'class')} class={['ds-card__title', props.class]} />;
}

export function CardSubtitle(props: JSX.HTMLAttributes<HTMLParagraphElement>): JSX.Element {
  return <p {...omit(props, 'class')} class={['ds-card__subtitle', props.class]} />;
}

export function CardBody(props: DivProps): JSX.Element {
  return <div {...omit(props, 'class')} class={['ds-card__body', props.class]} />;
}

export function CardFooter(props: DivProps): JSX.Element {
  return <div {...omit(props, 'class')} class={['ds-card__footer', props.class]} />;
}
