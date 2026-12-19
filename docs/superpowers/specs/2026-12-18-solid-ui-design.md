# `/ui`: Solid-native components that mirror `@servicenow/ui-react`

Status: spike built on the `solid-ui` branch, 2026-12-18. Not released.

## Why

ServiceNow published `@servicenow/ui-react` 1.0.0 on 2026-12-17: React
components on Radix primitives with ServiceNow's own stylesheets, and
`@servicenow/ui-sdk`, the framework-neutral logic under them (form and list
loading, saving, validation, instance configuration). The docs invite other
frameworks to "build your own adapter" on the sdk. This is that adapter for
Solid 2.

It sits beside the Horizon wrappers, not in place of them. The wrappers render
the `now-*` elements an instance already ships and follow its theme. `/ui`
renders plain HTML with ServiceNow's `ds-*` styles and runs anywhere,
including outside an instance.

## What an adapter is

The sdk defines no adapter interface. It exports functions and types; an
adapter is a package that renders the same components over them. So
`@servicenow/ui-react` is the specification: its component names, props,
markup, `ds-*` class names and stylesheets.

## Goals

- The same components as `@servicenow/ui-react`, each styled and unstyled.
- ServiceNow's stylesheets used unchanged, so they can be re-copied on each
  ui-react release.
- Solid 2 idioms throughout. Where React's shape and Solid's differ, Solid's wins.

## Not goals

- The Solid 1 line. `/ui` is on `main` only; `solid-1` stays wrappers only.
- Matching an instance's Horizon theme. The tokens are fixed values that
  ui-react resolved from Horizon's default theme; they do not read `--now-*`.
- Related lists, UI policies and the activity stream, which the sdk does not
  cover yet.

## Approaches considered

1. **A subpath of this package (chosen).** One install; each subpath is its
   own entry, so an app that imports only the wrappers never loads Kobalte or
   the sdk, and the reverse. Cost: one version number for both halves.
2. **A second package in this repo.** Independent versions and dependency
   lists, at the cost of restructuring the repo into `packages/` and a second
   release path.
3. **A separate version line on a branch**, as `solid-1` is. Rejected: npm has
   no way to say one name is two libraries, and both stay in use together.

## Layout

| Import | What |
|---|---|
| `…/ui/<Component>` | Styled: the unstyled component plus its stylesheets |
| `…/ui/unstyled/<Component>` | The same markup and `ds-*` classes, no stylesheet |
| `…/ui`, `…/ui/unstyled` | The two barrels |
| `…/ui/createGlideForm`, `…/ui/createGlideList` | Data primitives, where ui-react has `hooks/` |
| `…/ui/tokens.css`, `…/ui/<name>.css` | The stylesheets |
| `…/seismic` | The Horizon wrappers, also still the package root |

The root keeps exporting the wrappers until `/ui` covers enough to be the
default; the switch is a breaking change for 1.0.

Entries are built with code splitting, so a context is one module however it
is imported. ui-react bundles each entry separately and has to warn that a
provider from one entry is invisible to a consumer from another; that warning
does not apply here.

## How it is built

- **Primitives: Kobalte 2** (`@kobalte/core`, the Solid 2 line), where ui-react
  uses Radix. It is the only one of Kobalte, Ark UI and corvu with a Solid 2
  release.
- **Styles: copied from `@servicenow/ui-react/dist`** (MIT) into `src/ui/`,
  unchanged. They select on Radix's `data-state`. Kobalte marks state with
  `data-expanded`, `data-closed` and the like, so each part the styles animate
  also sets `data-state`. Other Radix-specific hooks in the styles
  (`--radix-popper-transform-origin`, `data-radix-select-viewport`) will need
  the same treatment as those components are ported.
- **Logic: `@servicenow/ui-sdk`**, called directly.

## Where Solid's shape wins over React's

| ui-react | `/ui` | Why |
|---|---|---|
| `className`, `cx()` | `class`, which takes a string, a list or an object | Solid 2 merges class lists itself; `cx` is not exported |
| `useGlideForm()` returning `{ form, loading, error, reload }` | `createGlideForm(() => request)` returning the async read | `<Loading>`, `<Errored>`, `isPending(() => form())` and `refresh(form)` replace the flags and the reload function |
| Hook arguments are values | The request is an accessor | It is read inside the memo, so the form follows a changing `sysId` |
| `useInstanceOptions()` returns the options | It returns an accessor | A provider whose `instance` changes is followed |
| `asChild` | Kobalte's `as` (`<DialogTrigger as={Button}>`) | The ecosystem's convention |
| Radix's `value`/`onValueChange`, and `type="single"\|"multiple"` on Accordion | Kobalte's `value`/`onChange`, and `multiple` | The primitive's own props pass straight through |
| `onCheckedChange`, `onPressedChange` | `onChange` | One name for "the value changed", as Kobalte has |
| `htmlFor` on `Field` | `for` | The attribute's own name |
| `side`, `sideOffset` on a popper's content | `placement`, `gutter` on its root | Where Kobalte has them |
| `TooltipProvider` | none | Kobalte shares the skip-delay between tooltips without one |
| `<SelectItem value>` children | `options` on `Select` | Kobalte's select is driven by data, which is also what a choice field has |
| `SelectGroup`, `SelectLabel`, `SelectSeparator` | An entry of `options` with its own `label` and `options` | The same data, one level deeper; the rule above a group is drawn for it |
| `ReactNode` icon props read freely | Read once, through `<Show>` | A JSX prop creates its elements on each read |
| `useGlideSubmit`, `submitting` state, then `reload()` | One `action`, with `createOptimistic` for "Saving…" and `refresh(form)` | The save's writes show as one update: reloaded values, messages and cleared edits together |
| `useState` data, copied from each load in render | A store derived from the form (`createStore(draft => …form().data…)`) | It takes edits, and each reload seeds it again; a field re-renders only for its own value |
| `useDirtyFields`, marked incrementally and rebased by hand | A memo comparing the store with the loaded record | It cannot drift, and a data lookup's values count without being told to |
| A widget is a component re-run with a new `ctx` | A widget runs once with a `ctx` of getters | The sdk's helpers (`labelOf(ctx)`, `isReadOnly(ctx)`) stay reactive unchanged |
| `<NowField>` read through `Children.forEach` | It returns a marker holding its live props | A `label` that changes relabels the field |
| `useFormActions()` returns the value | It returns an accessor of a state object with getters | A bar outside the form follows it through `NowFormProvider` |
| `useGlideActions`, `useDataLookup`, `useDependentChoices`, `useReferenceLookup` exported | Internal to the form (`unstyled/form/lookups.ts`) | Not offered until something outside the form needs them |
| Display mode shows a choice's stored value when no display value is given | It shows the choice's label | The schema has it |
| `useGlideList()` returning `{ records, loading, error, setSort, setPage, … }` | `createGlideList(() => request)`, a deferred memo (`createDeferred`) | Sort, page and filters are the caller's signals, read by the request. After the first page the controls move at once and the rows follow |
| `useEffect`s that reset the page when the query, sort or filters change | The offset is a writable derived signal (`createSignal(() => …)`) | It also returns to the first page when `table` or `query` change, which ui-react's does not |
| A draft per filter input, synced from the applied filter in an effect | The draft is a writable derived signal over the applied filter | Typing writes it; applying or clearing the filter recomputes it |
| A column's `label` is a `ReactNode` | A string, or a function for anything drawn | An element given as a prop is created once and can sit in one place only; the label shows in the header, the filter row and the menus |
| A menu per cell, built with the page | Each is a plain button until the pointer or focus reaches it | 50 rows drew in about 0.4 s with the menus and 0.1 s without |
| Data mode infers its columns from the rows shown | From the rows given | A filter that leaves no rows does not take its own column away |

Saving as an `action` was tried before the form was written and holds: a
store derived from an async memo takes local edits and is seeded again when
`refresh` lands, and writes made inside the action show together with it.

Still to decide: whether compound parts are also offered Kobalte-style
(`Dialog.Content`) beside the flat names ui-react uses.

## The spike

`Button`, `Dialog` (with its header, body, footer, title, description, trigger
and close parts), `NowInstanceProvider`, `useInstanceOptions` and
`createGlideForm`; then `Accordion`, `Badge`, `Card`, `Heading`, `Progress`,
`Separator` and `Tabs`; then `Checkbox`, `Input` (with `Field`), `RadioGroup`,
`Switch`, `Textarea` and `Toggle` (with `ToggleGroup`); then `AlertDialog`,
`Avatar`, `HoverCard`, `Popover` and `Tooltip`; then `ContextMenu`,
`DropdownMenu`, `ScrollArea`, `Select` and `Slider`; then `NavigationMenu`,
`NotificationMessage`, `ReadOnlyValue` and `Typeahead`. 67 tests under
`test/ui/`.

`NavigationMenu` and `Typeahead` are our own, not Kobalte's. Kobalte's
navigation menu is a menubar (`role="menu"`, arrow keys), where ui-react's
is Radix's bar of disclosures and links, and its styles expect that DOM.
ui-react's typeahead is hand-built too; ours keeps its DOM and uses
Kobalte's popper for placement in place of its own measuring, so the page
is not scroll-locked while the list is open.

`ScrollArea` scrolls with the browser's own scrollbars, thinned, where
ui-react draws its own: Kobalte has no scroll area, and a drawn scrollbar is
a component's worth of pointer handling for a cosmetic gain. `Progress` and `Separator` are plain elements with the right
roles: neither needs a primitive.

Checkbox, Switch, RadioGroup and Toggle are written here, not taken from
Kobalte. ServiceNow's styles are for Radix's markup, a single button with a
role and `data-state`, and Kobalte's checkbox, switch and radio are a
different tree (a root, a hidden input, a control). Each is a button with the
role, a hidden input when it has a `name` so it submits with a form, and for
the radio group one tab stop with arrow keys. `ToggleGroup` is Kobalte's.

`Input` and `Textarea` read their `id`, `aria-describedby` and invalid state
from `FieldA11yContext`, which `FieldWrapper` will provide when it is ported. A page to look at them,
`docs-site/ui.html`, served by `pnpm docs`.

Checked in Chrome on that page: every button variant and size, a dialog
opening with ServiceNow's enter and exit animations, focus moving in and
returning to the trigger, Escape closing it, the side sheet, the dark theme,
tabs changing, the accordion opening and closing on ServiceNow's height
animation, and the progress bar moving. One Solid development warning,
`EFFECT_RELAY_TEAR` from Kobalte's tabs, which bare Kobalte tabs log too.

Checked against a real instance (Australia patch 6), through
`test/ui/live/`: `createGlideForm` under `NowInstanceProvider` loaded an
incident with its schema (45 fields), layout (7 sections) and values, using an
OAuth token and a custom `httpClient`. A `sysId` that matches no record does
not reject: the sdk resolves a form with no values, so a caller has to check
for that itself.

Measured, minified, without Solid: `Button` 0.8 kB, `Dialog` 32.5 kB (Kobalte's
dialog, focus trap, dismissable layer and scroll lock).

`NowForm` was checked the same three ways (2026-12-18). Tests: 37, with the
sdk's network calls replaced, each asserting that nothing was warned. Browser:
layout, validation, saving, the confirmation, the three modes, the skeleton
and the dark theme. Instance: an incident's real form drawn from demo5 (29
fields, five tabs), then one incident created (the caller chosen through the
reference search, after the form refused to save without one), edited, saved,
reloaded in place and deleted.

`NowList` likewise (2026-12-18). Tests: 45, the sdk's calls replaced, none
warning. Browser: filtering, grouping, the filter row's toggle, sorting and
paging with the progress bar, the outline, the failure banner, "Edit columns"
and the dark theme; a cell's menu from the keyboard. Instance, reading only:
demo5's incident list in its own layout (13 columns, 3,294 records) sorted
both ways, paged and filtered on the instance; grouped by priority; and a
table that does not exist, which reaches `onError`.

Not checked for the list: "Edit columns" saving to a real instance (it would
change the signed-in user's list layout), a choice column's checklist against
real choices, and table mode's look in a browser other than through the view
it shares with data mode.

A consuming app was built from the packed tarball with Vite (2026-12-18),
and its production bundle run in a browser. It typechecks with library
checking on. `…/ui/Button` brings 8.6 kB of CSS (the tokens and the button),
the `…/ui` barrel all 70.7 kB, and either unstyled entry none; the script is
the same size by every route, so the barrels tree-shake. The first build
found that styled entries lost their stylesheets to tree-shaking, which is
why the barrel now re-exports the built entries.

Not checked: the sdk's default cookie-and-`g_ck` path from a page served by an
instance, and on a
real instance a platform UI action, a data lookup, a dependent choice list
and a save a business rule partly refuses (demo5's incident has no action
but Save; the others are covered by tests only).

## What is left

- `NavigationMenuViewport`, the one shared panel that resizes between items.
- The form's data primitives (submit, delete, actions, reference lookup,
  data lookup, dependent choices) exist inside `NowForm` and are not
  exported on their own.
- Kobalte's tabs and image log `EFFECT_RELAY_TEAR` in a development build.
- A way to re-copy the stylesheets when ui-react releases.
- The `/ui` pages in the docs site proper.

## Left to the builder

File layout inside `src/ui/`, test structure, and the order of the remaining
components.
