import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import { Button } from '../../src/ui/unstyled/Button';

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

describe('ui Button', () => {
  it('is a native button with the ds-button classes and safe defaults', () => {
    const button = mount(() => <Button>Save</Button>).querySelector('button')!;
    expect(button.type).toBe('button');
    expect(button.className.split(' ').sort()).toEqual(['ds-button', 'ds-button--md', 'ds-button--primary']);
    expect(button.textContent).toBe('Save');
  });

  it('adds the variant, size and icon-only classes, and keeps the caller\'s class', () => {
    const button = mount(() => (
      <Button variant="negative" size="sm" iconOnly aria-label="Delete" class={['mine', { on: true }]}>
        x
      </Button>
    )).querySelector('button')!;
    expect([...button.classList].sort()).toEqual(
      ['ds-button', 'ds-button--icon', 'ds-button--negative', 'ds-button--sm', 'mine', 'on'].sort(),
    );
    expect(button.getAttribute('aria-label')).toBe('Delete');
  });

  it('wraps each icon once, in order around the label', () => {
    const made = vi.fn();
    const button = mount(() => (
      <Button startIcon={(made(), (<i>s</i>))} endIcon={<i>e</i>}>
        Go
      </Button>
    )).querySelector('button')!;
    expect([...button.children].map((el) => el.outerHTML)).toEqual([
      '<span class="ds-button__icon"><i>s</i></span>',
      '<span class="ds-button__icon"><i>e</i></span>',
    ]);
    expect(button.textContent).toBe('sGoe');
    expect(made).toHaveBeenCalledTimes(1);
  });

  it('follows props that change and passes the rest to the element', () => {
    const [variant, setVariant] = createSignal<'primary' | 'secondary'>('primary');
    const [disabled, setDisabled] = createSignal(false);
    const onClick = vi.fn();
    const button = mount(() => (
      <Button variant={variant()} disabled={disabled()} onClick={onClick} type="submit" data-test="x" />
    )).querySelector('button')!;
    expect(button.type).toBe('submit');
    expect(button.dataset.test).toBe('x');
    button.click();
    expect(onClick).toHaveBeenCalledTimes(1);

    setVariant('secondary');
    setDisabled(true);
    flush();
    expect(button.classList.contains('ds-button--secondary')).toBe(true);
    expect(button.classList.contains('ds-button--primary')).toBe(false);
    expect(button.disabled).toBe(true);
  });

  it('prints no Solid development warnings', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const [label, setLabel] = createSignal('a');
    mount(() => <Button startIcon={<i />}>{label()}</Button>);
    setLabel('b');
    flush();
    const reported = [...warn.mock.calls, ...error.mock.calls].map((c) => String(c[0]));
    warn.mockRestore();
    error.mockRestore();
    expect(reported).toEqual([]);
  });
});
