# @servicenow/solid-components — Architecture Plan

## What We're Porting

`@servicenow/react-components` (v0.1.8) — a library of React wrappers around ServiceNow's "Now Experience" web components (Horizon Design System + form/list/record management). The React library exists because React doesn't natively handle custom element properties and events well. SolidJS does.

## Why Solid Is Better Here

The React library fights its framework:
- `createComponent()` uses `useLayoutEffect` + `forwardRef` to manually set properties and wire event listeners on every render cycle
- `useBaseAPI` reinvents a mini state machine with `useState` + event emitter patterns
- `useMemo`/`useCallback` everywhere to avoid unnecessary re-renders

Solid doesn't have these problems:
- **`prop:` directive** — sets JS properties directly on custom elements, no wrapper needed
- **`on:` directive** — attaches custom event listeners directly in JSX
- **Fine-grained reactivity** — no re-renders, no memoization, signals just work
- **`createStore`** — deep reactive objects, perfect for the form data blob
- **`createEffect` with `onCleanup`** — replaces `useEffect` + cleanup patterns naturally

## Design Principles

1. **No `createComponent()` equivalent** — Solid doesn't need it. For simple HDS components, just use the custom element directly with `prop:` and `on:`. Wrappers exist only for type safety and DX.
2. **Signals and stores, not useState/useReducer** — `createStore` for complex nested state (form data), `createSignal` for simple values
3. **No splitProps abuse** — use it where genuinely needed (separating element attrs from component logic), not as a reflex
4. **Context via `createContext`/`useContext`** — same pattern as React but with Solid's reactive semantics (no re-render cascade)
5. **`createEffect` for side effects** — with `onCleanup` for event listener teardown, replaces `useEffect`
6. **`createResource` for async data** — loading/error states are built-in, no manual isLoading tracking
7. **Components are functions that run once** — biggest mindset shift from React. The function body is setup, the JSX is a reactive template. No re-execution.
8. **Don't destructure props** — access `props.thing` or use `splitProps` to maintain reactivity

## Package Structure

```
src/
├── index.ts                    # Public API exports
├── components/                 # HDS component wrappers (thin, type-safe)
│   ├── Button.tsx
│   ├── Alert.tsx
│   ├── ...                     # One file per component
│   └── types.ts                # Shared component prop types
├── record/                     # Record management (the complex part)
│   ├── RecordProvider.tsx       # Context provider — wraps <sn-form-data-connected>
│   ├── RecordContext.ts         # createContext + useRecord hook
│   ├── FormDataConnected.tsx    # Web component bridge with event listeners
│   ├── createFormState.ts       # Store factory for form state
│   ├── createEmailState.ts     # Store factory for email state
│   ├── createActionsState.ts   # Store factory for actions state
│   ├── createHeaderState.ts    # Store factory for header state
│   ├── createAttachmentsState.ts
│   ├── createDomainState.ts
│   └── createActivityStreamState.ts
├── form/                       # Form UI components
│   ├── FormColumnLayout.tsx
│   ├── FormActionBar.tsx
│   ├── ActivityStream.tsx
│   ├── ActivityStreamCompose.tsx
│   ├── Attachments.tsx
│   └── Notifications.tsx
├── list/                       # List components
│   └── RecordListConnected.tsx
├── events.ts                   # ServiceNow event name constants (direct port)
└── utils/
    ├── types.ts                # Global TypeScript helpers
    └── snowdash.ts             # isEqual, isEmpty — minimal utility port
```

## Key Patterns

### HDS Components (Simple Wrappers)

React version (fights the framework):
```tsx
// React: 70 lines of createComponent machinery
const Button = createComponent({
  tagName: 'now-button',
  displayName: 'Button',
  eventMap: { onClicked: 'NOW_BUTTON#CLICKED' }
});
```

Solid version (works WITH the framework):
```tsx
import type { JSX, Component } from 'solid-js';
import '@servicenow/now-button';

export interface ButtonProps {
  label?: string;
  variant?: 'primary' | 'secondary' | 'tertiary';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  disabled?: boolean;
  onClicked?: (e: CustomEvent) => void;
  ref?: HTMLElement | ((el: HTMLElement) => void);
  children?: JSX.Element;
}

export const Button: Component<ButtonProps> = (props) => {
  return (
    <now-button
      prop:label={props.label}
      prop:variant={props.variant}
      prop:size={props.size}
      prop:icon={props.icon}
      prop:disabled={props.disabled}
      on:NOW_BUTTON#CLICKED={props.onClicked}
      ref={props.ref}
    >
      {props.children}
    </now-button>
  );
};
```

Even simpler: for most HDS components, users can just use the custom element directly. The wrapper is for TypeScript + ergonomics.

### Record State (createStore, not useState)

React version:
```tsx
const { state, setState } = useBaseAPI({ initialState: { ... } });
// + useCallback for setPartialState
// + useRef for event emitter
// + useEffect for cleanup
```

Solid version:
```tsx
import { createStore, produce } from 'solid-js/store';

export function createFormState(config) {
  const [state, setState] = createStore({
    sysId: config.sysId,
    table: config.table,
    view: config.view,
    formState: {},
    formData: undefined,
    gForm: undefined,
    isLoading: true,
    isReloading: false,
    isDirty: false,
  });

  // Derived values — just access store properties, they're already reactive
  const inputs = () => ({
    sysId: state.sysId,
    table: state.table,
    view: state.view,
    // ...
  });

  return {
    state,      // Reactive store — fine-grained updates, no re-render
    setState,   // Path-syntax updates: setState('isLoading', false)
    inputs,
    setIsDirty: (v: boolean) => setState('isDirty', v),
    setEffectiveSysId: (id: string) => setState('sysId', id),
  };
}
```

### Context Provider

```tsx
import { createContext, useContext, type ParentComponent } from 'solid-js';
import { createStore } from 'solid-js/store';

const RecordContext = createContext<RecordContextValue>();

export const useRecord = () => {
  const ctx = useContext(RecordContext);
  if (!ctx) throw new Error('useRecord must be used within RecordProvider');
  return ctx;
};

export const RecordProvider: ParentComponent<RecordProviderProps> = (props) => {
  const form = createFormState({ ... });
  const email = createEmailState();
  // ... other state slices

  // Context value is created once — stores are reactive internally
  const value = {
    form,
    email,
    get table() { return form.state.table; },
    get sysId() { return form.state.sysId; },
    get isLoading() { return form.state.isLoading; },
  };

  return (
    <RecordContext.Provider value={value}>
      <FormDataConnected {...props}>
        {props.children}
      </FormDataConnected>
    </RecordContext.Provider>
  );
};
```

### Event Bridge (FormDataConnected)

React uses `useRef` + manual `addEventListener`. Solid uses `on:` or `ref` callback + `onCleanup`:

```tsx
import { onCleanup, onMount } from 'solid-js';
import { ServiceNowEvents } from '../events';

export const FormDataConnected: ParentComponent<Props> = (props) => {
  let el!: HTMLElement;
  const record = useRecord();

  // Wire up web component events
  onMount(() => {
    const handleOutputChanged = (e: CustomEvent) => {
      e.stopPropagation();
      const payload = e.detail?.payload ?? {};
      // Update stores directly — fine-grained, no re-render
      if (payload.nowRecordFormBlob) {
        record.form.setState('formData', payload.nowRecordFormBlob);
      }
      // ... update other stores
    };

    el.addEventListener(ServiceNowEvents.FORM_CSDB.CSDB_OUTPUT_PROP_CHANGED, handleOutputChanged);
    onCleanup(() => el.removeEventListener(...));
  });

  // Set properties reactively — createEffect tracks dependencies automatically
  createEffect(() => {
    el.table = record.form.state.table;
    el.sysId = record.form.state.sysId;
    el.view = record.form.inputs().view;
    // ... etc
  });

  return (
    <sn-form-data-connected-react ref={el}>
      {props.children}
    </sn-form-data-connected-react>
  );
};
```

## What NOT to Port

- `createComponent()` — the entire abstraction is unnecessary in Solid
- `makeSetRefs()` — Solid's ref system handles this natively  
- `useHTMLAttributes` — Solid's JSX spreads work with custom elements
- `withContextIfNotWrapped` — Solid's context is simpler
- `ErrorBoundary` — Solid has its own `ErrorBoundary` component built-in
- The entire `useCallback`/`useMemo` dance — Solid doesn't re-execute component functions

## Event Name Mapping

The `ServiceNowEvents` constant map ports directly — it's just string constants. The only change is how they're consumed:

- React: `eventMap: { onClicked: 'NOW_BUTTON#CLICKED' }` → processed by `createComponent`
- Solid: the same `eventMap`, bound by `createNowComponent` with `addEventListener` against the exact event name

**Why the factory binds listeners itself:** ServiceNow events use `#` in event names (e.g., `NOW_BUTTON#CLICKED`), which JSX attribute names cannot contain. Solid 1 could carry them as `on:`-prefixed spread keys; Solid 2 removed the `prop:`/`on:` spread namespaces, so the factory calls `addEventListener` on the element it creates, with each listener reading the current handler at dispatch.

**Why the factory creates the element itself:** `<Dynamic>` is the public API for a dynamic tag, but it brings Solid's spread runtime into every consuming app. Measured with four wrappers against solid-js 2.0.5: 64.8 kB -> 53.5 kB minified (23.6 -> 19.5 kB gzip), where an app that only calls `render` is 27.9 kB. The factory instead calls `document.createElement` and uses the DOM helpers that compiled JSX itself calls, from `@solidjs/web`: `className`, `style`, `ref` and `insert`. The cost is that `insert` is documented as a compiler-emitted primitive, not for hand-written code, so a Solid release could change it. The factory tests cover reactive children, class, style and ref, and will fail if one does; the fallback is to render through `<Dynamic>` again. `FormDataConnected` still uses `<Dynamic>`, so only apps that use the record layer pay for the spread runtime.

**Tree-shaking:** each wrapper is a top-level `createNowComponent()` call, which a bundler must assume has side effects unless told otherwise. Every call is annotated `/* @__PURE__ */`; without it, importing one wrapper keeps all of them, and with them the whole `ServiceNowEvents` map. Measured with four wrappers against solid-js 2.0.0-rc.0: 65.7 kB -> 55.6 kB minified.

## TypeScript

- Declare custom element types in a `global.d.ts` so `<now-button>` etc. are recognized in JSX
- Use `prop:` and `on:` type extensions for Solid's JSX namespace
- Export component prop interfaces for each wrapper

## Build

- **tsup-preset-solid** — preset configuration for tsup that handles Solid JSX compilation and dual output
- **Dual output:**
  - ESM (compiled): Default export via `"import"` condition (`.js` + `.d.ts`), fully compiled with all JSX transformed
  - JSX (preserved): Shipped under the `"solid"` export condition for Solid-aware bundlers that want to compile JSX themselves (enables tree-shaking and smaller bundles)
- **Package exports** (`package.json`): Conditional exports route Solid bundlers to JSX, others to compiled ESM
- **Peer deps:** `solid-js` >= 1.8.0
- **External:** none — `now-*`/`sn-*` custom elements are referenced by tag name only; their definitions are loaded by the ServiceNow runtime, not imported here

## Ecosystem Primitives — Evaluated, Not Adopted

`@solid-primitives/event-listener` and `@solid-primitives/props` were considered for listener and property plumbing. The library's only listener setup and property forwarding live in `createNowComponent`, a few lines each; these primitives would add a dependency without simplifying them, and the rest of the codebase uses plain Solid patterns. The library has zero runtime dependencies, keeping the ServiceNow payload lean. Revisit these primitives only if a future feature needs reactive event *names* or composed prop merging that the current architecture cannot handle.

## Migration Path

For existing React users:
- API shape is intentionally similar (RecordProvider, useRecord, same component names)
- Props map 1:1 where possible
- Event handler names stay the same (onClicked, onCheckedSet, etc.)
- Context pattern is the same (wrap in provider, useRecord in children)
