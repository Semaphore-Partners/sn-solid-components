# @semaphore-partners/sn-solid-components

Solid 2 components for ServiceNow apps, in two sets that draw the same Horizon
look:

- **Solid components** (`/ui`): plain Solid components that mirror ServiceNow's
  [`@servicenow/ui-react`](https://servicenow.github.io/ui/docs/react/): buttons,
  tabs, dialogs, menus and the rest, plus a form and a list that read and write
  an instance's records. Built on native elements, with
  [Kobalte](https://kobalte.dev) under the popups and `@servicenow/ui-sdk` under
  the data. Start here.
- **Seismic wrappers** (`/seismic`, and the package root): typed wrappers for the
  `now-*` elements an instance ships, and its record APIs. A port of
  [`@servicenow/react-components`](https://www.npmjs.com/package/@servicenow/react-components).

The [docs site](https://semaphore-partners.github.io/sn-solid-components/) has a
guide and every component running live:
[Solid components](https://semaphore-partners.github.io/sn-solid-components/),
[Seismic wrappers](https://semaphore-partners.github.io/sn-solid-components/seismic.html).

## Which to use

Start with the Solid components unless something below sends you to the
wrappers. An app can use both: a bundle holds only what it imports.

| | Solid components (`/ui`) | Seismic wrappers (`/seismic`) |
|---|---|---|
| What is on the page | Plain HTML that Solid owns | ServiceNow's `now-*` custom elements, each in its own shadow root |
| Where it runs | Anywhere Solid does; a form or list reaches the instance over REST | The basic components anywhere the elements are loaded; the record components only on an instance |
| Drawing 1,000 buttons | On screen in the next frame, about 18 ms | About 110 ms, seven frames. The wrappers are 3 ms of it; the rest is each element drawing itself after your code has finished |
| Script for a page of buttons, inputs, selects and checkboxes | 190 kB minified, Solid included | 1.6 MB minified. The wrappers are 50 kB of it; the rest is the elements |
| Theme | Horizon's default, light and dark; override the `--ds-*` properties to change it | Follows the instance's theme, customised or not |
| Forms | Fields, validation, choices, references, save, delete and UI actions | The platform's own form: all of that plus UI policies, related lists, the activity stream and attachments |
| Styling | Yours to restyle, or use unstyled | ServiceNow's, behind shadow roots |
| Tests | Render in jsdom | jsdom cannot upgrade the elements; check them in a browser |
| Dependencies | Kobalte and `@servicenow/ui-sdk` | None |
| Solid 1 | No | Yes, on the 0.1 line (`@solid-1`) |

Reach for the wrappers when a screen needs what only the platform's form does
(UI policies, related lists, the activity stream), when it must follow a
customised instance theme, or when it should match the workspace around it
exactly and change with it on each upgrade.

The two measured rows are medians of 100 runs in headless Chrome on one laptop
(31 December 2026), the pages taking turns, from the benchmark in `bench/`;
`pnpm bench` runs it again.
They show what a screen with many controls costs to put up: read them as a
ratio, not as times your app will see. `bench/README.md` says what each
operation is and how to read "to paint" against "call + layout".

## Installation

```bash
npm install @semaphore-partners/sn-solid-components solid-js @solidjs/web
```

**Requirements:**
- Node.js >= 20.0.0 to use the package; 22.18+ or 24.11+ to build it from source (tsup 9)
- SolidJS >= 2.0.0 (plus its `@solidjs/web` renderer package)
- For the wrappers on a UI Page: ServiceNow SDK 4.0+

## Quick start: Solid components

Each component has its own entry, which brings its stylesheet and the design
tokens:

```tsx
import { Button } from '@semaphore-partners/sn-solid-components/ui/Button';
import { NowForm } from '@semaphore-partners/sn-solid-components/ui/NowForm';
import { NowList } from '@semaphore-partners/sn-solid-components/ui/NowList';

function Incident(props: { sysId: string }) {
  return (
    <>
      <NowForm table="incident" sysId={props.sysId} />
      <NowList table="task_sla" query={`task=${props.sysId}`} />
    </>
  );
}
```

To load and save with no component on the page, the data primitives return
Solid's own async reads:

```tsx
import { createGlideForm, createGlideSubmit } from '@semaphore-partners/sn-solid-components/ui';
import { Loading } from 'solid-js';

const form = createGlideForm(() => ({ table: 'incident', sysId: props.sysId }));
const save = createGlideSubmit(() => ({ table: 'incident', sysId: props.sysId }));

<Loading fallback="Loading…">
  <h1>{form().data.short_description}</h1>
  <button onClick={() => save.submit({ state: '6' })}>Resolve</button>
</Loading>
```

On a page the instance serves, they sign in with the session. Elsewhere, wrap
the app in `NowInstanceProvider`. The
[guide](https://semaphore-partners.github.io/sn-solid-components/) covers
theming, shadow roots, reaching an instance and the differences from `ui-react`.

### Three ways to import them

The components are the same in each; what differs is who brings the stylesheets.
Every entry also has a barrel (`/ui`, `/ui/unstyled`, `/ui/adopted`).

| Import from | The stylesheets | For |
|---|---|---|
| `/ui/Button` | Imported by the entry; your bundler puts them in the document | A UI Page, or any ordinary page |
| `/ui/adopted/Button` | Carried as text, and added to whichever root the component is drawn in | Inside a shadow root: a workspace component |
| `/ui/unstyled/Button` | None. The class names are the same, and `/ui/Button.css` and `/ui/tokens.css` are there to import | Your own styling, or holding the stylesheets yourself |

A stylesheet in the document does not style what is inside a shadow root, which
is why a workspace component takes the second:

```tsx
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@semaphore-partners/sn-solid-components/ui/adopted/Tabs';
```

Nothing else is needed. Each stylesheet is built once, and a root takes it once
however many components ask.

## Quick start: Seismic wrappers

### Components

```tsx
import { Button, Input, Card, CardHeader } from '@semaphore-partners/sn-solid-components';

function MyForm() {
  return (
    <Card size="lg">
      <CardHeader heading={{ label: 'Create Incident' }} />
      <Input
        label="Short Description"
        name="short_description"
        required
        onValueSet={({ value }) => console.log(value)}
      />
      <Button
        label="Submit"
        variant="primary"
        onClicked={() => handleSubmit()}
      />
    </Card>
  );
}
```

### Record Form

```tsx
import {
  RecordProvider,
  useRecord,
  FormColumnLayout,
  FormActionBar,
  ActivityStream,
  Attachments,
} from '@semaphore-partners/sn-solid-components';

function IncidentForm() {
  return (
    <RecordProvider table="incident" sysId="abc123def456">
      <FormActionBar />
      <FormColumnLayout />
      <ActivityStream />
      <Attachments />
    </RecordProvider>
  );
}

// Access record data from any child component
function RecordStatus() {
  const record = useRecord();

  return (
    <div>
      <p>Table: {record.table}</p>
      <p>Loading: {record.isLoading ? 'Yes' : 'No'}</p>
      <p>Dirty: {record.form.state.isDirty ? 'Yes' : 'No'}</p>
    </div>
  );
}
```

### Record List

```tsx
import { RecordListConnected } from '@semaphore-partners/sn-solid-components';

function IncidentList() {
  return (
    <RecordListConnected
      table="incident"
      query="active=true"
      onRowClicked={(payload) => navigateTo(payload)}
    />
  );
}
```

### In a workspace component

A workspace component's shell can only render an element, so `defineElement`
registers one that mounts your Solid component. Each key of the second argument
is a property on the element, a kebab-case attribute (`sys-id`), and a prop:

```tsx
import { defineElement } from '@semaphore-partners/sn-solid-components';
import App from './App';

defineElement('incident-card-app', { sysId: '' }, App);
```

It stands in for `solid-element`, which has no Solid 2 release yet. Inside it,
import the Solid components from `/ui/adopted`, so their stylesheets reach the
shell's shadow root. The
[guide](https://semaphore-partners.github.io/sn-solid-components/seismic.html#workspace)
and `starter/` show the whole setup.

## Architecture of the wrappers

### Why Solid

ServiceNow's React wrappers exist because React could not set properties on custom elements or listen to their events, and they bridge the two with `forwardRef`, layout effects and memoised callbacks. Solid handles custom elements natively, so one small factory assigns properties and listens for events, components run once, and stores replace `useState` plus event emitters.

### Component Wrappers

Each HDS component is a thin typed wrapper around the underlying web component (`now-button`, `now-input`, etc.). They exist for:

1. **TypeScript autocomplete** — full prop types, event handler types
2. **Ergonomic event names** — `onClicked` instead of `NOW_BUTTON#CLICKED`
3. **Consistent ref handling** — Solid's ref system, no forwardRef dance

Under the hood, `createNowComponent()` returns a plain Solid component (no custom elements or shadow DOM of our own) that creates the ServiceNow element itself and manages it directly. It does not go through Solid's `<Dynamic>`, which would add about 11 kB of Solid's spread runtime to every app that uses a wrapper:
- Web component properties are assigned as JS **properties** (SN components expect properties, not attributes) — once before the element is handed to Solid, so it is configured before it connects, then reactively, writing only changed values
- Event listeners are attached once with exact ServiceNow event names (e.g., `NOW_BUTTON#CLICKED`, which no JSX handler syntax can express); each listener reads the *current* handler prop at dispatch time, so handler swaps never rebind listeners
- Handlers are invoked payload-first: `handler(payload, event)` where `payload` is `event.detail?.payload` and the raw `CustomEvent` is the second argument

### Build & Packaging

The package ships dual output:
- **ESM (compiled)**: default export via `"import"` condition (`.js` + `.d.ts`)
- **JSX (preserved)**: shipped under the `"solid"` export condition for Solid-aware bundlers that want to handle JSX compilation themselves

Solid bundlers (e.g., Vite + `@solidjs/vite-plugin`) can opt into the JSX version.

Every wrapper is tree-shakeable: each `createNowComponent()` call is marked `/* @__PURE__ */`, so a bundler drops the wrappers — and the `ServiceNowEvents` entries — an app never imports. `test/treeShaking.test.ts` fails if a wrapper is added without the annotation.

### Record Management

The record system uses Solid's `createStore` for each state slice:

| Slice | Store | What it holds |
|-------|-------|--------------|
| `form` | `createStore<FormState>` | Form data, loading state, gForm API, dirty state |
| `email` | `createStore<EmailState>` | Email compose state |
| `actions` | `createStore<ActionsState>` | UI action bar data |
| `header` | `createStore<HeaderState>` | Record header data |
| `attachments` | `createStore<AttachmentsState>` | Attachment permissions |
| `domain` | `createStore<DomainState>` | Domain separation data |
| `activityStream` | `createStore<ActivityStreamState>` | Activity/compose data |
| `notifications` | `createSignal<NotificationItem[]>` | Notification queue |

These are composed into a `RecordContextValue` via `createContext`. The context value is set **once** — the stores inside are individually reactive, so consumers only update when specific properties they access change.

### Key Solid Patterns Used

- **Never destructure props** — always `props.thing` or `omit()`
- **Components run once** — the function body is setup, JSX is a reactive template
- **`createStore` draft setters** — `setState(s => { s.isLoading = false; })` (Solid 2 draft-first)
- **Split `createEffect`** — compute phase declares dependencies, apply phase runs side effects
- **`onCleanup`/`onSettled` teardown** — effect apply functions and `onSettled` return cleanup
- **`Show`/`For`/`Errored`** — Solid's built-in control flow components

## API compatibility of the wrappers

The wrappers' API intentionally mirrors `@servicenow/react-components`:

| React | Solid |
|-------|-------|
| `RecordProvider` | `RecordProvider` |
| `useRecord()` | `useRecord()` |
| `<Button onClicked={...} />` | `<Button onClicked={...} />` |
| `<FormColumnLayout />` | `<FormColumnLayout />` |

Props and event handler names are the same. The migration path is straightforward — change your imports and remove React-specific patterns (hooks → signals, `useCallback` → just functions, `useMemo` → not needed).

**Handler signature note:** Handler *names* match the React library, but handler invocation is **payload-first**:
- React: `onClicked={(e) => e.detail.payload}` (extract payload from CustomEvent)
- Solid: `onClicked={(payload) => payload}` (payload is the first argument; raw `CustomEvent` is the second if needed)

## Development

To work on this library:

```bash
pnpm install            # Install dependencies
pnpm test               # Run tests (vitest)
pnpm build              # Build dist output (ESM + preserved JSX via tsup + @solidjs/babel-plugin)
pnpm typecheck          # Run TypeScript compiler (--noEmit)
pnpm docs               # Live component gallery (see docs-site/README.md)
pnpm adopted:gen        # Regenerate src/ui/adopted after changing a /ui entry
```

### Starter

`starter/` is a workspace component project with the library, Solid 2 and
`now-cli` wired together. Copy it with
`npx degit Semaphore-Partners/sn-solid-components/starter my-component`; its
README has the rest.

### Docs site

`pnpm docs` serves the docs site, two pages that each hold a guide and a
gallery. The first, `/`, is the Solid components of `/ui`: each one live, with
`NowForm` and `NowList` running from a schema and sample rows.

The second, `/seismic.html`, is the Seismic wrappers: how to host the library in
a workspace component or on a UI Page, then every wrapper running against the
**real** ServiceNow elements from the public `@servicenow/now-*` npm packages,
with no instance connection. Each entry shows the live component, its usage
snippet and a log of the payload-first events it emits. Record-layer components
need an instance, so they are documented with usage only.

## Project Structure

```
src/
├── index.tsx                    # Public API: the wrappers (also /seismic)
├── ui/                          # The Solid components (/ui)
│   ├── Button.tsx, Button.css   # A styled entry: its stylesheets, then the unstyled component
│   ├── tokens.css               # The --ds-* design tokens
│   ├── unstyled/                # The components themselves
│   ├── adopted/                 # Generated: each component, adding its stylesheets to its root
│   ├── NowForm.tsx, NowList.tsx # Record form and list, over REST
│   └── createGlide*.ts          # Data primitives: form, list, submit, delete, actions
├── events.ts                    # ServiceNow event name constants
├── components/                  # Wrappers for the now-* elements (~40)
├── record/                      # Record management
│   ├── RecordContext.ts         # createContext + useRecord
│   ├── RecordProvider.tsx       # Main provider component
│   ├── FormDataConnected.tsx    # Web component event bridge
│   ├── createFormState.ts       # Form store factory
│   ├── createSliceStores.ts     # Email, actions, header, etc.
│   └── types.ts                 # All record type definitions
├── form/                        # Form UI components
│   ├── ActivityStream.tsx
│   ├── ActivityStreamCompose.tsx
│   ├── Attachments.tsx
│   ├── FormActionBar.tsx
│   ├── FormColumnLayout.tsx
│   ├── Notifications.tsx
│   └── RelatedLists.tsx
├── list/
│   └── RecordListConnected.tsx
└── utils/
    ├── createNowComponent.tsx   # Core wrapper factory
    ├── types.ts                 # Shared type definitions
    └── snowdash.ts              # Minimal utilities
```

## License

[MIT](LICENSE), copyright Semaphore Partners. The API is ported from ServiceNow's MIT-licensed React library; see [NOTICE.md](NOTICE.md).

This is an independent project. It is not affiliated with, endorsed by or supported by ServiceNow, Inc. ServiceNow, Now Experience and Horizon Design System are trademarks of ServiceNow, Inc.
