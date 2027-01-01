/*
 * Builds one page per implementation into bench/dist. It starts from the docs
 * site's config, which already knows how to compile the Seismic components'
 * published source, so every page gets the same elements built the same way.
 */
import { defineConfig, type Plugin, type PluginOption, type UserConfig } from 'vite';
import solid from '@solidjs/vite-plugin';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import docs from '../docs-site/vite.config.ts';

const benchDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(benchDir, '..');
export const IMPLEMENTATIONS = ['seismic', 'solid', 'react', 'ui-solid', 'ui-react'];
// bench/probe is built the same way, by bench/probe.mjs; it is not one of the timed pages.
// The sheet pages are the cascade benchmark (harness/sheet.ts): a job of their own, not a sixth and seventh way to do the others'.
const PAGES = [...IMPLEMENTATIONS, 'sheet-solid', 'sheet-react', 'probe'];
const implementation = process.env.BENCH_IMPL ?? 'solid';
if (!PAGES.includes(implementation)) throw new Error(`BENCH_IMPL must be one of ${PAGES.join(', ')}`);
const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));
const reactModules = path.join(benchDir, 'react', 'node_modules');

/**
 * @servicenow/react-components imports each element as
 * `import '@servicenow/now-button' assert { external: 'uxasset' }`, for an
 * instance build that supplies the element itself. Here the element comes from
 * this repo's node_modules, the same one the other pages use, so the clause
 * (which the bundler cannot parse) is dropped.
 */
function reactComponentsElements(): Plugin {
  return {
    name: 'bench-react-components-elements',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('@servicenow/react-components/')) return null;
      return { code: code.replace(/\s+assert\s*\{\s*external:\s*'uxasset'\s*\}/g, ''), map: null };
    },
  };
}

/**
 * @servicenow/ui-react is one of the library's own dev dependencies, with no
 * React beside it. Every page gets the one React in bench/react: the import
 * is resolved as if it were written there.
 */
function oneReact(): Plugin {
  const from = path.join(benchDir, 'react', 'main.ts');
  return {
    name: 'bench-one-react',
    enforce: 'pre',
    resolveId(source, importer, options) {
      if (!/^(react|react-dom|scheduler|@servicenow\/react-components)(\/|$)/.test(source) || importer === from) return null;
      return this.resolve(source, from, { ...options, skipSelf: true });
    },
  };
}

export default defineConfig(async (env) => {
  const base: UserConfig = await (docs as (env: unknown) => UserConfig | Promise<UserConfig>)(env);
  const kept = (base.plugins ?? [])
    .flat(Infinity as 1)
    .filter((plugin: PluginOption) => {
      const name = (plugin as Plugin | null)?.name ?? '';
      return name && !name.includes('solid') && name !== 'docs-illustration-assets' && name !== 'docs-blocking-entry';
    });
  // Resolve every Horizon package from the repo root, whoever imports it.
  const horizon = fs
    .readdirSync(path.join(repoRoot, 'node_modules', '@servicenow'))
    .filter((name) => name !== 'ui-react' && name !== 'ui-sdk')
    .map((name) => `@servicenow/${name}`);

  return {
    ...base,
    base: './',
    cacheDir: path.join(repoRoot, 'node_modules', '.vite-bench'),
    plugins: [oneReact(), reactComponentsElements(), ...kept, solid({ exclude: /@servicenow[+/]/ })],
    define: {
      ...base.define,
      __BENCH_VERSIONS__: JSON.stringify({
        ours: read(path.join(repoRoot, 'package.json')).version,
        solid: read(path.join(repoRoot, 'node_modules', 'solid-js', 'package.json')).version,
        react: read(path.join(reactModules, 'react', 'package.json')).version,
        reactComponents: read(path.join(reactModules, '@servicenow', 'react-components', 'package.json')).version,
        elements: read(path.join(repoRoot, 'node_modules', '@servicenow', 'now-button', 'package.json')).version,
        uiReact: read(path.join(repoRoot, 'node_modules', '@servicenow', 'ui-react', 'package.json')).version,
        kobalte: read(path.join(repoRoot, 'node_modules', '@kobalte', 'core', 'package.json')).version,
      }),
    },
    resolve: {
      ...base.resolve,
      dedupe: [...new Set([...(base.resolve?.dedupe ?? []), ...horizon])],
    },
    // One build per page (bench/build.mjs sets BENCH_IMPL), so no page shares a
    // chunk with another and each one's size is its own.
    root: path.join(benchDir, implementation),
    build: {
      outDir: path.join(benchDir, 'dist', implementation),
      emptyOutDir: true,
      // An instance page is given one script, with the styles inside it.
      cssCodeSplit: false,
      rollupOptions: { input: path.join(benchDir, implementation, 'index.html') },
    },
  };
});
