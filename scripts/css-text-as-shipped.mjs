// For the tests: a stylesheet a self-adopting entry takes as text (`?raw`),
// as the package ships it. The token stylesheet leaves with its `:host`
// selectors. (vitest.config.ts keeps Vitest from emptying them.)
import { readFileSync } from 'node:fs';
import { hostTokens } from './host-tokens.mjs';

export const cssTextAsShipped = {
  name: 'css-text-as-shipped',
  enforce: 'pre',
  load(id) {
    if (!/\/src\/ui\/\w+\.css\?raw$/.test(id)) return;
    const css = readFileSync(id.replace('?raw', ''), 'utf8');
    return `export default ${JSON.stringify(id.endsWith('/tokens.css?raw') ? hostTokens(css) : css)};`;
  },
};
