import { children, onSettled } from 'solid-js';
import type { JSX } from '@solidjs/web';

/*
 * A stylesheet that goes wherever its component is drawn. A stylesheet in
 * the document does not reach inside a shadow root, which is where a Seismic
 * component draws, so the styled entries (`/ui`), whose stylesheets a bundler
 * puts in the document, arrive there unstyled. These carry theirs as text and
 * add it to the root they find themselves in: the document, or a shadow root.
 */

/** A stylesheet's text, and the one sheet made from it for every root. */
export type Sheet = { readonly name: string; readonly css: string; built?: CSSStyleSheet | null };

export const sheet = (name: string, css: string): Sheet => ({ name, css });

type Root = Document | ShadowRoot;

const adoptedBy = new WeakMap<Root, Set<Sheet>>();

/** One `CSSStyleSheet` per stylesheet, shared by every root; `null` where they cannot be constructed. */
function build(from: Sheet): CSSStyleSheet | null {
  if (from.built !== undefined) return from.built;
  try {
    const made = new CSSStyleSheet();
    made.replaceSync(from.css);
    from.built = made;
  } catch {
    from.built = null;
  }
  return from.built;
}

/**
 * Adds stylesheets to a document or a shadow root, each once however often
 * it is asked. Where a stylesheet cannot be constructed, a `<style>` element
 * is added instead.
 */
export function adoptSheets(root: Root, sheets: readonly Sheet[]): void {
  let have = adoptedBy.get(root);
  if (!have) adoptedBy.set(root, (have = new Set()));
  for (const each of sheets) {
    if (have.has(each)) continue;
    have.add(each);
    const built = 'adoptedStyleSheets' in root ? build(each) : null;
    if (built) {
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, built];
      continue;
    }
    const style = (root.ownerDocument ?? (root as Document)).createElement('style');
    style.setAttribute('data-ds-sheet', each.name);
    style.textContent = each.css;
    ('head' in root ? root.head : root).append(style);
  }
}

const isRoot = (node: Node): node is Root => node.nodeType === 9 || node.nodeType === 11;

/**
 * The component, adding `sheets` to the root it is drawn in once it is there.
 * A part that draws nothing where it stands (a dialog's content, which goes to
 * the portal mount) adds nothing: the parts around it have the same sheets.
 */
// `any`: a component's own props type, whatever it is, is what comes back.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function adopting<C extends (props: any) => JSX.Element>(component: C, sheets: readonly Sheet[]): C {
  return ((props: Parameters<C>[0]): JSX.Element => {
    const drawn = children(() => component(props));
    onSettled(() => {
      const node = drawn.toArray().find((each): each is Node => each instanceof Node);
      const root = node?.getRootNode();
      // Not in a page yet (its parent is still being put together): nothing to add to
      if (root && isRoot(root)) adoptSheets(root, sheets);
    });
    return drawn as unknown as JSX.Element;
  }) as C;
}
