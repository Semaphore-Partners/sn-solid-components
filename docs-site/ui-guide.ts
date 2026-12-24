/*
 * The written half of the /ui page: what these components are, how to import
 * and theme them, how they reach an instance, and where they differ from the
 * React package they mirror. Text marks code with backticks.
 */
import type { GuideSection } from './guide';
import { which } from './which';

export const guide: GuideSection[] = [
  which,
  {
    id: 'what',
    title: 'What this is',
    blocks: [
      {
        p: 'ServiceNow publishes `@servicenow/ui-react`, a set of React components with its own stylesheets, and `@servicenow/ui-sdk`, the framework-neutral code under them that loads and saves forms and lists. These are the same components for Solid 2: the same names, the same markup and `ds-*` classes, and ServiceNow\'s stylesheets unchanged. The overlays, menus, select, slider and accordion are built on Kobalte, as the React ones are on Radix; the rest are written here on Radix\'s markup.',
      },
      {
        p: 'They are a different thing from the Seismic wrappers on the other page of this site:',
      },
      {
        list: [
          'The Seismic wrappers render the `now-*` elements an instance already ships. They follow the instance\'s theme, and the record components only run on an instance.',
          'These render plain HTML that Solid owns. They run anywhere Solid does, including outside an instance, and look the same everywhere.',
        ],
      },
      {
        p: 'Both come from the one package. An app imports from `/ui` or from `/seismic`, and its bundle holds only what it imports.',
      },
    ],
  },
  {
    id: 'install',
    title: 'Install and import',
    blocks: [
      {
        code: `pnpm add @semaphore-partners/sn-solid-components solid-js @solidjs/web`,
      },
      {
        p: 'Each component has its own entry, which brings its own stylesheet and the design tokens:',
      },
      {
        code: `import { Button } from '@semaphore-partners/sn-solid-components/ui/Button';
import { NowForm } from '@semaphore-partners/sn-solid-components/ui/NowForm';`,
      },
      {
        p: 'There is a barrel as well. It is convenient, and it loads every component\'s stylesheet, about 70 kB of CSS minified, whichever components you use. The script is the same size either way.',
      },
      {
        code: `import { Button, NowForm } from '@semaphore-partners/sn-solid-components/ui';`,
      },
      {
        p: 'Your bundler needs to compile Solid and to accept a CSS import from a package, which Vite with `@solidjs/vite-plugin` does with no configuration.',
      },
    ],
  },
  {
    id: 'unstyled',
    title: 'Styled and unstyled',
    blocks: [
      {
        p: 'Every component also has an unstyled entry: the same component, markup and class names, with no stylesheet. Use it to bring your own styles for the `ds-*` classes, or to load ServiceNow\'s stylesheets yourself.',
      },
      {
        code: `import { Button } from '@semaphore-partners/sn-solid-components/ui/unstyled/Button';

// The stylesheets are exported too, should you want to choose when they load.
import '@semaphore-partners/sn-solid-components/ui/tokens.css';
import '@semaphore-partners/sn-solid-components/ui/Button.css';`,
      },
      {
        p: 'The styled and unstyled entries export the same component, not two copies, so a context made by one is found by the other.',
      },
    ],
  },
  {
    id: 'theme',
    title: 'Light and dark',
    blocks: [
      {
        p: 'The tokens are CSS custom properties named `--ds-*`. They are light by default and dark under `data-theme="dark"`. Put the attribute on the root element, not on a wrapper: dialogs, menus and tooltips are drawn at the end of the body, outside anything nested deeper.',
      },
      {
        code: `document.documentElement.dataset.theme = 'dark';`,
      },
      {
        p: 'The values are fixed: ServiceNow resolved them from Horizon\'s default theme. They do not read an instance\'s `--now-*` properties, so a custom instance theme is not followed. Override the `--ds-*` properties to change them.',
      },
    ],
  },
  {
    id: 'shadow',
    title: 'Inside a shadow root',
    blocks: [
      {
        p: 'A Seismic component renders in a shadow root, and two things have to follow it there. The stylesheets must be in the shadow root, because a stylesheet in the document does not style what is inside one. The popups must be too: left in `document.body` they are outside those stylesheets, and a trigger\'s ARIA references cannot reach them.',
      },
      {
        p: 'Import the components from `/ui/adopted`. They are the same components, each carrying its stylesheets as text, and each adds them to the root it is drawn in: the shadow root here, the document on an ordinary page. A stylesheet is built once and shared by every root that takes it, and a root takes it once however many components ask. Then wrap the app in `PortalMountProvider` with an element in the shadow root:',
      },
      {
        code: `import { render } from '@solidjs/web';
import { Dialog, DialogContent, DialogTrigger } from '@semaphore-partners/sn-solid-components/ui/adopted/Dialog';
import { PortalMountProvider } from '@semaphore-partners/sn-solid-components/ui/unstyled';

const app = document.createElement('div');
const popups = document.createElement('div');
shadowRoot.append(app, popups);

render(() => (
  <PortalMountProvider mount={popups}>
    <App />
  </PortalMountProvider>
), app);`,
      },
      {
        p: 'Nothing else is needed, from any bundler. The stylesheets are in the `ui` cascade layer, so a rule of your own that is in no layer wins over them wherever it says something different. `tokens.css` declares the `--ds-*` properties on `:host` as well as `:root`. Where a browser cannot construct a stylesheet, a `<style>` element is added to the root instead.',
      },
      {
        p: 'To hold the stylesheets yourself, to cut them down in your build or to add one before anything is drawn, import the components from `/ui/unstyled`, which have the same class names and import no stylesheet, and add the stylesheets to the shadow root as text. The styled entry of a component, `ui/Dialog.js` say, is only its unstyled one plus the stylesheets it needs, so its imports are the list:',
      },
      {
        code: `import tokens from '@semaphore-partners/sn-solid-components/ui/tokens.css?inline';
import dialog from '@semaphore-partners/sn-solid-components/ui/Dialog.css?inline';
import overlay from '@semaphore-partners/sn-solid-components/ui/Overlay.css?inline';

const style = document.createElement('style');
style.textContent = tokens + dialog + overlay;
shadowRoot.prepend(style);`,
      },
      {
        p: 'Or name them and let the library add them: `adoptSheets(shadowRoot, [tokens, Dialog, Overlay])`, with `adoptSheets` from `/ui/adopted` and the stylesheets from `/ui/adopted/sheets`.',
      },
      {
        p: '`?inline` is Vite\'s way to import a stylesheet as text; other bundlers have their own. For dark, put `data-theme="dark"` on the host element. One thing is lost: while a dialog is open, the rest of the page is not hidden from a screen reader, because the dialog cannot mark what is outside its shadow root.',
      },
    ],
  },
  {
    id: 'instance',
    title: 'Connect to an instance',
    blocks: [
      {
        p: '`NowForm`, `NowList`, `createGlideForm` and `createGlideList` call an instance through the ui-sdk. On a page the instance serves, they need nothing: requests go to the page\'s own origin with the session\'s token.',
      },
      {
        p: 'Anywhere else, wrap the app in `NowInstanceProvider` and say where the instance is and how to sign requests:',
      },
      {
        code: `import { NowInstanceProvider } from '@semaphore-partners/sn-solid-components/ui/unstyled';

<NowInstanceProvider
  instance={{
    baseUrl: 'https://acme.service-now.com',
    getAuthHeaders: () => ({ Authorization: \`Bearer \${token()}\` }),
  }}
>
  <App />
</NowInstanceProvider>`,
      },
      {
        p: 'The options are the ui-sdk\'s `InstanceOptions`. They also take an `httpClient`, for an app that sends its requests through a client of its own. A browser on another origin needs the instance to allow it by CORS. The provider has no entry of its own: import it from `/ui/unstyled`, which loads no stylesheet, or from `/ui`.',
      },
    ],
  },
  {
    id: 'data',
    title: 'Loading without the components',
    blocks: [
      {
        p: 'The two data primitives load what `NowForm` and `NowList` load, for a screen you draw yourself. Each returns the read itself, an async memo, so there are no `loading` and `error` flags to carry: Solid\'s own tools apply.',
      },
      {
        code: `import { createGlideForm, createGlideList } from '@semaphore-partners/sn-solid-components/ui';
import { createSignal, For, isPending, Loading, Errored, refresh } from 'solid-js';

const form = createGlideForm(() => ({ table: 'incident', sysId: props.sysId }));

const [offset, setOffset] = createSignal(0);
const list = createGlideList(() => ({ table: 'incident', query: 'active=true', limit: 20, offset: offset() }));

<Errored fallback={(error) => <p>Couldn't load: {String(error())}</p>}>
  <Loading fallback="Loading…">
    <h1>{form().data.short_description}</h1>
    <ul class={{ stale: isPending(() => list()) }}>
      <For each={list().records}>{(record) => <li>{record.fields.number.displayValue}</li>}</For>
    </ul>
    <button onClick={() => setOffset(offset() + 20)}>Next</button>
    <button onClick={() => refresh(list)}>Refresh</button>
  </Loading>
</Errored>`,
      },
      {
        list: [
          'The request is a function. It is read inside the memo, so the form follows a `sysId` that changes, and the list follows its `offset`.',
          'Reading `form()` or `list()` waits under `<Loading>` the first time, and a failed load reaches `<Errored>`.',
          'After its first page a list holds nothing back: your controls move at once, the rows shown stay until the new ones arrive, and `isPending(() => list())` is true meanwhile.',
          '`refresh(list)` asks the instance again.',
          'To write with no form on the page, `createGlideSubmit` saves a record and `createGlideDelete` deletes one; each has a `status()` and an `error()`. `createGlideActions` reads a record\'s UI actions the way `createGlideForm` reads its form.',
        ],
      },
    ],
  },
  {
    id: 'from-react',
    title: 'Coming from ui-react',
    blocks: [
      {
        p: 'The names and the markup are ServiceNow\'s. The props follow Solid and Kobalte where those differ from React and Radix:',
      },
      {
        list: [
          '`class`, not `className`. It takes a string, a list or an object, so there is no `cx` helper.',
          '`onChange` for "the value changed", where Radix has `onValueChange`, `onCheckedChange` and `onPressedChange`.',
          '`as`, not `asChild`: `<DialogTrigger as={Button}>`.',
          '`placement` and `gutter` on a popover, menu or tooltip\'s root, where Radix has `side` and `sideOffset` on its content.',
          '`Select` takes its choices as `options`, not as `SelectItem` children. An entry with its own `options` is a group.',
          '`multiple` on `Accordion`, where Radix has `type="multiple"`.',
          'No `TooltipProvider`. Tooltips share their delay without one.',
          'Hooks are `create…` primitives that take a function and return the async read: `createGlideForm`, not `useGlideForm`.',
          '`useFormActions`, `useFormDirty` and `useInstanceOptions` return accessors. Call the result to read it.',
        ],
      },
      {
        p: 'Not here, because the ui-sdk does not cover them yet: related lists, UI policies and the activity stream.',
      },
    ],
  },
];
