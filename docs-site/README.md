# Docs site

Two live documentation pages in one shell (`App.tsx`, which is given a `Site`:
a guide and categories of demos).

- `/` (`index.html`, `ui-main.tsx`): the Solid components of `/ui`, with their
  guide in `ui-guide.ts` and demos in `ui-demos.tsx`. They are plain Solid
  components imported from `src/ui`, so this page needs none of the seismic
  machinery below. `NowForm` and `NowList` run from a schema, sample rows, or a
  pretend instance (an `httpClient` passed to `NowInstanceProvider`).
- `/seismic.html` (`main.tsx`): the Seismic wrappers. Every demo drives a
  **real** ServiceNow Seismic web component — no mocks, no instance
  connection. The rest of this file is about this page.
- `/ui.html` only sends old links on to `/`.

Both guides open with the same section, `which.ts`: which set to use.

```bash
pnpm docs          # dev server
pnpm docs:build    # static build → docs-site/dist
```

## Why this works without a ServiceNow instance

ServiceNow publishes the Horizon components to public npm as `@servicenow/now-*`.
They are plain custom elements: importing one registers it, and it renders
standalone. The gallery installs them as devDependencies and imports them in
`seismic-elements.ts`.

The record layer is different. `RecordProvider`, `FormColumnLayout`,
`RecordListConnected` and friends wrap *connected* elements that call instance
REST APIs and ship only on-instance. Those sections are documented with usage
only, and the sidebar greys them out.

## What `seismic-plugin.ts` does

The published packages ship raw source rather than a build (their `main` points
at a `dist/` that is not published), so the gallery reproduces the parts of
ServiceNow's internal toolchain needed to run them:

| Problem | Handling |
| --- | --- |
| Seismic JSX compiles to snabbdom, not Solid | `@babel/plugin-transform-react-jsx` with a `createElement` pragma from `@servicenow/ui-renderer-snabbdom` |
| `.scss` imports expected to resolve to CSS strings | compiled with dart-sass, served as a virtual module exporting the CSS text |
| pnpm nests each package's sass deps separately | a `findFileUrl` importer that resolves `@scope/pkg` via Node resolution from the importing file |
| `require('../package.json')` version probe | replaced with an inline literal |
| `drivers/` re-exports pull in karma test tooling | stripped, and the module id stubbed |
| `now-collapse` imports a default from modules that export nothing | rewritten to a side-effect import |
| Vintage SCSS multiplies interpolated strings | quoted so it stays a `calc()` string; any stylesheet that still fails degrades to empty CSS rather than breaking the page |

`vite.config.ts` splits the packages by what they ship: those whose entry points
into `src/` are **excluded** from dep optimization (esbuild's prebundler does not
run Vite plugins, so their JSX would never be compiled), while the compiled —
mostly CJS — packages are **included** so they get default-export interop.

## Caveats

- Pinned to the published seismic build (`19.8.2-ecd`). A real instance may run a
  newer one where some props differ; demos note where that matters.
- `now-datetime` and `now-stylized-text` are not in the public packages, so
  `DateTime` and `StylizedText` are documented without a live demo.
- `now-content-tree` logs one schema warning from its own bundled behavior
  config. It is internal to the package and does not affect rendering.
