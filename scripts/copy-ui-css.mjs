// Copies the /ui stylesheets beside the compiled entries that import them.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';

mkdirSync('dist/ui', { recursive: true });
for (const file of readdirSync('src/ui')) {
  if (file.endsWith('.css')) cpSync(`src/ui/${file}`, `dist/ui/${file}`);
}
