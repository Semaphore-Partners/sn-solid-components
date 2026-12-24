// Copies the /ui stylesheets beside the compiled entries that import them,
// and checks that the imports are still in those entries.
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hostTokens } from './host-tokens.mjs';

mkdirSync('dist/ui', { recursive: true });
for (const file of readdirSync('src/ui')) {
  if (file.endsWith('.css')) cpSync(`src/ui/${file}`, `dist/ui/${file}`);
}

// The token stylesheet leaves with its `:host` selectors (scripts/host-tokens.mjs).
let tokens;
try {
  tokens = hostTokens(readFileSync('src/ui/tokens.css', 'utf8'));
} catch (error) {
  console.error(error.message);
  process.exit(1);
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
