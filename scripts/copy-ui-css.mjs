// Copies the /ui stylesheets beside the compiled entries that import them,
// and checks that the imports are still in those entries.
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

mkdirSync('dist/ui', { recursive: true });
for (const file of readdirSync('src/ui')) {
  if (file.endsWith('.css')) cpSync(`src/ui/${file}`, `dist/ui/${file}`);
}

// ui-react declares its tokens on `:root`, which matches nothing in a shadow
// root, so a Seismic component would get none. The shipped token stylesheet
// declares them on `:host` as well, and reads the theme and density
// attributes from the host element too. src/ui/tokens.css stays ui-react's.
const HOST_SELECTORS = [
  [':root {', ':root, :host {', 2],
  ['[data-theme="dark"] {', '[data-theme="dark"], :host([data-theme="dark"]) {', 1],
  ['[data-density="comfy"] {', '[data-density="comfy"], :host([data-density="comfy"]) {', 1],
  ['[data-density="cozy"] {', '[data-density="cozy"], :host([data-density="cozy"]) {', 1],
];
let tokens = readFileSync('src/ui/tokens.css', 'utf8');
for (const [from, to, times] of HOST_SELECTORS) {
  const found = tokens.split(from).length - 1;
  if (found !== times) {
    console.error(`tokens.css: expected "${from}" ${times} time(s), found ${found}. Update HOST_SELECTORS in scripts/copy-ui-css.mjs.`);
    process.exit(1);
  }
  tokens = tokens.replaceAll(from, to);
}
writeFileSync('dist/ui/tokens.css', tokens);

// A stylesheet import must stay in its styled entry (dist/ui/<Component>.js),
// which package.json's `sideEffects` names. In a shared chunk it would be
// dropped by a consumer's bundler, and the component would arrive unstyled.
const importsCss = (file) => /import\s*"[^"]+\.css"/.test(readFileSync(file, 'utf8'));
const strayed = readdirSync('dist').filter((file) => /^chunk-.*\.jsx?$/.test(file) && importsCss(`dist/${file}`));
const missing = readdirSync('src/ui')
  .filter((file) => file.endsWith('.tsx') && /import\s*'[^']+\.css'/.test(readFileSync(`src/ui/${file}`, 'utf8')))
  .flatMap((file) => ['.js', '.jsx'].map((extension) => `dist/ui/${file.replace('.tsx', extension)}`))
  .filter((file) => !importsCss(file));
if (strayed.length || missing.length) {
  console.error(
    `Stylesheet imports are not where package.json's sideEffects expects them.\n` +
      (strayed.length ? `  In shared chunks: ${strayed.join(', ')}\n` : '') +
      (missing.length ? `  Missing from: ${missing.join(', ')}\n` : ''),
  );
  process.exit(1);
}
