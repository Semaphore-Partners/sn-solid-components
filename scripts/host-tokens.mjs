// ui-react declares its tokens on `:root`, which matches nothing in a shadow
// root, so a Seismic component would get none. The token stylesheet this
// package ships declares them on `:host` as well, and reads the theme and
// density attributes from the host element too. src/ui/tokens.css stays
// ui-react's; this is applied wherever it leaves the package.
const HOST_SELECTORS = [
  [':root {', ':root, :host {', 2],
  ['[data-theme="dark"] {', '[data-theme="dark"], :host([data-theme="dark"]) {', 1],
  ['[data-density="comfy"] {', '[data-density="comfy"], :host([data-density="comfy"]) {', 1],
  ['[data-density="cozy"] {', '[data-density="cozy"], :host([data-density="cozy"]) {', 1],
];

/** @param {string} tokens the text of src/ui/tokens.css */
export function hostTokens(tokens) {
  for (const [from, to, times] of HOST_SELECTORS) {
    const found = tokens.split(from).length - 1;
    if (found !== times) {
      throw new Error(`tokens.css: expected "${from}" ${times} time(s), found ${found}. Update HOST_SELECTORS in scripts/host-tokens.mjs.`);
    }
    tokens = tokens.replaceAll(from, to);
  }
  return tokens;
}
