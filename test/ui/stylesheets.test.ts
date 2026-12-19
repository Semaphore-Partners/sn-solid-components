import { describe, it, expect } from 'vitest';
// The repo has no Node types, and this is the one test that reads files.
// (Vitest hands a test an empty string for a stylesheet, `?raw` or not.)
// @ts-expect-error no Node types
import { readdirSync, readFileSync } from 'node:fs';

// The stylesheets are ServiceNow's, copied and not edited. This fails when a
// copy and the installed @servicenow/ui-react part ways: after a bump of the
// pinned version, or an edit made here. `pnpm css:check` says which, and
// `pnpm css:sync` copies them across.
const OURS = 'src/ui';
const THEIRS = 'node_modules/@servicenow/ui-react/dist';
const read = (path: string): string => readFileSync(path, 'utf8');
const stylesheets: string[] = readdirSync(OURS).filter((file: string) => file.endsWith('.css'));
const upstream = new Set<string>(readdirSync(THEIRS));

describe('the /ui stylesheets', () => {
  it('are there to compare', () => {
    expect(stylesheets.length).toBeGreaterThan(20);
    expect(read(`${OURS}/tokens.css`).length).toBeGreaterThan(1000);
  });

  it.each(stylesheets)('%s matches ui-react', (file) => {
    expect(upstream.has(file), `${file} is not in @servicenow/ui-react`).toBe(true);
    expect(read(`${OURS}/${file}`) === read(`${THEIRS}/${file}`), `${file} differs from @servicenow/ui-react's`).toBe(true);
  });
});
