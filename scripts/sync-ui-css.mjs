// Compares the /ui stylesheets (src/ui/*.css) with the ones in the installed
// @servicenow/ui-react, which they are copied from and must match.
//
//   node scripts/sync-ui-css.mjs           report what differs; exit 1 if anything does
//   node scripts/sync-ui-css.mjs --write   copy the changed stylesheets across
//
// To take a ui-react release: bump the pinned devDependency, run this to see
// which stylesheets changed, read each diff against the component it styles,
// then run it with --write. A stylesheet ui-react has and /ui does not is
// reported but never copied: it arrives with the component that needs it.
import { cpSync, existsSync, readdirSync, readFileSync } from 'node:fs';

const upstreamDir = 'node_modules/@servicenow/ui-react/dist';
const oursDir = 'src/ui';
const write = process.argv.includes('--write');

if (!existsSync(upstreamDir)) {
  console.error(`${upstreamDir} is missing. Run pnpm install.`);
  process.exit(2);
}
const { version } = JSON.parse(readFileSync('node_modules/@servicenow/ui-react/package.json', 'utf8'));
const css = (dir) => readdirSync(dir).filter((file) => file.endsWith('.css')).sort();
const ours = css(oursDir);
const upstream = new Set(css(upstreamDir));

const changed = ours.filter(
  (file) => upstream.has(file) && readFileSync(`${oursDir}/${file}`, 'utf8') !== readFileSync(`${upstreamDir}/${file}`, 'utf8'),
);
const gone = ours.filter((file) => !upstream.has(file));
const notTaken = [...upstream].filter((file) => !ours.includes(file));

console.log(`@servicenow/ui-react ${version}: ${ours.length} stylesheets in ${oursDir}`);
if (notTaken.length) console.log(`  In ui-react only (not copied): ${notTaken.join(', ')}`);
if (gone.length) console.log(`  No longer in ui-react: ${gone.join(', ')}`);
if (!changed.length) {
  console.log('  All match.');
} else if (write) {
  for (const file of changed) cpSync(`${upstreamDir}/${file}`, `${oursDir}/${file}`);
  console.log(`  Copied: ${changed.join(', ')}`);
} else {
  console.log(`  Differ: ${changed.join(', ')}`);
  console.log(`  See one with: diff ${oursDir}/<name>.css ${upstreamDir}/<name>.css`);
}
process.exit(gone.length || (changed.length && !write) ? 1 : 0);
