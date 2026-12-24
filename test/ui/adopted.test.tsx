import { afterEach, describe, expect, it } from 'vitest';
import { createSignal, Show } from 'solid-js';
import { render } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { Button } from '../../src/ui/adopted/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../src/ui/adopted/Tabs';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../src/ui/adopted/Dialog';
import { adoptSheets } from '../../src/ui/adopted';
import * as sheets from '../../src/ui/adopted/sheets';
import { PortalMountProvider } from '../../src/ui/unstyled/PortalMountProvider';

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const disposers: Array<() => void> = [];
afterEach(() => {
  disposers.splice(0).forEach((dispose) => dispose());
  document.body.replaceChildren();
  document.adoptedStyleSheets = [];
  document.head.querySelectorAll('style[data-ds-sheet]').forEach((style) => style.remove());
});

/** A shadow root on a new element in the page, and what is drawn in it. */
function inShadow(view: () => JSX.Element) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  const mount = document.createElement('div');
  root.append(mount);
  disposers.push(render(view, mount));
  return root;
}
/** The names of the stylesheets a root has adopted, in order. */
const names = (root: Document | ShadowRoot) =>
  root.adoptedStyleSheets.map((adopted) => Object.values(sheets).find((each) => each.built === adopted)?.name ?? '?');

describe('a self-adopting component', () => {
  it('puts its stylesheets in the shadow root it is drawn in, and none in the document', async () => {
    const root = inShadow(() => <Button>Save</Button>);
    await settle();
    expect(names(root)).toEqual(['tokens', 'Button']);
    expect(names(document)).toEqual([]);
    expect(sheets.Button.css).toContain('.ds-button');
    // The tokens are declared on the host, where a shadow root can read them
    expect(sheets.tokens.css).toContain(':root, :host {');
    expect(root.querySelector('button')!.className).toContain('ds-button');
  });

  it('puts them in the document when that is where it is drawn', async () => {
    const mount = document.createElement('div');
    document.body.append(mount);
    disposers.push(render(() => <Button>Save</Button>, mount));
    await settle();
    expect(names(document)).toEqual(['tokens', 'Button']);
  });

  it('adds each stylesheet once to a root, however many components and parts ask', async () => {
    const root = inShadow(() => (
      <>
        <Button>One</Button>
        <Button>Two</Button>
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">A</TabsTrigger>
            <TabsTrigger value="b">B</TabsTrigger>
          </TabsList>
          <TabsContent value="a">First</TabsContent>
        </Tabs>
      </>
    ));
    await settle();
    expect(names(root)).toEqual(['tokens', 'Button', 'Tabs']);
  });

  it('gives each root its own', async () => {
    const first = inShadow(() => <Button>One</Button>);
    const second = inShadow(() => (
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">A</TabsTrigger>
        </TabsList>
      </Tabs>
    ));
    await settle();
    expect(names(first)).toEqual(['tokens', 'Button']);
    expect(names(second)).toEqual(['tokens', 'Tabs']);
  });

  it('adds them when the component is drawn later', async () => {
    const [shown, setShown] = createSignal(false);
    const root = inShadow(() => (
      <Show when={shown()}>
        <Button>Late</Button>
      </Show>
    ));
    await settle();
    expect(names(root)).toEqual([]);
    setShown(true);
    await settle();
    expect(names(root)).toEqual(['tokens', 'Button']);
  });

  it('still works as the component it wraps', async () => {
    let changed: string | undefined;
    const root = inShadow(() => (
      <Tabs defaultValue="a" onChange={(value: string) => (changed = value)}>
        <TabsList>
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b">B</TabsTrigger>
        </TabsList>
        <TabsContent value="a">First</TabsContent>
        <TabsContent value="b">Second</TabsContent>
      </Tabs>
    ));
    await settle();
    root.querySelectorAll<HTMLElement>('.ds-tabs-trigger')[1].click();
    await settle();
    expect(changed).toBe('b');
    expect(root.querySelector('.ds-tabs-content[data-state="active"]')!.textContent).toBe('Second');
  });

  it('styles a dialog whose content goes to a portal mount in the same root', async () => {
    let mountPoint!: HTMLDivElement;
    const root = inShadow(() => (
      <>
        <div ref={mountPoint} />
        <PortalMountProvider mount={mountPoint}>
          <Dialog>
            <DialogTrigger>Open</DialogTrigger>
            <DialogContent>
              <DialogTitle>Title</DialogTitle>
            </DialogContent>
          </Dialog>
        </PortalMountProvider>
      </>
    ));
    await settle();
    // The trigger is drawn in the root, so the dialog's sheets are there before it opens
    expect(names(root)).toEqual(['tokens', 'Dialog', 'Overlay']);
    root.querySelector<HTMLElement>('button')!.click();
    await settle();
    expect(root.querySelector('.ds-dialog-content, [role="dialog"]')).not.toBeNull();
  });
});

describe('adoptSheets', () => {
  it('adds named stylesheets to a root by hand, once', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    adoptSheets(root, [sheets.tokens, sheets.Badge]);
    adoptSheets(root, [sheets.Badge]);
    expect(names(root)).toEqual(['tokens', 'Badge']);
  });

  it('shares one constructed stylesheet between roots', () => {
    const roots = [0, 1].map(() => {
      const host = document.createElement('div');
      document.body.append(host);
      return host.attachShadow({ mode: 'open' });
    });
    for (const root of roots) adoptSheets(root, [sheets.Separator]);
    expect(roots[0].adoptedStyleSheets).toHaveLength(1);
    expect(roots[0].adoptedStyleSheets[0]).toBe(roots[1].adoptedStyleSheets[0]);
  });

  it('adds a <style> element where a stylesheet cannot be constructed', () => {
    const real = globalThis.CSSStyleSheet;
    const built = sheets.Skeleton.built;
    globalThis.CSSStyleSheet = undefined as unknown as typeof CSSStyleSheet;
    sheets.Skeleton.built = undefined;
    try {
      const host = document.createElement('div');
      document.body.append(host);
      const root = host.attachShadow({ mode: 'open' });
      adoptSheets(root, [sheets.Skeleton]);
      adoptSheets(root, [sheets.Skeleton]);
      const styles = root.querySelectorAll('style[data-ds-sheet="Skeleton"]');
      expect(styles).toHaveLength(1);
      expect(styles[0].textContent).toBe(sheets.Skeleton.css);
      expect(root.adoptedStyleSheets).toHaveLength(0);
    } finally {
      globalThis.CSSStyleSheet = real;
      sheets.Skeleton.built = built;
    }
  });
});

describe('the generated entries', () => {
  const unstyled = import.meta.glob<Record<string, unknown>>('../../src/ui/unstyled/*.tsx', { eager: true });
  const adopted = import.meta.glob<Record<string, unknown>>('../../src/ui/adopted/*.tsx', { eager: true });
  const entries = Object.keys(adopted).filter((path) => !path.endsWith('/adopt.tsx'));

  it('are one for each styled component', () => {
    expect(entries.length).toBeGreaterThan(30);
  });

  it.each(entries)('%s exports what its unstyled module does', (path) => {
    const twin = unstyled[path.replace('/adopted/', '/unstyled/')];
    expect(Object.keys(adopted[path]).sort()).toEqual(Object.keys(twin).sort());
  });
});
