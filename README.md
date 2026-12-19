# @semaphore-partners/sn-solid-components

SolidJS wrappers for ServiceNow's Horizon Design System (HDS) web components and record management APIs.

A port of [`@servicenow/react-components`](https://www.npmjs.com/package/@servicenow/react-components), rebuilt from the ground up to leverage Solid's fine-grained reactivity instead of fighting React's re-render model.

## Why Solid?

The React library exists because React can't natively set properties on custom elements or listen to custom events. It uses `forwardRef`, `useLayoutEffect`, `useCallback`, and `useMemo` everywhere just to bridge React and web components.

SolidJS handles custom elements natively. This library is dramatically simpler because:

- **No `createComponent` abstraction** — one small factory assigns properties to the element and listens for its events; no refs, layout effects or memoised callbacks
- **No memoization** — Solid's fine-grained reactivity means components run once; signals drive updates surgically
- **`createStore` replaces `useState` + event emitters** — path-syntax updates, no spread/copy overhead
- **`createEffect` + `onCleanup`** — replaces `useEffect` + cleanup patterns naturally

## Installation

```bash
npm install @semaphore-partners/sn-solid-components solid-js @solidjs/web
```

**Requirements:**
- Node.js >= 20.0.0 to use the package; 22.18+ or 24.11+ to build it from source (tsup 9)
- SolidJS >= 2.0.0 (plus its `@solidjs/web` renderer package)
- ServiceNow SDK 4.0+ (for UiPage hosting)

## Development

To work on this library:

```bash
pnpm install            # Install dependencies
pnpm test               # Run tests (vitest)
pnpm build              # Build dist output (ESM + preserved JSX via tsup + @solidjs/babel-plugin)
pnpm typecheck          # Run TypeScript compiler (--noEmit)
pnpm docs               # Live component gallery (see docs-site/README.md)
```

### Starter

`starter/` is a workspace component project with the library, Solid 2 and
`now-cli` wired together. Copy it with
`npx degit Semaphore-Partners/sn-solid-components/starter my-component`; its
README has the rest.

### Docs site

`pnpm docs` serves the docs site: a guide to installing the library and hosting
it in a workspace component or on a UI Page, followed by a gallery that renders every HDS wrapper against
the **real** ServiceNow web components, pulled from the public
`@servicenow/now-*` npm packages — no instance connection needed. Each entry
shows the live component, its usage snippet, and a log of the payload-first
events it emits. Record-layer components need an instance, so they are
documented with usage only.

Its second page, `/ui.html`, does the same for the Solid components of `/ui`:
their own guide, then each component live, with `NowForm` and `NowList` running
from a schema and sample rows.

## Quick Start

### HDS Components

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

It stands in for `solid-element`, which has no Solid 2 release yet. The
[guide](https://semaphore-partners.github.io/sn-solid-components/#workspace)
and `starter/` show the whole setup.

## Architecture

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

## API Compatibility

The public API intentionally mirrors `@servicenow/react-components`:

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

## Project Structure

```
src/
├── index.tsx                    # Public API
├── events.ts                    # ServiceNow event name constants
├── components/                  # HDS component wrappers (~35 components)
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
