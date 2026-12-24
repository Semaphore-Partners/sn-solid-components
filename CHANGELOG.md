# Changelog

Versions 0.2 and up are the Solid 2 line (`main`). Versions 0.1.x are the
Solid 1.9 line (`solid-1`).

This repository's history starts at 0.2.0. The library was developed privately
from March 2026; the entries below 0.2.0 record what mattered from that time.

## Unreleased

## 0.5.1 (2026-12-24)

- Accordion: an open panel no longer slides open again each time it is drawn
  anew, such as when the tab it is in is shown again. The styles animate a
  panel for as long as it is open, and a browser restarts that animation
  whenever the panel goes from not drawn to drawn. The panel now lets the
  animation through only for a change of state.

## 0.5.0 (2026-12-24)

- `/ui/adopted`, and `/ui/adopted/<Component>`: every `/ui` component, carrying
  its stylesheets as text and adding them to the root it is drawn in, a shadow
  root or the document. For a Seismic component, where the styled entries'
  stylesheets land in the document and style nothing: import from here and
  there is nothing else to do. Each stylesheet is constructed once and adopted
  (`adoptedStyleSheets`) once by each root; where one cannot be constructed, a
  `<style>` element is added. `adoptSheets(root, sheets)` and
  `/ui/adopted/sheets` do the same by hand.

## 0.4.0 (2026-12-23)

- `/ui`, `/ui/unstyled` and `/seismic` are published for the first time: 0.3.0
  on npm has only the Seismic wrappers.
- `/ui`: the accordion is written here and no longer Kobalte's, which brought
  a selectable list, a collection and a selection manager for buttons that
  open panels: about 40 kB less in a bundle that draws one. Checked side by
  side with Kobalte's: the same roles, states, names and keyboard movement.
  Its markup, its classes and its `multiple`, `collapsible`, `value`,
  `defaultValue` and `onChange` are unchanged. What changes: the parts take
  no `as`; an open item that cannot be closed says so with `aria-disabled`;
  and `forceMount` on an item keeps its closed panel in the page with
  `hidden`.
- `/ui`: `AccordionTrigger` takes `headingLevel` (1 to 6, default 3), so an
  accordion's headings can fit the outline of the page they are on.
- Docs: the Solid components of `/ui` are what the README and the docs site
  lead with, and both say which set to use and what each costs. The Seismic
  wrappers' page is now `/seismic.html`; old links are sent on. The package's
  exports are unchanged.
- `/ui`: `createGlideSubmit`, `createGlideDelete` and `createGlideActions`,
  where ui-react has `useGlideSubmit`, `useGlideDelete` and `useGlideActions`:
  saving a record, deleting one and loading its UI actions with no `NowForm`
  on the page. `NowForm` saves and deletes through them.
- `/ui`: a slider's inner range input is hidden from screen readers, which
  met two sliders for each thumb, and one thumb has no group around it. An
  inactive tab's panel stays in the page, empty and hidden, so its tab's
  `aria-controls` points at something. `NowList` reads `defaultGroupBy` once,
  as a default. `createReferenceLookup` returns `search`. A reference field
  tells its own `setValue` of a choice. With no schema, `changedFields`
  compares strings that read as the same date-time or time as equal.
- `/ui`, found by running ServiceNow's own tests against it (`test/ui/upstream`):
  - `@servicenow/ui-sdk` is now 1.0.1, which sends a number field as the text
    typed, not as a JS number. An integer too long for a JS number to hold
    (`9007199254740995`) is kept as text from the moment it is typed.
  - A reference field no longer empties itself, stuck on "loading", when the
    answer to an earlier search arrives after a later one's.
  - The buttons of `Dialog`, `AlertDialog`, `Popover` and a form's confirm
    dialog are named by their text. Each was announced as "Dismiss".
  - A choice field is named by its label, then its value. It was named by its
    value alone.
  - `Typeahead` and a form's dependent choices no longer log Solid's
    `STRICT_READ_UNTRACKED`; dependent choices no longer clear a field after
    their form is gone.
  - Email and URL fields take `maxLength` and `pattern` from the schema. A
    number field forgets the text typed once its value is set from outside.
  - A UI action's messages show when its run did not fail (`result.messages`).
  - `NowInstanceProvider` hands down one object for as long as its options
    name the same instance, so options written inline no longer reload
    everything below when a token in them changes.
  - `Skeleton` takes a number of pixels. A `Badge` that is only a dot has no
    empty wrapper. `Slider`'s root carries its name. A `NotificationMessage`'s
    timer bar starts over when `autoDismiss` changes.
  - `useFormContext` outside a form throws ServiceNow's message.
- `/ui` `Button`: a button given no `startIcon` or `endIcon` prop no longer sets up the two icon wrappers, which were most of its memory (4.3 kB a button, now 1.6 kB) and a third of its creation time.
- Starter: the component's tag is now `x-acme-incident-card`. An instance
  refuses a deploy whose tag does not start with its vendor code, which the
  starter's README and the guide now say.
- `/ui`: `PortalMountProvider` sets where a subtree's popups are mounted, so
  inside a shadow root they can stay in it, styled and reachable by their
  triggers' ARIA references. The shipped `tokens.css` declares the tokens on
  `:host` as well as `:root`. A typeahead or navigation menu in a shadow root
  no longer takes a press inside itself for one outside.
- `/ui`: inside a shadow root (a Seismic component), a `RadioGroup` now moves
  with the arrow keys, and a list or navigation menu no longer mistakes focus
  inside itself for focus that has left.
- `/ui`: the start of Solid-native components that mirror
  `@servicenow/ui-react`, built on Kobalte and `@servicenow/ui-sdk`, with
  ServiceNow's stylesheets. So far `Accordion`, `AlertDialog`, `Avatar`,
  `Badge`, `Button`, `Card`, `Checkbox`, `ContextMenu`, `Dialog`,
  `DropdownMenu`, `Heading`, `HoverCard`, `Input` (with `Field`),
  `NavigationMenu`, `NotificationMessage`, `Popover`, `Progress`,
  `RadioGroup`, `ReadOnlyValue`, `ScrollArea`, `Select`, `Separator`,
  `Slider`, `Switch`, `Tabs`, `Textarea`, `Toggle` (with `ToggleGroup`),
  `Tooltip`, `Typeahead`, `NowInstanceProvider` and `createGlideForm`, each
  component styled (`/ui/Button`) and unstyled (`/ui/unstyled/Button`). See
  `docs/superpowers/specs/2026-12-18-solid-ui-design.md`.
- `/ui`: `NowForm`, with `NowField`, `FieldWrapper`, `NowFormActions`,
  `NowFormProvider`, `FormMessages`, `useFormActions`, `useFormDirty` and
  `useFormContext`. Given a `table` it loads the record's form, lays it out
  in the instance's sections and tabs, validates, saves what changed and
  reloads; given a `schema` it leaves the saving to you. It has a widget for
  each kind of field, reference search, data lookups and dependent choices.
- `/ui`: `NowList` and `createGlideList`. Given a `table` the list loads its
  rows in the instance's list layout and sorts, pages, filters and groups on
  the instance, with "Edit columns" saved to the user's list layout; given
  `records` it filters and groups them in the page. That completes
  `@servicenow/ui-react`'s 33 components.
- `/ui`: `Select` takes groups: an entry of `options` with a `label` and its
  own `options` is drawn under that heading.
- `/ui`: `NavigationMenuViewport`, one panel shared by a menu's items that
  resizes as you move between them.
- `/seismic` exports the Horizon wrappers under their own name. The package
  root still exports them too.
- The package now has dependencies, `@kobalte/core` and `@servicenow/ui-sdk`.
  Only the `/ui` entries import them.
- `/ui`: `Tabs` and `Avatar` are written here, not on Kobalte's, so a dev
  build logs nothing. `Avatar` gains `onLoadingStatusChange`.
- `/ui`: a review pass. `NowList` keys rows by `sys_id` (a refresh keeps
  rows and focus), starts over for another `table`, and sends only filters
  that filter; `NowForm` keeps a chosen reference's label, orders data
  lookups, opens the tab holding a refused field, and treats a cleared field
  as unchanged; a widget's `setValue` takes the label as a third argument.
  `Typeahead` works inside a modal `Dialog`; `Select` keeps its value when
  the chosen option is chosen again; a named `Checkbox` or `Switch` follows
  its form's reset.
- `/ui`: `NowForm` keeps a select, radio group or reference field in place
  while a save runs, and keeps the form when the record cannot be read back.
  `required` works on `Checkbox`, `Switch` and `RadioGroup` in a form. A
  `Select`'s trigger is a `combobox`, and has a native select behind it only
  with a `name` or `required`. `ReadOnlyValue` takes `aria-label`. Icons are
  one constant each, so a bundler drops the unused ones.

## 0.3.0 (December 2026)

- `defineElement(tagName, defaults, Component)` registers a custom element
  that mounts a Solid component, for hosts that can only render an element,
  such as a workspace component's shell. Each key of `defaults` is a property
  on the element, a kebab-case attribute, and a prop on the component. It
  stands in for `solid-element`, which has no Solid 2 release.
- A starter project (`starter/`) for a workspace component: Solid 2 and this
  library inside a `now-cli` project, run without `snc`.
- Docs: getting the ServiceNow CLI and building a workspace component with it,
  ahead of the UI Page setup.
- The starter's app shows Solid 2's async features: an incident loaded by a
  memo under `<Loading>` and `<Errored>`, and a work note saved by an `action`
  that refreshes it.

## 0.2.0 (December 2026)

The first public version, and the first for Solid 2.

- Requires `solid-js` and `@solidjs/web` 2.0 or newer.
- The wrapper factory creates each element and assigns its properties and
  listeners itself, because Solid 2 removed the `prop:` and `on:` spread
  namespaces. It does not go through `<Dynamic>`, which keeps Solid's spread
  runtime out of consuming apps. Component, prop and handler names are
  unchanged from 0.1.
- `RecordProvider` follows its props: changing `sysId`, `table`, `view` or the
  other record inputs after mount loads the other record, and handler props
  are read when the event arrives.
- Store updates, context and error boundaries follow Solid 2's forms
  internally; the public record API (`RecordProvider`, `useRecord`) is
  unchanged.
- A docs site: a guide to installing and hosting the library, and a gallery
  that runs every wrapper against the real Horizon components, with light and
  dark themes. Building the gallery exposed and fixed prop mismatches in
  `Illustration`, `LabelValue`, `TemplateMessage` and `TypeaheadMulti`. A
  "Using Solid 1" page covers what differs for the 0.1 line.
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
