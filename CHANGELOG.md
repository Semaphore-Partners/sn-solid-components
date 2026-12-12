# Changelog

Versions 0.2 and up are the Solid 2 line (`main`). Versions 0.1.x are the
Solid 1.9 line (`solid-1`).

This repository's history starts at 0.2.0. The library was developed privately
from March 2026; the entries below 0.2.0 record what mattered from that time.

## Unreleased

- Docs site: a "Using Solid 1" page.

- Fixed: `RecordProvider` read its props once, so changing `sysId`, `table`,
  `view` or the other record inputs after mount did nothing. They now reach
  the record. Handler props on `RecordProvider` (`onFetchSuccess`,
  `onFetchStarted`, `onFormSubmitCompleted`, `onWrappedAction`,
  `onOpenRecordRequested`) are read when the event arrives, so a handler set
  or changed after mount is called.

- The factory creates elements directly instead of through `<Dynamic>`, as the
  Solid 1 line has since 0.1.1. A four-wrapper app drops from 64.8 kB to
  53.5 kB minified (23.6 to 19.5 kB gzip).

- Docs site: the Illustration demo shows its artwork.

## 0.2.0 (December 2026)

The first public version, and the first for Solid 2.

- Requires `solid-js` and `@solidjs/web` 2.0 or newer.
- The wrapper factory assigns element properties and attaches listeners itself,
  because Solid 2 removed the `prop:` and `on:` spread namespaces. Component,
  prop and handler names are unchanged from 0.1.
- Store updates, context and error boundaries follow Solid 2's forms
  internally; the public record API (`RecordProvider`, `useRecord`) is
  unchanged.
- A docs site: a guide to installing and hosting the library, and a gallery
  that runs every wrapper against the real Horizon components, with light and
  dark themes. Building the gallery exposed and fixed prop mismatches in
  `Illustration`, `LabelValue`, `TemplateMessage` and `TypeaheadMulti`.
- Built with `@solidjs/babel-plugin`; tests and the docs site compile through
  `@solidjs/vite-plugin`. Building from source needs Node 22.18+.
- Published to npm. MIT licence file and a notice crediting ServiceNow's React
  library.

## 0.1.3 (December 2026)

- Dependencies brought current (solid-js 1.9.20, vite 8, vitest 5).
- First 0.1 version on npm, under the `solid-1` dist-tag.

## 0.1.2 (October 2026)

- `HtmlEditor`, the workspace rich-text editor (`now-record-html-editor`).

## 0.1.1 (September 2026)

- Every wrapper is marked pure, so unused ones tree-shake.
- The factory creates elements directly instead of through `<Dynamic>`, which
  dropped Solid's spread runtime from consuming apps: a four-wrapper app went
  from 35.0 kB to 12.8 kB minified.
- Installable as a git dependency.

## 0.1.0 (July 2026)

- Handlers receive the payload first and the event second, across every
  wrapper and record callback. This is the one deliberate difference from
  `@servicenow/react-components`.
- Dual output: compiled ESM, plus preserved JSX under the `solid` export
  condition for Solid-aware bundlers.
- A test suite (vitest, jsdom, Solid Testing Library) covering the factory and
  the record stores.
- Renamed to `@semaphore-partners/sn-solid-components`.

## Before 0.1.0 (March 2026)

- The initial port of `@servicenow/react-components` to Solid: wrappers for
  the Horizon components, the event-name map, and the record layer
  (`RecordProvider`, `useRecord`, form and list components) built on stores.
