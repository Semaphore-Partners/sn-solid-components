import { defineConfig, type Plugin } from 'vite';
import solid from '@solidjs/vite-plugin';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seismic, snSassImporter, SASS_SILENCED } from './seismic-plugin.ts';

const docsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(docsDir, '..');

/**
 * Split the installed @servicenow packages by what they actually ship.
 *
 * Component packages publish raw seismic source (their package `module` points
 * into src/), so they must be EXCLUDED from dep optimization — esbuild's
 * prebundler does not run vite plugins, and the JSX would never be compiled.
 * Everything else ships a compiled lib/, most of it CJS, so it must be
 * INCLUDED to get esbuild's default-export interop.
 */
function splitSeismicPackages() {
  const scope = path.join(repoRoot, 'node_modules', '@servicenow');
  const src: string[] = [];
  const compiled: string[] = [];
  for (const name of fs.readdirSync(scope)) {
    const manifest = path.join(scope, name, 'package.json');
    if (!fs.existsSync(manifest)) continue;
    const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    const entry: string = pkg.module || pkg.main || '';
    (entry.includes('src/') ? src : compiled).push(`@servicenow/${name}`);
  }
  return { src, compiled };
}

const { src: SEISMIC_SRC_PACKAGES, compiled: SEISMIC_COMPILED_PACKAGES } =
  splitSeismicPackages();

/**
 * Bare-specifier CJS deps the seismic packages import, which need esbuild's
 * default-export interop. lodash is imported one submodule at a time and each
 * subpath must be listed individually, so they are scanned rather than
 * hand-listed — the set differs between src/ and compiled lib/ files.
 */
function scanCjsDeps() {
  const found = new Set(['ajv', 'string-template', 'lodash']);
  const pattern = /from\s*['"](lodash\/[\w.-]+)['"]/g;

  const walk = (dir: string, depth = 0) => {
    if (depth > 6) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === 'node_modules' || e.name.startsWith('test')) continue;
        walk(p, depth + 1);
      } else if (e.name.endsWith('.js')) {
        let code: string;
        try {
          code = fs.readFileSync(p, 'utf8');
        } catch {
          continue;
        }
        for (const m of code.matchAll(pattern)) found.add(m[1]);
      }
    }
  };

  // Walk the pnpm store, not just node_modules/@servicenow: packages that are
  // only ever transitive (now-popover, now-pill, now-message) have no root
  // symlink but are still served to the browser, and they import lodash too.
  const store = path.join(repoRoot, 'node_modules', '.pnpm');
  for (const dir of fs.existsSync(store) ? fs.readdirSync(store) : []) {
    if (!dir.startsWith('@servicenow+')) continue;
    const scope = path.join(store, dir, 'node_modules', '@servicenow');
    if (!fs.existsSync(scope)) continue;
    for (const name of fs.readdirSync(scope)) walk(path.join(scope, name));
  }

  const rootScope = path.join(repoRoot, 'node_modules', '@servicenow');
  for (const name of fs.readdirSync(rootScope)) walk(path.join(rootScope, name));

  return [...found].sort();
}

const SEISMIC_CJS_DEPS = scanCjsDeps();

/**
 * now-illustration fetches its artwork at runtime from
 * `images/@servicenow/now-illustration/<name>.svg`, relative to the page,
 * where an instance serves it. Serve the package's own files at that path in
 * dev and copy them into the build.
 */
const ILLUSTRATION_ROUTE = 'images/@servicenow/now-illustration/';
const ILLUSTRATION_DIR = path.join(repoRoot, 'node_modules', '@servicenow', 'now-illustration', 'src', 'assets');

function illustrationAssets(): Plugin {
  return {
    name: 'docs-illustration-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const at = req.url?.indexOf(ILLUSTRATION_ROUTE) ?? -1;
        if (at === -1) return next();
        const name = path.basename(req.url!.slice(at + ILLUSTRATION_ROUTE.length).split('?')[0]);
        const file = path.join(ILLUSTRATION_DIR, name);
        if (!name.endsWith('.svg') || !fs.existsSync(file)) return next();
        res.setHeader('Content-Type', 'image/svg+xml');
        res.end(fs.readFileSync(file));
      });
    },
    generateBundle() {
      for (const name of fs.readdirSync(ILLUSTRATION_DIR)) {
        if (!name.endsWith('.svg')) continue;
        this.emitFile({
          type: 'asset',
          fileName: ILLUSTRATION_ROUTE + name,
          source: fs.readFileSync(path.join(ILLUSTRATION_DIR, name)),
        });
      }
    },
  };
}

/**
 * Each page's script holds the browser from drawing until the page has built
 * itself (`blocking="render"` in the HTML), so that the fade from the other
 * page ends on a built page. The build writes the script tag afresh without
 * the attribute, so it is put back.
 */
function blockingEntry(): Plugin {
  return {
    name: 'docs-blocking-entry',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => html.replace(/<script type="module"(?! blocking)/g, '<script type="module" blocking="render"'),
    },
  };
}

export default defineConfig(({ command }) => ({
  root: docsDir,
  // GitHub Pages serves the site under /<repo>/; the workflow sets DOCS_BASE.
  base: process.env.DOCS_BASE ?? '/',
  cacheDir: path.join(repoRoot, 'node_modules', '.vite-docs'),
  build: {
    // Two pages: the Solid components of /ui, and the Seismic wrappers.
    // ui.html is where the first was, and sends its visitors on.
    rollupOptions: {
      input: {
        index: path.join(docsDir, 'index.html'),
        seismic: path.join(docsDir, 'seismic.html'),
        ui: path.join(docsDir, 'ui.html'),
      },
    },
  },
  // Solid compiles the docs app, the library source it dogfoods, and the
  // Solid packages /ui is built on (Kobalte and its primitives ship JSX under
  // the `solid` condition). The seismic packages' snabbdom JSX belongs to
  // seismic().
  plugins: [seismic(), solid({ exclude: /@servicenow[+/]/ }), illustrationAssets(), blockingEntry()],
  define: {
    /*
     * The seismic packages assume a bundler that shims node globals. They read
     * process.env.NODE_ENV, other process.env.* keys, and guard on bare
     * `process` (library-translate does `process && process.env && …`), so all
     * three forms need a value or the page dies with "process is not defined".
     *
     * Dev keeps NODE_ENV=development, which turns on the elements' JSON-schema
     * validation — that is what surfaces prop mistakes as console errors. The
     * built page uses production so a shared build has a clean console.
     */
    'process.env.NODE_ENV': JSON.stringify(
      command === 'build' ? 'production' : 'development'
    ),
    'process.env': '{}',
    process: '{"env":{}}',
  },
  resolve: {
    alias: {
      '@lib': path.join(repoRoot, 'src', 'index.tsx'),
    },
    // pnpm keeps these CJS deps only inside each seismic package's own store
    // directory, where optimizeDeps.include can't reach them. Pin every import
    // onto the root copy so it matches the prebundled (interop-wrapped) one.
    dedupe: [
      'solid-js',
      '@solidjs/web',
      'lodash',
      'string-template',
      ...SEISMIC_COMPILED_PACKAGES,
    ],
  },
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler',
        importers: [snSassImporter],
        quietDeps: true,
        silenceDeprecations: [...SASS_SILENCED],
      },
    },
  },
  optimizeDeps: {
    exclude: SEISMIC_SRC_PACKAGES,
    // Everything to prebundle is listed, so skip the scan: vite 8's scanner
    // reads the demos' JSX as React's and gives up on a missing react runtime.
    noDiscovery: true,
    include: [
      'solid-js',
      '@solidjs/web',
      ...SEISMIC_COMPILED_PACKAGES,
      ...SEISMIC_CJS_DEPS,
    ],
  },
}));
