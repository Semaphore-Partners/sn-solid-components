import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuViewport,
} from '../../src/ui/unstyled/NavigationMenu';
import { NotificationMessage, NotificationStack } from '../../src/ui/unstyled/NotificationMessage';
import { ReadOnlyValue } from '../../src/ui/unstyled/ReadOnlyValue';
import { Typeahead } from '../../src/ui/unstyled/Typeahead';

let dispose: (() => void) | undefined;
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
  flush();
  return host;
}
const settle = async (ms = 20) => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, ms));
  flush();
};
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('NotificationMessage', () => {
  it('is a status with its level, heading, detail and a dismiss button', () => {
    const onDismiss = vi.fn();
    const host = mount(() => (
      <NotificationMessage level="caution" heading="Heads up" detail="INC0000002" onDismiss={onDismiss} class="mine">
        Saved with warnings
      </NotificationMessage>
    ));
    const message = host.firstElementChild as HTMLElement;
    expect(message.className).toBe('ds-notification ds-notification--caution mine');
    expect(message.getAttribute('role')).toBe('status');
    expect(message.querySelector('svg.ds-notification__icon')).not.toBeNull();
    expect(message.querySelector('.ds-notification__heading')!.textContent).toBe('Heads up');
    expect(message.querySelector('.ds-notification__detail')!.textContent).toBe('INC0000002');
    expect(message.querySelector('.ds-notification__text')!.textContent).toContain('Saved with warnings');
    expect(message.querySelector('.ds-notification__timer')).toBeNull();
    const dismiss = message.querySelector<HTMLButtonElement>('.ds-notification__dismiss')!;
    expect(dismiss.getAttribute('aria-label')).toBe('Dismiss message');
    dismiss.click();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('is an alert when negative, with no button unless it can be dismissed', () => {
    const host = mount(() => <NotificationMessage level="negative">Failed</NotificationMessage>);
    expect(host.firstElementChild!.getAttribute('role')).toBe('alert');
    expect(host.querySelector('.ds-notification__dismiss')).toBeNull();
  });

  it('dismisses itself, and stops the clock while hovered', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const host = mount(() => (
      <NotificationMessage autoDismiss={1000} onDismiss={onDismiss}>
        Saved
      </NotificationMessage>
    ));
    const message = host.firstElementChild as HTMLElement;
    expect(message.querySelector<HTMLElement>('.ds-notification__timer')!.style.getPropertyValue('--_duration')).toBe(
      '1000ms',
    );
    vi.advanceTimersByTime(600);
    message.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    message.dispatchEvent(new MouseEvent('mouseenter'));
    flush();
    expect(message.hasAttribute('data-paused')).toBe(true);
    vi.advanceTimersByTime(5000);
    expect(onDismiss).not.toHaveBeenCalled();
    message.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    message.dispatchEvent(new MouseEvent('mouseleave'));
    flush();
    expect(message.hasAttribute('data-paused')).toBe(false);
    vi.advanceTimersByTime(300);
    expect(onDismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('stacks inline in place, and as a toast on the body', () => {
    const host = mount(() => (
      <>
        <NotificationStack class="a">
          <NotificationMessage>One</NotificationMessage>
        </NotificationStack>
        <NotificationStack placement="toast">
          <NotificationMessage>Two</NotificationMessage>
        </NotificationStack>
      </>
    ));
    expect(host.querySelector('.ds-notification-stack--inline.a')!.textContent).toBe('One');
    expect(host.querySelector('.ds-notification-stack--toast')).toBeNull();
    expect(document.body.querySelector('.ds-notification-stack--toast')!.textContent).toBe('Two');
  });
});

describe('ReadOnlyValue', () => {
  it('shows the value in a read-only input, and a dash when empty', () => {
    const host = mount(() => (
      <>
        <ReadOnlyValue name="number" value="INC0000002" />
        <ReadOnlyValue name="parent" value="  " />
      </>
    ));
    const [number, parent] = host.querySelectorAll('input');
    expect(number.className).toContain('ds-input');
    expect(number.className).toContain('ds-form__readonly-value');
    expect(number.readOnly).toBe(true);
    expect(number.value).toBe('INC0000002');
    expect(number.getAttribute('data-field-value')).toBe('number');
    expect(parent.value).toBe('\u2014');
  });
});

describe('NavigationMenu', () => {
  const view = (onChange?: (value: string | null) => void) => () => (
    <NavigationMenu aria-label="Main" onChange={onChange}>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuLink href="#home" active>
            Home
          </NavigationMenuLink>
        </NavigationMenuItem>
        <NavigationMenuItem value="work">
          <NavigationMenuTrigger>Work</NavigationMenuTrigger>
          <NavigationMenuContent>
            <NavigationMenuLink href="#incidents">Incidents</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );

  it('draws each panel in a shared viewport when there is one', async () => {
    const host = mount(() => (
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem value="work">
            <NavigationMenuTrigger>Work</NavigationMenuTrigger>
            <NavigationMenuContent>
              <NavigationMenuLink href="#incidents">Incidents</NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem value="admin">
            <NavigationMenuTrigger>Admin</NavigationMenuTrigger>
            <NavigationMenuContent>
              <NavigationMenuLink href="#properties">Properties</NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
        <NavigationMenuViewport class="mine" />
      </NavigationMenu>
    ));
    flush();
    const nav = host.querySelector('nav')!;
    const viewport = nav.querySelector<HTMLElement>('.ds-nav-viewport')!;
    expect(viewport.className).toBe('ds-nav-viewport mine');
    expect(viewport.hidden).toBe(true);
    expect(viewport.getAttribute('data-state')).toBe('closed');
    const [work, admin] = nav.querySelectorAll<HTMLButtonElement>('button.ds-nav-trigger');

    work.click();
    flush();
    expect(viewport.hidden).toBe(false);
    expect(viewport.getAttribute('data-state')).toBe('open');
    expect(viewport.querySelector('.ds-nav-content')!.textContent).toBe('Incidents');
    // Not under its item as well.
    expect(nav.querySelectorAll('.ds-nav-content')).toHaveLength(1);
    expect(work.getAttribute('aria-controls')).toBe(viewport.querySelector('.ds-nav-content')!.id);

    admin.click();
    flush();
    expect(viewport.querySelector('.ds-nav-content')!.textContent).toBe('Properties');
    expect(nav.querySelectorAll('.ds-nav-content')).toHaveLength(1);

    // Escape from inside the viewport closes, and focus returns to the trigger.
    const link = viewport.querySelector('a')!;
    link.focus();
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    flush();
    expect(viewport.hidden).toBe(true);
    expect(viewport.querySelector('.ds-nav-content')).toBeNull();
    expect(document.activeElement).toBe(admin);
  });

  it('opens a panel on click and closes it on Escape, returning focus', () => {
    const onChange = vi.fn();
    const host = mount(view(onChange));
    const nav = host.querySelector('nav')!;
    expect(nav.className).toBe('ds-nav-root');
    expect(nav.querySelector('ul')!.className).toBe('ds-nav-list');
    const home = nav.querySelector<HTMLAnchorElement>('a.ds-nav-link')!;
    expect(home.hasAttribute('data-active')).toBe(true);
    expect(home.getAttribute('aria-current')).toBe('page');
    const trigger = nav.querySelector<HTMLButtonElement>('button.ds-nav-trigger')!;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.querySelector('svg.ds-nav-trigger__caret')).not.toBeNull();
    expect(nav.querySelector('.ds-nav-content')).toBeNull();

    trigger.click();
    flush();
    expect(onChange).toHaveBeenLastCalledWith('work');
    expect(trigger.getAttribute('data-state')).toBe('open');
    const content = nav.querySelector<HTMLElement>('.ds-nav-content')!;
    expect(content.id).toBe(trigger.getAttribute('aria-controls'));
    expect(content.getAttribute('aria-labelledby')).toBe(trigger.id);

    content.querySelector('a')!.focus();
    content.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    flush();
    expect(nav.querySelector('.ds-nav-content')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('opens after the pointer rests, and closes on a press outside or a followed link', () => {
    vi.useFakeTimers();
    const host = mount(view());
    const trigger = host.querySelector<HTMLButtonElement>('button.ds-nav-trigger')!;
    trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    vi.advanceTimersByTime(150);
    flush();
    expect(host.querySelector('.ds-nav-content')).toBeNull();
    vi.advanceTimersByTime(60);
    flush();
    expect(host.querySelector('.ds-nav-content')).not.toBeNull();

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    flush();
    expect(host.querySelector('.ds-nav-content')).toBeNull();

    trigger.click();
    flush();
    host.querySelector<HTMLAnchorElement>('.ds-nav-content a')!.click();
    flush();
    expect(host.querySelector('.ds-nav-content')).toBeNull();
  });
});

describe('Typeahead', () => {
  const users = [
    { value: 'a1', label: 'Abel Tuter' },
    { value: 'b2', label: 'Beth Anglin' },
  ];

  it('prompts on focus, lists matches, and chooses by keyboard', async () => {
    const onSelect = vi.fn();
    const onSearch = vi.fn();
    const [options, setOptions] = createSignal<typeof users>([]);
    const host = mount(() => (
      <Typeahead
        aria-label="Caller"
        valueLabel="Abel Tuter"
        selectedValue="a1"
        options={options()}
        onSearch={(query) => {
          onSearch(query);
          setOptions(query ? users : []);
        }}
        onSelect={onSelect}
        onClear={() => {}}
        class="mine"
      />
    ));
    expect((host.firstElementChild as HTMLElement).className).toBe('ds-typeahead mine');
    const input = host.querySelector('input')!;
    expect(input.className).toContain('ds-input ds-input--md ds-typeahead__input ds-typeahead__input--clearable');
    expect(input.value).toBe('Abel Tuter');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector('.ds-typeahead__clear')).not.toBeNull();

    input.focus();
    await settle();
    expect(input.getAttribute('aria-expanded')).toBe('true');
    const panel = document.querySelector<HTMLElement>('.ds-select-content.ds-typeahead__panel')!;
    expect(panel.querySelector('.ds-typeahead__status')!.textContent).toBe('Type to search…');
    expect(panel.querySelector('[role=listbox]')!.id).toBe(input.getAttribute('aria-controls'));

    input.value = 'b';
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await settle();
    expect(onSearch).toHaveBeenLastCalledWith('b');
    const rows = [...panel.querySelectorAll<HTMLElement>('.ds-select-item.ds-typeahead__option')];
    expect(rows.map((row) => row.textContent)).toEqual(['Abel Tuter', 'Beth Anglin']);
    expect(rows[0].querySelector('.ds-select-item__indicator svg')).not.toBeNull();
    expect(rows[1].querySelector('.ds-select-item__indicator svg')).toBeNull();

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    flush(); // as between two real key presses
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    flush();
    expect(rows[1].hasAttribute('data-highlighted')).toBe(true);
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[1].id);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();
    expect(onSelect).toHaveBeenCalledWith(users[1]);
    expect(document.querySelector('.ds-typeahead__panel')).toBeNull();
    expect(input.value).toBe('Abel Tuter');
  });

  it('shows loading, an error, and no matches', async () => {
    const [state, setState] = createSignal<{ loading?: boolean; error?: string }>({ loading: true });
    const host = mount(() => (
      <Typeahead
        aria-label="Caller"
        options={[]}
        loading={state().loading}
        error={state().error}
        onSearch={() => {}}
        onSelect={() => {}}
      />
    ));
    const input = host.querySelector('input')!;
    input.focus();
    input.value = 'zz';
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await settle();
    const status = () => document.querySelector('.ds-typeahead__status')!;
    expect(status().textContent).toBe('Searching…');
    setState({ error: 'No access' });
    flush();
    expect(status().className).toContain('ds-typeahead__status--error');
    expect(status().textContent).toBe('No access');
    setState({});
    flush();
    expect(status().textContent).toBe('No matches');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    flush();
    expect(document.querySelector('.ds-typeahead__panel')).toBeNull();
  });
});

describe('NavigationMenu and Typeahead, found in review', () => {
  const menu = (onChange: (value: string | null) => void) => () => (
    <NavigationMenu aria-label="Main" onChange={onChange}>
      <NavigationMenuList>
        <NavigationMenuItem value="work">
          <NavigationMenuTrigger>Work</NavigationMenuTrigger>
          <NavigationMenuContent>
            <NavigationMenuLink href="#incidents">Incidents</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );

  it('stays open when focus goes nowhere, as on a press in its own panel', async () => {
    const onChange = vi.fn();
    const host = mount(menu(onChange));
    const trigger = host.querySelector<HTMLElement>('button')!;
    trigger.focus();
    trigger.click();
    await settle();
    expect(onChange).toHaveBeenLastCalledWith('work');
    trigger.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    await settle();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('opens nothing after it has gone', async () => {
    const onChange = vi.fn();
    const host = mount(menu(onChange));
    host.querySelector<HTMLElement>('button')!.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }));
    dispose?.();
    dispose = undefined;
    await settle(300);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('marks its panel a top layer, for use inside a modal dialog', async () => {
    const host = mount(() => (
      <Typeahead aria-label="Caller" valueLabel="" selectedValue="" options={[]} onSearch={() => {}} onSelect={() => {}} onClear={() => {}} />
    ));
    host.querySelector('input')!.focus();
    await settle();
    const panel = document.querySelector<HTMLElement>('.ds-typeahead__panel')!;
    expect(panel.hasAttribute('data-kb-top-layer')).toBe(true);
    expect(panel.style.pointerEvents).toBe('auto');
  });
});
