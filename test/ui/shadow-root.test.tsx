import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/web';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../src/ui/unstyled/Dialog';
import { PortalMountProvider } from '../../src/ui/unstyled/PortalMountProvider';
import { Typeahead } from '../../src/ui/unstyled/Typeahead';

// As a Seismic component has it: the app is rendered inside a shadow root.
let dispose: (() => void) | undefined;
function mountInShadow(view: (overlays: HTMLElement) => unknown): { shadow: ShadowRoot; host: HTMLElement } {
  const outer = document.createElement('div');
  document.body.append(outer);
  const shadow = outer.attachShadow({ mode: 'open' });
  const host = document.createElement('div');
  const overlays = document.createElement('div');
  shadow.append(host, overlays);
  dispose = render((() => view(overlays)) as never, host);
  flush();
  return { shadow, host };
}
const settle = async (ms = 20) => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, ms));
  flush();
};
const warn = vi.spyOn(console, 'warn');
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
  expect(warn).not.toHaveBeenCalled();
});

const users = [
  { value: 'a1', label: 'Abel Tuter' },
  { value: 'b2', label: 'Beth Anglin' },
];

describe('inside a shadow root', () => {
  it('puts a dialog in the body unless a PortalMountProvider says where', async () => {
    const without = mountInShadow(() => (
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Outside</DialogTitle>
        </DialogContent>
      </Dialog>
    ));
    await settle();
    expect(document.querySelector('[role=dialog]')).not.toBeNull();
    expect(without.shadow.querySelector('[role=dialog]')).toBeNull();
    dispose?.();
    document.body.replaceChildren();

    const { shadow, host } = mountInShadow((overlays) => (
      <PortalMountProvider mount={overlays}>
        <Dialog>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent>
            <DialogTitle>Inside</DialogTitle>
          </DialogContent>
        </Dialog>
      </PortalMountProvider>
    ));
    host.querySelector('button')!.click();
    await settle();
    const dialog = shadow.querySelector<HTMLElement>('[role=dialog]')!;
    expect(document.querySelector('[role=dialog]')).toBeNull();
    // Its title is in the same tree, so the reference to it resolves.
    expect(shadow.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent).toBe('Inside');
  });

  it('keeps a typeahead open for a press on its own option, and chooses it', async () => {
    const onSelect = vi.fn();
    const [options, setOptions] = createSignal<typeof users>([]);
    const { shadow, host } = mountInShadow((overlays) => (
      <PortalMountProvider mount={overlays}>
        <Typeahead aria-label="Caller" options={options()} onSearch={(query) => setOptions(query ? users : [])} onSelect={onSelect} />
      </PortalMountProvider>
    ));
    const input = host.querySelector('input')!;
    input.focus();
    input.value = 'b';
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await settle();
    const list = shadow.getElementById(input.getAttribute('aria-controls')!)!;
    const option = [...list.querySelectorAll<HTMLElement>('[role=option]')][1];
    // At the document, where the typeahead listens, the target is the shadow host.
    option.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    await settle();
    expect(input.getAttribute('aria-expanded')).toBe('true');
    option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true }));
    option.click();
    await settle();
    expect(onSelect).toHaveBeenCalledWith(users[1]);
  });
});
