import { describe, it, expect, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import { Badge } from '../../src/ui/unstyled/Badge';
import { Card, CardBody, CardFooter, CardHeader, CardSubtitle, CardTitle } from '../../src/ui/unstyled/Card';
import { Heading } from '../../src/ui/unstyled/Heading';
import { Progress } from '../../src/ui/unstyled/Progress';
import { Separator } from '../../src/ui/unstyled/Separator';

let dispose: (() => void) | undefined;
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
  return host;
}
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});

describe('Badge', () => {
  it('defaults to neutral and small, and keeps the caller\'s class', () => {
    const badge = mount(() => <Badge class="mine">New</Badge>).querySelector('span')!;
    expect(badge.className).toBe('ds-badge ds-badge--neutral ds-badge--sm mine');
    expect(badge.textContent).toBe('New');
    expect(badge.querySelector('.ds-badge__dot')).toBeNull();
  });

  it('follows a changing tone', () => {
    const [tone, setTone] = createSignal<'positive' | 'negative'>('positive');
    const badge = mount(() => <Badge tone={tone()} dot>Up</Badge>).querySelector('span')!;
    expect(badge.classList.contains('ds-badge--positive')).toBe(true);
    expect(badge.querySelector('.ds-badge__dot')!.getAttribute('aria-hidden')).toBe('true');
    setTone('negative');
    flush();
    expect(badge.classList.contains('ds-badge--negative')).toBe(true);
    expect(badge.classList.contains('ds-badge--positive')).toBe(false);
  });

  it('turns an aria-label on a roleless badge into hidden text a screen reader will read', () => {
    const badge = mount(() => <Badge aria-label="3 unread">3</Badge>).querySelector('span')!;
    expect(badge.hasAttribute('aria-label')).toBe(false);
    expect(badge.querySelector('[aria-hidden=true]')!.textContent).toBe('3');
    expect(badge.querySelector('.ds-badge__sr-label')!.textContent).toBe('3 unread');
  });

  it('keeps aria-label as an attribute when the badge has a role', () => {
    const badge = mount(() => <Badge role="status" aria-label="3 unread">3</Badge>).querySelector('span')!;
    expect(badge.getAttribute('aria-label')).toBe('3 unread');
    expect(badge.querySelector('.ds-badge__sr-label')).toBeNull();
  });
});

describe('Card', () => {
  it('renders its parts with ServiceNow\'s classes', () => {
    const host = mount(() => (
      <Card raised class="mine" data-id="c">
        <CardHeader>
          <CardTitle>Title</CardTitle>
          <CardSubtitle>Sub</CardSubtitle>
        </CardHeader>
        <CardBody>Body</CardBody>
        <CardFooter>Foot</CardFooter>
      </Card>
    ));
    const card = host.querySelector('[data-id=c]')!;
    expect(card.className).toBe('ds-card ds-card--raised mine');
    expect(card.querySelector('h3.ds-card__title')!.textContent).toBe('Title');
    expect(card.querySelector('p.ds-card__subtitle')!.textContent).toBe('Sub');
    expect(card.querySelector('.ds-card__header')).not.toBeNull();
    expect(card.querySelector('.ds-card__body')!.textContent).toBe('Body');
    expect(card.querySelector('.ds-card__footer')!.textContent).toBe('Foot');
  });
});

describe('Heading', () => {
  it('renders the element for its level', () => {
    const host = mount(() => (
      <>
        <Heading>One</Heading>
        <Heading level={3} class="mine">Three</Heading>
      </>
    ));
    expect(host.querySelector('h1')!.className).toBe('ds-heading ds-heading--h1');
    expect(host.querySelector('h3')!.className).toBe('ds-heading ds-heading--h3 mine');
    expect(host.querySelector('h3')!.textContent).toBe('Three');
  });
});

describe('Separator', () => {
  it('is a horizontal separator by default', () => {
    const rule = mount(() => <Separator />).firstElementChild!;
    expect(rule.getAttribute('role')).toBe('separator');
    expect(rule.getAttribute('data-orientation')).toBe('horizontal');
    expect(rule.hasAttribute('aria-orientation')).toBe(false);
    expect(rule.className).toBe('ds-separator');
  });

  it('announces vertical, and nothing when decorative', () => {
    const host = mount(() => (
      <>
        <Separator orientation="vertical" />
        <Separator orientation="vertical" decorative />
      </>
    ));
    const [announced, decorative] = host.children;
    expect(announced.getAttribute('aria-orientation')).toBe('vertical');
    expect(decorative.getAttribute('role')).toBe('none');
    expect(decorative.hasAttribute('aria-orientation')).toBe(false);
    expect(decorative.getAttribute('data-orientation')).toBe('vertical');
  });
});

describe('Progress', () => {
  it('reports its value and moves the indicator', () => {
    const [value, setValue] = createSignal(25);
    const bar = mount(() => <Progress value={value()} aria-label="Upload" />).firstElementChild as HTMLElement;
    const indicator = bar.querySelector<HTMLElement>('.ds-progress__indicator')!;
    expect(bar.getAttribute('role')).toBe('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('25');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(bar.className).toBe('ds-progress');
    expect(indicator.style.transform).toBe('translateX(-75%)');
    setValue(100);
    flush();
    expect(bar.getAttribute('aria-valuenow')).toBe('100');
    expect(bar.getAttribute('data-state')).toBe('complete');
    // jsdom normalises -0% to 0%.
    expect(indicator.style.transform).toMatch(/^translateX\(-?0%\)$/);
  });

  it('clamps to its range, and takes a tone', () => {
    const bar = mount(() => <Progress value={12} max={10} tone="caution" />).firstElementChild!;
    expect(bar.getAttribute('aria-valuenow')).toBe('10');
    expect(bar.classList.contains('ds-progress--caution')).toBe(true);
  });

  it('has no value when it can\'t be measured', () => {
    const bar = mount(() => <Progress value={null} />).firstElementChild!;
    expect(bar.hasAttribute('aria-valuenow')).toBe(false);
    expect(bar.getAttribute('data-state')).toBe('indeterminate');
  });
});
