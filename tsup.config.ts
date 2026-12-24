import { defineConfig } from 'tsup';
import { transformAsync } from '@babel/core';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { transform } from 'esbuild';
import type { Plugin } from 'esbuild';
import { hostTokens } from './scripts/host-tokens.mjs';

/**
 * Compiles Solid JSX with @solidjs/babel-plugin (Solid 2 emits against
 * @solidjs/web). tsup-preset-solid is pinned to the 1.x compiler line, so the
 * build drives babel directly.
 */
const solidBabel: Plugin = {
  name: 'solid-babel',
  setup(build) {
    build.onLoad({ filter: /\.tsx$/ }, async (args) => {
      const code = await readFile(args.path, 'utf8');
      const result = await transformAsync(code, {
        filename: args.path,
        babelrc: false,
        configFile: false,
        plugins: [['@solidjs/babel-plugin', {}]],
        presets: [['@babel/preset-typescript', {}]],
      });
      return { contents: result?.code ?? '', loader: 'js' };
    });
  },
};

// The root is the Horizon wrappers, also reachable as `/seismic`. `/ui` is the
// Solid-native components that mirror @servicenow/ui-react: a styled entry and
// an unstyled one for each, plus the data primitives.
const UI_COMPONENTS = [
  'Accordion',
  'AlertDialog',
  'Avatar',
  'Badge',
  'Button',
  'Card',
  'Checkbox',
  'ContextMenu',
  'Dialog',
  'DropdownMenu',
  'FieldWrapper',
  'Heading',
  'HoverCard',
  'Input',
  'NavigationMenu',
  'NotificationMessage',
  'NowField',
  'NowForm',
  'NowList',
  'Popover',
  'Progress',
  'RadioGroup',
  'ReadOnlyValue',
  'ScrollArea',
  'Select',
  'Separator',
  'Slider',
  'Switch',
  'Tabs',
  'Textarea',
  'Toggle',
  'Tooltip',
  'Typeahead',
];
// Reactive primitives over @servicenow/ui-sdk, where ui-react has hooks.
const UI_PRIMITIVES = ['createGlideForm', 'createGlideList', 'createGlideSubmit', 'createGlideDelete', 'createGlideActions'];

const entry = {
  index: 'src/index.tsx',
  'seismic/index': 'src/seismic/index.ts',
  'ui/index': 'src/ui/index.ts',
  'ui/unstyled/index': 'src/ui/unstyled/index.ts',
  ...Object.fromEntries(UI_COMPONENTS.map((name) => [`ui/${name}`, `src/ui/${name}.tsx`])),
  ...Object.fromEntries(UI_COMPONENTS.map((name) => [`ui/unstyled/${name}`, `src/ui/unstyled/${name}.tsx`])),
  ...Object.fromEntries(UI_PRIMITIVES.map((name) => [`ui/${name}`, `src/ui/${name}.ts`])),
  'ui/adopted/index': 'src/ui/adopted/index.ts',
  // The stylesheets by name, to add to a root by hand (`adoptSheets`)
  'ui/adopted/sheets': 'src/ui/adopted/sheets.ts',
  ...Object.fromEntries(UI_COMPONENTS.map((name) => [`ui/adopted/${name}`, `src/ui/adopted/${name}.tsx`])),
};

// A styled entry imports its stylesheets, and they are left for the consumer's
// bundler, as @servicenow/ui-react leaves them. The import is rewritten to the
// package's own `/ui/<name>.css` export, because splitting can move it into a
// shared chunk that is not beside the stylesheet. The build script copies the
// stylesheets into dist/ui.
const PACKAGE = '@semaphore-partners/sn-solid-components';
const keepCssImports: Plugin = {
  name: 'keep-css-imports',
  setup(build) {
    build.onResolve({ filter: /\.css$/ }, (args) => ({
      path: `${PACKAGE}/ui/${args.path.split('/').pop()}`,
      external: true,
    }));
  },
};

// A self-adopting entry (`/ui/adopted`) carries its stylesheets as text, to add
// to whichever root it is drawn in. The token stylesheet goes with its `:host`
// selectors, as the copy in dist/ui does.
const cssAsText: Plugin = {
  name: 'css-as-text',
  setup(build) {
    // The path keeps its `?raw`, so tsup's own handling of `.css` passes it by
    build.onResolve({ filter: /\.css\?raw$/ }, (args) => ({ path: resolve(args.resolveDir, args.path), namespace: 'css-text' }));
    build.onLoad({ filter: /.*/, namespace: 'css-text' }, async (args) => {
      const file = args.path.replace(/\?raw$/, '');
      const css = await readFile(file, 'utf8');
      // Minified, comments and all: it is read by a browser, never by a person
      const { code } = await transform(file.endsWith('tokens.css') ? hostTokens(css) : css, { loader: 'css', minify: true });
      return { contents: code, loader: 'text' };
    });
  },
};

// The styled barrel re-exports the styled entries as they are built, rather
// than taking their modules in. Bundled in, a styled entry's stylesheet
// imports would move to a shared chunk with no exports, and a consumer's
// bundler drops such a chunk from a package that declares `sideEffects`.
// Kept in `dist/ui/<Component>.js`, they are in a file `sideEffects` names.
const styledBarrelReexports = (extension: string): Plugin => ({
  name: 'styled-barrel-reexports',
  setup(build) {
    build.onResolve({ filter: /^\.\/[A-Za-z]+$/ }, (args) =>
      /[\\/]src[\\/]ui[\\/]index\.ts$/.test(args.importer)
        ? { path: `${args.path}${extension}`, external: true }
        : undefined,
    );
  },
});

export default defineConfig([
  // Compiled ESM + .d.ts: the `"import"` condition. Entries share chunks, so
  // a context reaches a consumer whichever entry each side came from.
  {
    entry,
    format: ['esm'],
    dts: true,
    splitting: true,
    // no `clean`: the two configs build in parallel into the same dist/,
    // so cleaning happens in the build script instead
    external: ['solid-js', '@solidjs/web'],
    esbuildPlugins: [styledBarrelReexports('.js'), cssAsText, keepCssImports, solidBabel],
  },
  // Preserved JSX: the `"solid"` condition, for Solid-aware bundlers that
  // compile JSX themselves.
  {
    entry,
    format: ['esm'],
    splitting: true,
    external: ['solid-js', '@solidjs/web'],
    outExtension: () => ({ js: '.jsx' }),
    esbuildPlugins: [styledBarrelReexports('.jsx'), cssAsText, keepCssImports],
    esbuildOptions(options) {
      options.jsx = 'preserve';
    },
  },
]);
