import type { Plugin } from 'vite';
import { transformAsync } from '@babel/core';
import { compileString } from 'sass';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

/**
 * Resolves bare `@scope/pkg/...` @import specifiers using Node resolution from
 * the file doing the importing.
 *
 * pnpm gives every package its own nested node_modules, so a flat `loadPaths`
 * list can't work: now-alert's copy of sass-kit resolves @servicenow/sass-global
 * out of sass-kit's own store directory, not out of now-alert's.
 */
export const snSassImporter = {
  findFileUrl(url: string, context: { containingUrl?: URL | null }) {
    if (!url.startsWith('@') && !/^[a-z]/i.test(url)) return null;
    if (url.startsWith('.') || path.isAbsolute(url)) return null;

    const parts = url.split('/');
    const pkg = url.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
    const rest = parts.slice(url.startsWith('@') ? 2 : 1).join('/');

    const from = context.containingUrl
      ? fileURLToPath(context.containingUrl)
      : path.join(process.cwd(), 'index.scss');

    try {
      const req = createRequire(from);
      const pkgJson = req.resolve(`${pkg}/package.json`);
      return pathToFileURL(path.join(path.dirname(pkgJson), rest));
    } catch {
      return null;
    }
  },
};

/** Deprecations these vintage stylesheets trip on every compile. */
export const SASS_SILENCED = [
  'import',
  'global-builtin',
  'color-functions',
  'slash-div',
  'legacy-js-api',
] as const;

/**
 * Builds ServiceNow's published seismic component sources in Vite.
 *
 * The @servicenow/now-* packages on public npm ship raw source (their `main`
 * points at a dist/ that is not published): seismic JSX that compiles to
 * snabbdom createElement calls, .scss imports that their internal toolchain
 * turned into CSS-string modules, and a stray CJS require() in each package's
 * src/index.js. This plugin replicates just enough of that toolchain:
 *
 * - JSX → @babel/plugin-transform-react-jsx (classic runtime) with an injected
 *   createElement/Fragment pragma from @servicenow/ui-renderer-snabbdom
 * - .scss imported from a seismic module → compiled with dart-sass and served
 *   as a virtual module whose default export is the CSS string
 * - require('../package.json') → inlined literal
 * - driver re-exports (test tooling) → stripped
 */

const SEISMIC_SRC = /node_modules\/@servicenow\/[^/]+\/src\/.*\.js$/;
const CSS_PREFIX = '\0sn-css:';
// swap the extension so vite's own CSS pipeline never claims the virtual id
const CSS_EXT = '.sn-css';

/**
 * Test-only driver modules. Each package re-exports them from its src/index.js,
 * but they import karma/testing tooling that is not published to npm, so they
 * are stubbed out rather than resolved.
 */
const DRIVERS = /(^|\/)(@servicenow\/[^/]+\/)?drivers(\/|$)/;
const DRIVER_STUB = '\0sn-driver-stub';

/** Strip the `?v=…` / `?import` suffix vite appends to module ids. */
const clean = (id: string) => id.split('?')[0];

/**
 * Source-level fixes for stylesheets that predate modern dart-sass.
 *
 * `#{a} * #{b}` was tolerated when both sides interpolated to plain strings;
 * dart-sass now rejects string multiplication. These expressions only ever get
 * re-interpolated into `calc(...)`, so quoting the whole thing preserves the
 * intended output (interpolating a quoted string drops the quotes).
 */
function shimScss(src: string): string {
  return src.replace(
    /^(\s*\$[\w-]+:\s*)(#\{[^}]*\}(?:\s*[*/]\s*#\{[^}]*\})+)(\s*;)/gm,
    (_m, decl, expr, end) => `${decl}"${expr}"${end}`
  );
}

export function seismic(): Plugin {
  return {
    name: 'seismic',
    enforce: 'pre',

    resolveId(source, importer) {
      if (!importer) return null;
      const fromSeismic = importer.includes(
        `node_modules${path.sep}@servicenow${path.sep}`
      );

      if (fromSeismic && DRIVERS.test(source)) return DRIVER_STUB;

      if (source.endsWith('.scss') && fromSeismic) {
        const abs = path.resolve(path.dirname(clean(importer)), source);
        return CSS_PREFIX + abs.replace(/\.scss$/, CSS_EXT);
      }
      return null;
    },

    load(id) {
      if (id === DRIVER_STUB) {
        // named re-exports resolve against a Proxy rather than throwing
        return 'export default undefined;\nexport const __sn_driver_stub = true;\n';
      }
      if (!id.startsWith(CSS_PREFIX)) return null;
      const file = clean(id).slice(CSS_PREFIX.length).replace(new RegExp(`\\${CSS_EXT}$`), '.scss');
      try {
        const result = compileString(shimScss(readFileSync(file, 'utf8')), {
          url: pathToFileURL(file),
          syntax: 'scss',
          importers: [snSassImporter],
          quietDeps: true,
          silenceDeprecations: [...SASS_SILENCED],
        });
        return `export default ${JSON.stringify(result.css)};`;
      } catch (err) {
        // A stylesheet these vintage packages ship may not compile under modern
        // dart-sass. Degrade to unstyled rather than taking down the gallery.
        this.warn(
          `seismic: ${path.basename(file)} failed to compile, serving empty CSS — ` +
            (err as Error).message.split('\n')[0]
        );
        return 'export default "";';
      }
    },

    async transform(code, id) {
      const file = clean(id);
      if (!SEISMIC_SRC.test(file)) return null;

      const pkg = file.match(/node_modules\/(@servicenow\/[^/]+)\//)?.[1] ?? 'unknown';
      const src = code
        // the version-probe require() has no CJS loader in the browser
        .replace(
          /require\(['"]\.\.\/package\.json['"]\)/g,
          JSON.stringify({ name: pkg, version: '0.0.0-docs' })
        )
        // drop test-driver re-exports (relative or scoped) — karma tooling
        .replace(/export\s*\{[^}]*\}\s*from\s*['"][^'"]*\/drivers['"]\s*;?/g, '')
        .replace(/export\s*\{[^}]*\}\s*from\s*['"]\.\.?\/drivers['"]\s*;?/g, '')
        // now-collapse's index imports a default from modules that export
        // nothing (they only register elements as a side effect), and never
        // uses the binding. Strict ESM rejects that; make it side-effect only.
        .replace(
          /import\s*\{\s*default as\s+\w+\s*\}\s*from\s*(['"][^'"]+['"])\s*;?/g,
          'import $1;'
        );

      const result = await transformAsync(src, {
        filename: file,
        babelrc: false,
        configFile: false,
        plugins: [
          [
            '@babel/plugin-transform-react-jsx',
            { runtime: 'classic', pragma: '__snH', pragmaFrag: '__snFragment' },
          ],
        ],
        sourceMaps: true,
      });
      if (result?.code == null) return null;

      const prelude =
        "import { createElement as __snH, Fragment as __snFragment } from '@servicenow/ui-renderer-snabbdom';\n";
      return { code: prelude + result.code, map: result.map };
    },
  };
}
