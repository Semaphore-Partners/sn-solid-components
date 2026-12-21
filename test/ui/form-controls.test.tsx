import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import { Checkbox } from '../../src/ui/unstyled/Checkbox';
import { Field, Input } from '../../src/ui/unstyled/Input';
import { RadioGroup, RadioGroupItem } from '../../src/ui/unstyled/RadioGroup';
import { Switch } from '../../src/ui/unstyled/Switch';
import { Textarea } from '../../src/ui/unstyled/Textarea';
import { Toggle, ToggleGroup, ToggleGroupItem } from '../../src/ui/unstyled/Toggle';
import { FieldA11yContext } from '../../src/ui/unstyled/fieldA11y';
import { ColumnFilter } from '../../src/ui/unstyled/list/filters';
import type { ChoiceDataOption, ListFilter } from '@servicenow/ui-sdk';

let dispose: (() => void) | undefined;
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
  flush();
  return host;
}
const settle = async () => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
};
const warn = vi.spyOn(console, 'warn');
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
  // No Solid development warnings from any of these.
  expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
  warn.mockClear();
});

describe('Input', () => {
  it('is a bare input with ServiceNow\'s classes', () => {
    const host = mount(() => <Input size="sm" class="mine" placeholder="Search" />);
    const input = host.firstElementChild as HTMLInputElement;
    expect(input.tagName).toBe('INPUT');
    expect(input.className).toBe('ds-input ds-input--sm mine');
    expect(input.placeholder).toBe('Search');
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('wraps itself when it has an icon, and builds the icon once', () => {
    let built = 0;
    const host = mount(() => (
      <Input
        startIcon={(() => {
          built++;
          return <i data-icon />;
        })()}
      />
    ));
    const wrap = host.firstElementChild!;
    expect(wrap.className).toBe('ds-input-wrap ds-input-wrap--leading');
    expect(wrap.querySelector('.ds-input-wrap__affix--leading [data-icon]')).not.toBeNull();
    expect(wrap.querySelector('.ds-input-wrap__affix--trailing')).toBeNull();
    expect(wrap.querySelector('input.ds-input.ds-input--md')).not.toBeNull();
    expect(built).toBe(1);
  });

  it('takes its id, description and invalid state from the field around it', () => {
    const [invalid, setInvalid] = createSignal(false);
    const host = mount(() => (
      <FieldA11yContext value={() => ({ id: 'f1', describedBy: 'f1-hint', invalid: invalid() })}>
        <Input />
        <Textarea />
        <Input id="own" invalid={false} aria-describedby="mine" />
      </FieldA11yContext>
    ));
    const [input, textarea, own] = host.children;
    expect(input.id).toBe('f1');
    expect(input.getAttribute('aria-describedby')).toBe('f1-hint');
    expect(textarea.className).toBe('ds-textarea');
    expect(textarea.id).toBe('f1');
    setInvalid(true);
    flush();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(textarea.getAttribute('aria-invalid')).toBe('true');
    expect(own.id).toBe('own');
    expect(own.getAttribute('aria-describedby')).toBe('mine');
    expect(own.hasAttribute('aria-invalid')).toBe(false);
  });
});

describe('Field', () => {
  it('shows the hint, and the error in its place', () => {
    const [error, setError] = createSignal<string>();
    const host = mount(() => (
      <Field label="Name" hint="As on your badge" error={error()} for="n">
        <Input id="n" />
      </Field>
    ));
    const field = host.firstElementChild!;
    expect(field.className).toBe('ds-field');
    expect(field.querySelector('label.ds-field__label')!.getAttribute('for')).toBe('n');
    expect(field.querySelector('.ds-field__hint')!.textContent).toBe('As on your badge');
    setError('Required');
    flush();
    expect(field.querySelector('.ds-field__hint')).toBeNull();
    expect(field.querySelector('.ds-field__error')!.textContent).toBe('Required');
    expect(field.querySelector('.ds-field__error svg')).not.toBeNull();
  });
});

describe('Checkbox', () => {
  it('toggles on a click and reports it', () => {
    const onChange = vi.fn();
    const host = mount(() => <Checkbox onChange={onChange} class="mine" />);
    const box = host.querySelector('button')!;
    expect(box.getAttribute('role')).toBe('checkbox');
    expect(box.className).toBe('ds-checkbox mine');
    expect(box.getAttribute('aria-checked')).toBe('false');
    expect(box.getAttribute('data-state')).toBe('unchecked');
    expect(box.querySelector('.ds-checkbox__indicator')).toBeNull();
    box.click();
    flush();
    expect(onChange).toHaveBeenCalledWith(true);
    expect(box.getAttribute('aria-checked')).toBe('true');
    expect(box.getAttribute('data-state')).toBe('checked');
    expect(box.querySelector('.ds-checkbox__indicator svg')).not.toBeNull();
  });

  it('follows its owner when controlled', () => {
    const [checked, setChecked] = createSignal<boolean | 'indeterminate'>('indeterminate');
    const host = mount(() => <Checkbox checked={checked()} />);
    const box = host.querySelector('button')!;
    expect(box.getAttribute('aria-checked')).toBe('mixed');
    expect(box.getAttribute('data-state')).toBe('indeterminate');
    box.click();
    flush();
    // The owner didn't change it, so nor does the box.
    expect(box.getAttribute('data-state')).toBe('indeterminate');
    setChecked(true);
    flush();
    expect(box.getAttribute('data-state')).toBe('checked');
  });

  it('with a label, is a row whose text toggles the box', () => {
    const host = mount(() => <Checkbox label="Notify me" disabled={false} />);
    const row = host.querySelector('label.ds-checkbox-row')!;
    const box = row.querySelector('button')!;
    expect(row.getAttribute('for')).toBe(box.id);
    expect(box.id).not.toBe('');
    expect(row.querySelector('span:last-child')!.textContent).toBe('Notify me');
    (row.querySelector('span:last-child') as HTMLElement).click();
    flush();
    expect(box.getAttribute('data-state')).toBe('checked');
  });

  it('does not change when read-only or disabled, and submits with a form when named', () => {
    const host = mount(() => (
      <form>
        <Checkbox data-readonly label="Locked" />
        <Checkbox disabled />
        <Checkbox name="agree" value="yes" defaultChecked />
      </form>
    ));
    const [locked, disabled, named] = host.querySelectorAll('button');
    locked.click();
    disabled.click();
    flush();
    expect(locked.getAttribute('data-state')).toBe('unchecked');
    expect(locked.closest('label')!.hasAttribute('data-readonly')).toBe(true);
    expect(disabled.getAttribute('data-state')).toBe('unchecked');
    expect(disabled.hasAttribute('data-disabled')).toBe(true);
    expect(new FormData(host.querySelector('form')!).get('agree')).toBe('yes');
    named.click();
    flush();
    expect(new FormData(host.querySelector('form')!).get('agree')).toBeNull();
  });
});

describe('Switch', () => {
  it('flips, and marks the thumb the way the styles expect', () => {
    const onChange = vi.fn();
    const host = mount(() => <Switch label="Dark" onChange={onChange} />);
    const control = host.querySelector('button')!;
    expect(control.getAttribute('role')).toBe('switch');
    expect(control.className).toBe('ds-switch');
    expect(host.querySelector('label.ds-switch-row')).not.toBeNull();
    control.click();
    flush();
    expect(onChange).toHaveBeenCalledWith(true);
    expect(control.getAttribute('aria-checked')).toBe('true');
    expect(control.getAttribute('data-state')).toBe('checked');
    expect(control.querySelector('.ds-switch__thumb')!.getAttribute('data-state')).toBe('checked');
  });
});

describe('RadioGroup', () => {
  const view = (onChange?: (value: string) => void) => () => (
    <form>
      <RadioGroup defaultValue="b" onChange={onChange} name="size" orientation="horizontal">
        <RadioGroupItem value="a" label="Small" />
        <RadioGroupItem value="b" label="Medium" />
        <RadioGroupItem value="c" label="Large" disabled />
        <RadioGroupItem value="d" label="Huge" />
      </RadioGroup>
    </form>
  );

  it('marks the chosen option and keeps one tab stop', async () => {
    const host = mount(view());
    await settle();
    const group = host.querySelector('[role=radiogroup]')!;
    expect(group.className).toBe('ds-radio-group ds-radio-group--horizontal');
    const radios = [...host.querySelectorAll<HTMLButtonElement>('[role=radio]')];
    expect(radios.map((radio) => radio.getAttribute('data-state'))).toEqual([
      'unchecked', 'checked', 'unchecked', 'unchecked',
    ]);
    expect(radios.map((radio) => radio.tabIndex)).toEqual([-1, 0, -1, -1]);
    expect(radios[1].querySelector('.ds-radio__indicator')).not.toBeNull();
    expect(radios[0].querySelector('.ds-radio__indicator')).toBeNull();
    expect(radios[2].closest('label')!.hasAttribute('data-disabled')).toBe(true);
    expect(new FormData(host.querySelector('form')!).get('size')).toBe('b');
  });

  it('chooses on a click, and with the arrow keys, skipping a disabled option', async () => {
    const onChange = vi.fn();
    const host = mount(view(onChange));
    await settle();
    const radios = [...host.querySelectorAll<HTMLButtonElement>('[role=radio]')];
    radios[0].click();
    await settle();
    expect(onChange).toHaveBeenLastCalledWith('a');
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    expect(radios.map((radio) => radio.tabIndex)).toEqual([0, -1, -1, -1]);

    radios[1].focus();
    radios[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    await settle();
    expect(onChange).toHaveBeenLastCalledWith('d');
    expect(document.activeElement).toBe(radios[3]);
    radios[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await settle();
    expect(onChange).toHaveBeenLastCalledWith('a');
    expect(new FormData(host.querySelector('form')!).get('size')).toBe('a');
  });

  it('makes the first option the tab stop when none is chosen', async () => {
    const host = mount(() => (
      <RadioGroup>
        <RadioGroupItem value="a" disabled />
        <RadioGroupItem value="b" />
        <RadioGroupItem value="c" />
      </RadioGroup>
    ));
    await settle();
    expect([...host.querySelectorAll<HTMLButtonElement>('[role=radio]')].map((radio) => radio.tabIndex)).toEqual([
      -1, 0, -1,
    ]);
  });
});

describe('Toggle', () => {
  it('stays pressed', () => {
    const onChange = vi.fn();
    const host = mount(() => <Toggle onChange={onChange}>Bold</Toggle>);
    const toggle = host.querySelector('button')!;
    expect(toggle.className).toBe('ds-toggle');
    expect(toggle.getAttribute('data-state')).toBe('off');
    toggle.click();
    flush();
    expect(onChange).toHaveBeenCalledWith(true);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.getAttribute('data-state')).toBe('on');
  });

  it('in a group, one is pressed at a time', async () => {
    const onChange = vi.fn();
    const host = mount(() => (
      <ToggleGroup defaultValue="left" onChange={onChange}>
        <ToggleGroupItem value="left">Left</ToggleGroupItem>
        <ToggleGroupItem value="right">Right</ToggleGroupItem>
      </ToggleGroup>
    ));
    await settle();
    expect(host.querySelector('.ds-toggle-group')).not.toBeNull();
    const [left, right] = host.querySelectorAll<HTMLElement>('.ds-toggle');
    expect(left.getAttribute('data-state')).toBe('on');
    right.click();
    await settle();
    expect(onChange).toHaveBeenCalledWith('right');
    expect(right.getAttribute('data-state')).toBe('on');
    expect(left.getAttribute('data-state')).toBe('off');
  });
});

describe('form controls, found in review', () => {
  it('gives a radio group its tab stop back when it is enabled again', async () => {
    const [off, setOff] = createSignal(true);
    const host = mount(() => (
      <RadioGroup defaultValue="a" disabled={off()}>
        <RadioGroupItem value="a" label="Small" />
        <RadioGroupItem value="b" label="Medium" />
      </RadioGroup>
    ));
    await settle();
    setOff(false);
    await settle();
    const stops = [...host.querySelectorAll<HTMLButtonElement>('[role=radio]')].map((radio) => radio.tabIndex);
    expect(stops).toEqual([0, -1]);
  });

  it('moves the tab stop off the chosen radio when that one is disabled', async () => {
    const [off, setOff] = createSignal(false);
    const host = mount(() => (
      <RadioGroup defaultValue="a">
        <RadioGroupItem value="a" label="Small" disabled={off()} />
        <RadioGroupItem value="b" label="Medium" />
      </RadioGroup>
    ));
    await settle();
    setOff(true);
    await settle();
    const stops = [...host.querySelectorAll<HTMLButtonElement>('[role=radio]')].map((radio) => radio.tabIndex);
    expect(stops).toEqual([-1, 0]);
  });

  it('goes back to how it started when its form is reset', async () => {
    const onChange = vi.fn();
    const host = mount(() => (
      <form>
        <Checkbox name="agree" />
        <Checkbox name="news" defaultChecked />
        <Switch name="dark" onChange={onChange} />
      </form>
    ));
    await settle();
    const form = host.querySelector('form')!;
    const [agree, news] = [...host.querySelectorAll<HTMLElement>('[role=checkbox]')];
    const dark = host.querySelector<HTMLElement>('[role=switch]')!;
    agree.click();
    news.click();
    dark.click();
    await settle();
    expect([...new FormData(form).keys()]).toEqual(['agree', 'dark']);
    form.reset();
    await settle();
    expect(agree.getAttribute('aria-checked')).toBe('false');
    expect(news.getAttribute('aria-checked')).toBe('true');
    expect(dark.getAttribute('aria-checked')).toBe('false');
    expect([...new FormData(form).keys()]).toEqual(['news']);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it('holds its form while required and unanswered, where the browser can say so', async () => {
    const host = mount(() => (
      <form>
        <Checkbox name="agree" required />
        <RadioGroup name="size" required>
          <RadioGroupItem value="a" label="Small" />
        </RadioGroup>
      </form>
    ));
    await settle();
    const form = host.querySelector('form')!;
    const inputs = [...form.querySelectorAll<HTMLInputElement>('input')];
    expect(inputs.map((input) => input.hidden)).toEqual([false, false]);
    expect(inputs.map((input) => input.validity.valid)).toEqual([false, false]);
    host.querySelector<HTMLElement>('[role=checkbox]')!.click();
    host.querySelector<HTMLElement>('[role=radio]')!.click();
    await settle();
    expect(form.checkValidity()).toBe(true);
    expect([...new FormData(form).entries()]).toEqual([['agree', 'on'], ['size', 'a']]);
  });

  it('leaves a controlled box to its owner when the form is reset', async () => {
    const onChange = vi.fn();
    const host = mount(() => (
      <form>
        <Checkbox name="agree" checked onChange={onChange} />
      </form>
    ));
    await settle();
    host.querySelector('form')!.reset();
    await settle();
    expect(onChange).not.toHaveBeenCalled();
    expect(host.querySelector('[role=checkbox]')!.getAttribute('aria-checked')).toBe('true');
    expect(new FormData(host.querySelector('form')!).get('agree')).toBe('on');
  });

  it('takes a radio group back to how it started when its form is reset', async () => {
    const host = mount(() => (
      <form>
        <RadioGroup name="p" defaultValue="a" required>
          <RadioGroupItem value="a" label="A" />
          <RadioGroupItem value="b" label="B" />
        </RadioGroup>
        <RadioGroup name="e" value="" required>
          <RadioGroupItem value="x" label="X" />
        </RadioGroup>
      </form>
    ));
    await settle();
    const form = host.querySelector('form')!;
    const [a, b] = [...host.querySelectorAll<HTMLElement>('[role=radio]')];
    // An empty value is no choice: the second group holds the form.
    expect(form.checkValidity()).toBe(false);
    expect([...new FormData(form).entries()]).toEqual([['p', 'a']]);
    b.click();
    await settle();
    form.reset();
    await settle();
    expect(a.getAttribute('aria-checked')).toBe('true');
    expect([...new FormData(form).entries()]).toEqual([['p', 'a']]);
  });

  it('moves through a radio group with the arrow keys inside a shadow root', async () => {
    // document.activeElement stops at the shadow host, as in a Seismic component.
    const outer = document.createElement('div');
    document.body.append(outer);
    const host = document.createElement('div');
    outer.attachShadow({ mode: 'open' }).append(host);
    const chosen: string[] = [];
    dispose = render(
      (() => (
        <RadioGroup defaultValue="a" onChange={(value: string) => chosen.push(value)}>
          <RadioGroupItem value="a" label="A" />
          <RadioGroupItem value="b" label="B" />
        </RadioGroup>
      )) as never,
      host,
    );
    await settle();
    const [a, b] = [...host.querySelectorAll<HTMLElement>('[role=radio]')];
    a.focus();
    expect(document.activeElement).toBe(outer);
    a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }));
    await settle();
    expect(chosen).toEqual(['b']);
    expect(b.getAttribute('aria-checked')).toBe('true');
    expect(outer.shadowRoot!.activeElement).toBe(b);
    outer.remove();
    expect(warn).not.toHaveBeenCalled();
  });

  it('leaves its controls alone when the form refuses a reset', async () => {
    const changes: unknown[] = [];
    const host = mount(() => (
      <form onReset={(event) => event.preventDefault()}>
        <Checkbox name="c" onChange={(next) => changes.push(next)} />
        <RadioGroup name="r" defaultValue="a">
          <RadioGroupItem value="a" label="A" />
          <RadioGroupItem value="b" label="B" />
        </RadioGroup>
      </form>
    ));
    await settle();
    const form = host.querySelector('form')!;
    host.querySelector<HTMLElement>('[role=checkbox]')!.click();
    host.querySelectorAll<HTMLElement>('[role=radio]')[1].click();
    await settle();
    form.reset();
    await settle();
    expect(changes).toEqual([true]);
    expect(host.querySelector('[role=checkbox]')!.getAttribute('aria-checked')).toBe('true');
    expect([...new FormData(form).entries()]).toEqual([['c', 'on'], ['r', 'b']]);
  });

  it('holds a choice column as a text box only once its filter has shown as one', async () => {
    const choices: ChoiceDataOption[] = [{ value: '1', label: 'High' } as ChoiceDataOption];
    const [options, setOptions] = createSignal<ChoiceDataOption[] | null>(null);
    const [filter, setFilter] = createSignal<ListFilter | undefined>({ operator: 'isnot', value: '' });
    const host = mount(() => (
      <ColumnFilter label="Priority" filter={filter()} onChange={() => {}} choiceOptions={options()} resetKey={0} />
    ));
    await settle();
    const textBox = () => host.querySelector('input[type=text], input:not([type])');
    expect(textBox()).not.toBeNull();
    // Set with no value before the choices came: the checklist takes over.
    setOptions(choices);
    await settle();
    expect(textBox()).toBeNull();
    // Applied with a value, then emptied to type another: the box stays.
    setFilter({ operator: 'isnot', value: '1' });
    await settle();
    expect(textBox()).not.toBeNull();
    setFilter({ operator: 'isnot', value: '' });
    await settle();
    expect(textBox()).not.toBeNull();
    setFilter(undefined);
    await settle();
    expect(textBox()).toBeNull();
  });
});
