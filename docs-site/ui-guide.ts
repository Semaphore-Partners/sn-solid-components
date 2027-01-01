/*
 * The written half of the /ui page: how to import and theme these components,
 * how they reach an instance, and where they differ from the React package
 * they mirror. Text marks code with backticks.
 */
import type { GuideSection } from './guide';
import { measured, which } from './which';
import { setup } from './setup';

export const guide: GuideSection[] = [
  which,
  measured,
  {
    id: 'install',
    title: 'Install and import',
    blocks: [
      {
        code: `pnpm add @semaphore-partners/sn-solid-components solid-js @solidjs/web`,
      },
      {
        p: 'Import each component from its own entry, which brings its stylesheet and the design tokens:',
      },
      {
        code: `import { Button } from '@semaphore-partners/sn-solid-components/ui/Button';
import { NowForm } from '@semaphore-partners/sn-solid-components/ui/NowForm';`,
      },
      {
        p: 'The barrel is shorter to write and loads every component\'s stylesheet, about 70 kB minified. The script is the same size either way.',
      },
      {
        code: `import { Button, NowForm } from '@semaphore-partners/sn-solid-components/ui';`,
      },
      {
        p: 'The bundler must compile Solid and accept a CSS import from a package. Vite with `@solidjs/vite-plugin` does both.',
      },
    ],
  },
  ...setup('ui'),
  {
    id: 'unstyled',
    title: 'Styled and unstyled',
    blocks: [
      {
        p: 'Every component has an unstyled entry: the same markup and `ds-*` classes, no stylesheet. Style the classes yourself, or load ServiceNow\'s stylesheets when you choose.',
      },
      {
        code: `import { Button } from '@semaphore-partners/sn-solid-components/ui/unstyled/Button';

// The stylesheets are exported too, should you want to choose when they load.
import '@semaphore-partners/sn-solid-components/ui/tokens.css';
import '@semaphore-partners/sn-solid-components/ui/Button.css';`,
      },
      {
        p: 'Both entries export the same component, so a context made by one is found by the other.',
      },
    ],
  },
  {
    id: 'theme',
    title: 'Light and dark',
    blocks: [
      {
        p: 'The tokens are `--ds-*` custom properties: light by default, dark under `data-theme="dark"`. Set it on the root element, because dialogs, menus and tooltips are drawn at the end of the body.',
      },
      {
        code: `document.documentElement.dataset.theme = 'dark';`,
      },
      {
        p: 'The values are Horizon\'s default theme and do not follow an instance\'s `--now-*` properties. Override `--ds-*` to change them.',
      },
    ],
  },
  {
    id: 'shadow',
    title: 'Inside a shadow root',
    blocks: [
      {
        p: 'A Seismic component renders in a shadow root. The stylesheets and the popups both have to be inside it: a document stylesheet does not reach in, and a trigger\'s ARIA references do not reach out.',
      },
      {
        p: 'Import from `/ui/adopted`. Each component adds its stylesheets to whichever root it is drawn in, once per root. Then give `PortalMountProvider` an element in the shadow root for the popups:',
      },
      {
        code: `import { render } from '@solidjs/web';
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from '@semaphore-partners/sn-solid-components/ui/adopted/Dialog';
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
        list: [
          'The stylesheets are in the `ui` cascade layer, so any rule of yours outside a layer wins.',
          'For dark, put `data-theme="dark"` on the host element.',
          'While a dialog is open, the page outside the shadow root is not hidden from a screen reader.',
        ],
      },
      {
        p: 'To hold the stylesheets yourself, import the components from `/ui/unstyled` and add the stylesheets as text. A styled entry such as `ui/Dialog.js` imports exactly the stylesheets it needs, so its imports are the list:',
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
        p: 'Or let `sn-solid-components` add them: `adoptSheets(shadowRoot, [tokens, Dialog, Overlay])`, with `adoptSheets` from `/ui/adopted` and the stylesheets from `/ui/adopted/sheets`. `?inline` is Vite\'s way to import a stylesheet as text.',
      },
    ],
  },
  {
    id: 'instance',
    title: 'Connect to an instance',
    blocks: [
      {
        p: 'On a page the instance serves, `NowForm`, `NowList` and the data primitives need nothing. Anywhere else, say where the instance is and how to sign requests:',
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
        p: 'The options are the ui-sdk\'s `InstanceOptions`, which also take an `httpClient` of your own. From another origin, the instance must allow the browser by CORS. The provider has no entry of its own: import it from `/ui/unstyled` or `/ui`.',
      },
    ],
  },
  {
    id: 'data',
    title: 'Loading without the components',
    blocks: [
      {
        p: 'The data primitives load what `NowForm` and `NowList` load, for a screen you draw yourself. Each returns an async memo, so there are no `loading` and `error` flags to carry.',
      },
      {
        code: `import { createGlideForm, createGlideList } from '@semaphore-partners/sn-solid-components/ui';
import { createSignal, For, isPending, Loading, Errored, refresh } from 'solid-js';

const form = createGlideForm(() => ({ table: 'incident', sysId: props.sysId }));

const [offset, setOffset] = createSignal(0);
const list = createGlideList(() => ({
  table: 'incident',
  query: 'active=true',
  limit: 20,
  offset: offset(),
}));

<Errored fallback={(error) => <p>Couldn't load: {String(error())}</p>}>
  <Loading fallback="Loading…">
    <h1>{form().data.short_description}</h1>
    <ul class={{ stale: isPending(() => list()) }}>
      <For each={list().records}>
        {(record) => <li>{record.fields.number.displayValue}</li>}
      </For>
    </ul>
    <button onClick={() => setOffset(offset() + 20)}>Next</button>
    <button onClick={() => refresh(list)}>Refresh</button>
  </Loading>
</Errored>`,
      },
      {
        list: [
          'The request is a function read inside the memo, so the form follows `sysId` and the list follows `offset`.',
          'The first read waits under `<Loading>`; a failed one reaches `<Errored>`.',
          'After the first page, the rows shown stay until the new ones arrive, and `isPending(() => list())` is true meanwhile.',
          '`refresh(list)` asks the instance again.',
          '`createGlideSubmit` and `createGlideDelete` write with no form on the page. `createGlideActions` reads a record\'s UI actions.',
        ],
      },
    ],
  },
  {
    id: 'from-react',
    title: 'Coming from ui-react',
    blocks: [
      {
        p: 'Names and markup are ServiceNow\'s. Props follow Solid and Kobalte where those differ from React and Radix:',
      },
      {
        table: {
          head: ['', 'ui-react', 'Here'],
          rows: [
            ['Class', '`className`, `cx`', '`class`: a string, a list or an object'],
            ['Value changed', '`onValueChange`, `onCheckedChange`, `onPressedChange`', '`onChange`'],
            ['Render as', '`asChild`', '`as`: `<DialogTrigger as={Button}>`'],
            ['Popup side', '`side` and `sideOffset` on the content', '`placement` and `gutter` on the root'],
            ['Select choices', '`SelectItem` children', '`options`; an entry with its own `options` is a group'],
            ['Accordion', '`type="multiple"`', '`multiple`'],
            ['Tooltips', '`TooltipProvider`', 'No provider'],
            ['Data', '`useGlideForm`', '`createGlideForm`: takes a function, returns the async read'],
            ['Hook results', '`useFormDirty`, `useFormActions` and `useInstanceOptions` return values', 'They return accessors: call the result to read it'],
          ],
        },
      },
    ],
  },
];
