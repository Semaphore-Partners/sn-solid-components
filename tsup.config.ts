import { defineConfig } from 'tsup';
import { transformAsync } from '@babel/core';
import { readFile } from 'node:fs/promises';
import type { Plugin } from 'esbuild';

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

export default defineConfig([
  // Compiled ESM + bundled .d.ts — the `"import"` condition.
  {
    entry: { index: 'src/index.tsx' },
    format: ['esm'],
    dts: true,
    // no `clean` — the two configs build in parallel into the same dist/,
    // so cleaning happens in the build script instead
    external: ['solid-js', '@solidjs/web'],
    esbuildPlugins: [solidBabel],
  },
  // Preserved-JSX bundle — the `"solid"` condition, for Solid-aware bundlers
  // that compile JSX themselves.
  {
    entry: { index: 'src/index.tsx' },
    format: ['esm'],
    external: ['solid-js', '@solidjs/web'],
    outExtension: () => ({ js: '.jsx' }),
    esbuildOptions(options) {
      options.jsx = 'preserve';
    },
  },
]);
