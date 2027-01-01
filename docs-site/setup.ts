/*
 * Where an app runs on an instance: a workspace component, or a UI Page in a
 * ServiceNow SDK app. Both pages carry these sections. The steps are the same
 * for either set of components; the example app, what gets installed and what
 * the shell declares differ, and `kind` picks those.
 */
import type { Block, GuideSection } from './guide';

export type Kind = 'ui' | 'seismic';

/** The blocks for one page, out of a list that may hold blocks for either. */
const only = (kind: Kind, blocks: (Block | { [K in Kind]?: Block[] })[]): Block[] =>
  blocks.flatMap((block) => ('ui' in block || 'seismic' in block ? (block[kind] ?? []) : [block as Block]));

const SEISMIC_APP = `import {
  action,
  createMemo,
  createOptimistic,
  createSignal,
  Errored,
  Loading,
  refresh,
  Show,
} from 'solid-js';
import { Button, Input } from '@semaphore-partners/sn-solid-components';
import { addWorkNote, getIncident } from './incident';

export default function App(props: { sysId: string }) {
  return (
    <Show when={props.sysId} fallback={<p>Choose an incident for this card.</p>}>
      <Errored fallback={(error) => <p>Could not load the incident: {String(error())}</p>}>
        <Loading fallback={<p>Loading…</p>}>
          <IncidentNote sysId={props.sysId} />
        </Loading>
      </Errored>
    </Show>
  );
}

function IncidentNote(props: { sysId: string }) {
  // A memo that returns a promise is an async read. It asks again when sysId
  // changes, and the <Loading> above covers the first wait.
  const incident = createMemo(() => getIncident(props.sysId));

  const [note, setNote] = createSignal('');
  // True from the click until the action settles, then false again by itself.
  const [saving, setSaving] = createOptimistic(false);

  const [problem, setProblem] = createSignal('');

  const addNote = action(function* (text: string) {
    setSaving(true);
    setProblem('');
    try {
      yield addWorkNote(props.sysId, text);
    } catch (error) {
      setProblem(\`The note was not added: \${String(error)}\`);
      return;
    }
    setNote('');
    refresh(incident); // show what the instance now holds
  });

  return (
    <>
      <h2>
        {incident().number}: {incident().short_description}
      </h2>
      <p>Updated {incident().sys_updated_on}</p>
      <Input label="Work note" value={note()} onValueSet={({ value }) => setNote(value)} />
      <Button
        label={saving() ? 'Adding…' : 'Add note'}
        variant="primary"
        disabled={saving() || !note()}
        onClicked={() => addNote(note())}
      />
      <Show when={problem()}>
        <p role="alert">{problem()}</p>
      </Show>
    </>
  );
}`;

const UI_APP = `import {
  action,
  createMemo,
  createOptimistic,
  createSignal,
  Errored,
  Loading,
  refresh,
  Show,
} from 'solid-js';
import { Button } from '@semaphore-partners/sn-solid-components/ui/adopted/Button';
import { Field, Input } from '@semaphore-partners/sn-solid-components/ui/adopted/Input';
import { addWorkNote, getIncident } from './incident';

export default function App(props: { sysId: string }) {
  return (
    <Show when={props.sysId} fallback={<p>Choose an incident for this card.</p>}>
      <Errored fallback={(error) => <p>Could not load the incident: {String(error())}</p>}>
        <Loading fallback={<p>Loading…</p>}>
          <IncidentNote sysId={props.sysId} />
        </Loading>
      </Errored>
    </Show>
  );
}

function IncidentNote(props: { sysId: string }) {
  // A memo that returns a promise is an async read. It asks again when sysId
  // changes, and the <Loading> above covers the first wait.
  const incident = createMemo(() => getIncident(props.sysId));

  const [note, setNote] = createSignal('');
  // True from the click until the action settles, then false again by itself.
  const [saving, setSaving] = createOptimistic(false);

  const [problem, setProblem] = createSignal('');

  const addNote = action(function* (text: string) {
    setSaving(true);
    setProblem('');
    try {
      yield addWorkNote(props.sysId, text);
    } catch (error) {
      setProblem(\`The note was not added: \${String(error)}\`);
      return;
    }
    setNote('');
    refresh(incident); // show what the instance now holds
  });

  return (
    <>
      <h2>
        {incident().number}: {incident().short_description}
      </h2>
      <p>Updated {incident().sys_updated_on}</p>
      <Field label="Work note" for="note">
        <Input
          id="note"
          value={note()}
          onInput={(event) => setNote(event.currentTarget.value)}
        />
      </Field>
      <Button disabled={saving() || !note()} onClick={() => addNote(note())}>
        {saving() ? 'Adding…' : 'Add note'}
      </Button>
      <Show when={problem()}>
        <p role="alert">{problem()}</p>
      </Show>
    </>
  );
}`;

const cli = (kind: Kind): GuideSection => ({
  id: 'cli',
  title: 'Get the ServiceNow CLI',
  blocks: only(kind, [
    {
      p: '`now-cli` (`@servicenow/cli`) builds, previews and deploys a workspace component. Run it as a dev dependency of the project. The ServiceNow SDK, `now-sdk`, is a different tool, used here only to sign in.',
    },
    {
      p: 'The starter has the CLI, Solid and `sn-solid-components` wired together:',
    },
    {
      code: `npx degit Semaphore-Partners/sn-solid-components/starter incident-card
cd incident-card
npm install`,
    },
    {
      ui: [
        {
          p: 'The starter\'s example app is written with the Seismic wrappers. The next section swaps in the Solid components: three files change, and the rest of the project stays.',
        },
      ],
    },
    {
      p: 'Sign in once with the SDK. The starter\'s scripts expect the alias `dev`:',
    },
    {
      code: `npx now-sdk auth --add https://acme.service-now.com --type oauth --alias dev`,
    },
    {
      p: 'Two commands cover the work. `develop` proxies the paths listed in `now-cli.json` to your instance:',
    },
    {
      code: `npm run develop   # preview locally; /api calls are proxied to the instance
npm run deploy    # build the component and write it to the instance`,
    },
    {
      p: '`scripts/now-cli.mjs` passes a fresh token from the SDK login to `now-cli` as `--loginHost` and `--oAuthToken`. `scripts/snc-shim/snc` answers the `snc version` check `now-cli` makes at startup. Neither is in the CLI\'s help, so check both when you upgrade `@servicenow/cli`.',
    },
    {
      p: 'Tested with `@servicenow/cli` 30.2.0 on Node 22 and 24. Keep TypeScript on 5: the CLI\'s type checker fails with 6.',
    },
  ]),
});

const workspace = (kind: Kind): GuideSection => ({
  id: 'workspace',
  title: 'Build a workspace component',
  blocks: only(kind, [
    {
      p: 'A workspace component is how your own UI gets onto a page made in UI Builder: a card beside a record, a tab on a form, a tile on a landing page. Whoever builds the page drags it in and fills in its properties, so one component serves many pages. For an app that is a whole page of its own, build a UI Page instead.',
    },
    {
      p: 'The CLI builds with ServiceNow\'s own renderer, so a Solid app goes in as two layers: a thin shell registered with `createCustomElement`, and inside it a custom element that mounts Solid. Vite compiles the Solid layer into one file the shell imports.',
    },
    {
      p: 'The app itself is a plain Solid app. Nothing in it knows about the shell, so it also runs in a Vite page or a test.',
    },
    {
      seismic: [{ p: 'The starter already has every piece below.' }],
      ui: [{ p: 'The starter has every piece below except the three files marked as changed.' }],
    },
    {
      p: 'Install `sn-solid-components`, Solid, and Vite with Solid\'s plugin:',
    },
    {
      code: `npm install @semaphore-partners/sn-solid-components solid-js @solidjs/web
npm install --save-dev vite @solidjs/vite-plugin typescript@5`,
    },
    {
      seismic: [
        {
          p: 'Install the ServiceNow package for each element the app renders. A workspace loads only the elements a component declares:',
        },
        { code: `npm install @servicenow/now-button @servicenow/now-input` },
        {
          p: 'Write the app as any Solid 2 component. This one, `src/incident-card/app/App.tsx`, loads an incident and adds a work note:',
        },
        { code: SEISMIC_APP },
      ],
      ui: [
        {
          p: 'The Solid components draw plain HTML, so there is no ServiceNow element package to install. Remove the starter\'s two: `npm uninstall @servicenow/now-button @servicenow/now-input`.',
        },
        {
          p: 'Write the app as any Solid 2 component. This one, `src/incident-card/app/App.tsx` (changed), loads an incident and adds a work note. Import from `/ui/adopted`: the shell draws the app inside a shadow root, and these entries put each component\'s stylesheet in whichever root it is drawn in.',
        },
        { code: UI_APP },
      ],
    },
    {
      list: [
        '`incident` is an async read. `<Loading>` covers the first wait and `<Errored>` a failed request.',
        '`addNote` is an action. What follows each `yield` lands on screen as one change.',
        '`saving` is an optimistic signal: true on the click, false again when the action ends.',
        '`getIncident` and `addWorkNote` are `fetch` calls in `app/incident.ts` that throw on a failed response.',
      ],
    },
    {
      p: '`defineElement` is the adapter between the two layers. It registers a custom element that mounts the component. The second argument names each input and its starting value, and the component receives them as props.',
    },
    {
      seismic: [
        {
          code: `// src/incident-card/app/index.tsx
import { defineElement } from '@semaphore-partners/sn-solid-components';
import App from './App';

defineElement('incident-card-app', { sysId: '' }, App);`,
        },
      ],
      ui: [
        {
          code: `// src/incident-card/app/index.tsx (changed)
import { createSignal } from 'solid-js';
import { defineElement } from '@semaphore-partners/sn-solid-components';
import { PortalMountProvider } from '@semaphore-partners/sn-solid-components/ui/unstyled';
import App from './App';

defineElement('incident-card-app', { sysId: '' }, (props) => {
  // Dialogs, menus and tooltips are drawn in this element, so they stay
  // inside the shell's shadow root, where their stylesheets are.
  const [popups, setPopups] = createSignal<HTMLElement>();
  return (
    <PortalMountProvider mount={popups()}>
      <App sysId={props.sysId} />
      <div ref={setPopups} />
    </PortalMountProvider>
  );
});`,
        },
        {
          p: 'Without the provider a popup is drawn in `document.body`, outside the shadow root and without its styles. "Inside a shadow root" below has the detail.',
        },
      ],
    },
    {
      p: 'Each input is a property (`sysId`) and a kebab-case attribute (`sys-id`). An attribute is text, read by the type of the starting value: a number is parsed, a boolean is true when present, an object is parsed as JSON. To pass an object as it is, set the property.',
    },
    {
      p: 'The element works in any HTML page: `<incident-card-app sys-id="…">` in a Vite page runs the app with no shell around it.',
    },
    {
      p: 'The CLI does not compile Solid\'s JSX, so Vite builds the app into one file beside the shell:',
    },
    {
      code: `// vite.config.ts
import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  plugins: [solid()],
  build: {
    lib: {
      entry: './src/incident-card/app/index.tsx',
      formats: ['es'],
      fileName: () => 'app.js',
    },
    outDir: './src/incident-card/lib',
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});`,
    },
    {
      seismic: [
        {
          p: 'The shell is what the platform sees. It imports the ServiceNow packages, which registers their elements, then the built file:',
        },
        {
          code: `// src/incident-card/index.js
import '@servicenow/now-button';
import '@servicenow/now-input';
import { createCustomElement } from '@servicenow/ui-core';
import snabbdom from '@servicenow/ui-renderer-snabbdom';
import styles from './styles.scss';
import './lib/app.js';

const view = (state) => (
  <incident-card-app attrs={{ 'sys-id': state.properties.sysId }} />
);

createCustomElement('x-acme-incident-card', {
  renderer: { type: snabbdom },
  view,
  properties: { sysId: { default: '' } },
  styles,
});`,
        },
        {
          p: 'The app sits inside the shell\'s shadow root, where page stylesheets do not reach. Put its CSS in the shell\'s `styles`.',
        },
        {
          p: 'Declare the component in `now-ui.json`, with every element the app renders under `innerComponents`:',
        },
        {
          code: `{
  "components": {
    "x-acme-incident-card": {
      "innerComponents": ["now-button", "now-input"],
      "uiBuilder": {
        "label": "Incident card",
        "description": "Add a work note to one incident",
        "associatedTypes": ["global.core"]
      },
      "properties": [
        { "name": "sysId", "label": "Incident", "fieldType": "string" }
      ]
    }
  },
  "scopeName": "x_acme_card"
}`,
        },
      ],
      ui: [
        {
          p: 'The shell is what the platform sees. It imports the built file and hands the app its input:',
        },
        {
          code: `// src/incident-card/index.js (changed)
import { createCustomElement } from '@servicenow/ui-core';
import snabbdom from '@servicenow/ui-renderer-snabbdom';
import styles from './styles.scss';
import './lib/app.js';

const view = (state) => (
  <incident-card-app attrs={{ 'sys-id': state.properties.sysId }} />
);

createCustomElement('x-acme-incident-card', {
  renderer: { type: snabbdom },
  view,
  properties: { sysId: { default: '' } },
  styles,
});`,
        },
        {
          p: 'The components bring their own stylesheets. CSS of your own goes in the shell\'s `styles`, because page stylesheets do not reach into the shadow root.',
        },
        {
          p: 'Declare the component in `now-ui.json`. There are no ServiceNow elements inside it, so take out the starter\'s `innerComponents`:',
        },
        {
          code: `{
  "components": {
    "x-acme-incident-card": {
      "uiBuilder": {
        "label": "Incident card",
        "description": "Add a work note to one incident",
        "associatedTypes": ["global.core"]
      },
      "properties": [
        { "name": "sysId", "label": "Incident", "fieldType": "string" }
      ]
    }
  },
  "scopeName": "x_acme_card"
}`,
        },
      ],
    },
    {
      p: 'The tag and the scope carry the instance\'s vendor code, `acme` here; yours is the system property `glide.appcreator.company.code`. An instance refuses a tag that does not start with `x-<code>-` or `<code>-`. The local preview does not check.',
    },
    {
      p: 'Build the app before the CLI runs, so the shell imports a current `lib/app.js`:',
    },
    {
      code: `"scripts": {
  "develop": "vite build && node scripts/now-cli.mjs dev develop --open",
  "deploy": "vite build && node scripts/now-cli.mjs dev deploy"
}`,
    },
    {
      p: 'After a deploy, the component is in UI Builder under its label. Add it to a page and bind `sysId` to the record.',
    },
    {
      seismic: [
        { p: 'jsdom does not register the ServiceNow elements, so check what the app draws on an instance.' },
      ],
    },
  ]),
});

const properties = (): GuideSection => ({
  id: 'properties',
  title: 'Pass values in from UI Builder',
  blocks: [
    {
      p: 'Everything the app needs from the page around it comes in as a property: which record, which table, whether it is read-only, a list of fields to show. The page\'s builder sets each one in UI Builder, as a fixed value or bound to the page\'s data, and the app follows every change.',
    },
    {
      p: 'A property is declared in three places, once for each layer it passes through:',
    },
    {
      table: {
        head: ['Where', 'What it is for'],
        rows: [
          ['properties in now-ui.json', 'What UI Builder shows: the label, the kind of editor and the default.'],
          ['properties in the shell', 'What the shell accepts, with its default and its type. The shell passes it on in `view`.'],
          ['The second argument of defineElement', 'What the Solid app receives as props, with each starting value.'],
        ],
      },
    },
    {
      p: 'The name is the same in the first two. Here the card gains a table, a read-only switch and a list of fields. In `now-ui.json`, `fieldType` picks the editor: `string`, `boolean`, `choice` (with its options in `typeMetadata.choices`) or `json`.',
    },
    {
      code: `"properties": [
  { "name": "sysId", "label": "Record", "fieldType": "string" },
  { "name": "table", "label": "Table", "fieldType": "string", "defaultValue": "incident" },
  { "name": "readOnly", "label": "Read only", "fieldType": "boolean", "defaultValue": false },
  { "name": "fields", "label": "Fields", "fieldType": "json", "defaultValue": "[]" }
]`,
    },
    {
      p: 'In the shell, give anything that is not text a `schema`, so a value that arrives as an attribute is parsed. Pass text on as attributes and everything else as properties: `attrs` sets attributes, `props` sets properties, and a property carries an object or an array as it is.',
    },
    {
      code: `// src/incident-card/index.js
const view = ({ properties }) => (
  <incident-card-app
    attrs={{ 'sys-id': properties.sysId, table: properties.table }}
    props={{ readOnly: properties.readOnly, fields: properties.fields }}
  />
);

createCustomElement('x-acme-incident-card', {
  renderer: { type: snabbdom },
  view,
  properties: {
    sysId: { default: '' },
    table: { default: 'incident' },
    readOnly: { default: false, schema: { type: 'boolean' } },
    fields: { default: [], schema: { type: 'array', items: { type: 'string' } } },
  },
  styles,
});`,
    },
    {
      p: 'Name the same inputs in `defineElement`. The starting values also give the props their types:',
    },
    {
      code: `// src/incident-card/app/index.tsx
defineElement(
  'incident-card-app',
  { sysId: '', table: 'incident', readOnly: false, fields: [] as string[] },
  App,
);`,
    },
    {
      code: `// src/incident-card/app/App.tsx
export default function App(props: {
  sysId: string;
  table: string;
  readOnly: boolean;
  fields: string[];
}) {
  return (
    <Show when={!props.readOnly} fallback={<Summary table={props.table} sysId={props.sysId} />}>
      <Editor table={props.table} sysId={props.sysId} fields={props.fields} />
    </Show>
  );
}`,
    },
    {
      list: [
        'Read a prop where it is used, as `props.table`. Destructuring `props` reads each value once, and the app stops following changes.',
        'A new value from UI Builder re-runs the shell\'s `view`, which sets the attribute or property again. Only the parts of the app that read that prop update.',
        'The same route carries anything only the shell can reach. A value a Seismic effect or action handler puts in the shell\'s state goes to the app through `props`, like a property.',
      ],
    },
    {
      p: 'To try values without an instance, set them on the shell in `example/element.js`, which the local preview loads:',
    },
    {
      code: `el.innerHTML = \`
  <x-acme-incident-card sys-id="…" read-only fields='["number","state"]'></x-acme-incident-card>
\`;`,
    },
  ],
});

const uiPage = (kind: Kind): GuideSection => ({
  id: 'setup',
  title: 'Build a UI Page with now-sdk',
  blocks: only(kind, [
    {
      seismic: [
        {
          p: 'The wrappers also run on a UI Page in a ServiceNow SDK app, SDK 4 or newer. A UI Page is a whole page at its own address, for an app that is not a part of someone else\'s page.',
        },
      ],
      ui: [
        {
          p: 'A UI Page is a whole page at its own address, such as `x_acme_workbench_home.do`: the place for an app that is not a part of someone else\'s page. In a ServiceNow SDK app (`now-sdk`, SDK 4 or newer) it is an HTML entry, a Solid entry module, a build step that compiles JSX, and a Fluent record that publishes it.',
        },
        {
          p: 'The page is an ordinary document, so import each component from its own entry under `/ui`, not `/ui/adopted`. The instance serves the page, so `NowForm`, `NowList` and the data primitives reach it with nothing to set up.',
        },
      ],
    },
    {
      p: 'Start from an SDK project whose `now.prebuild.mjs` builds the client code with Rollup, and add Solid and its compiler:',
    },
    {
      code: `npm install @semaphore-partners/sn-solid-components solid-js @solidjs/web
npm install --save-dev @rollup/plugin-babel @solidjs/babel-plugin @babel/preset-typescript`,
    },
    { p: 'The HTML entry, `src/client/index.html`, loads ServiceNow\'s globals, then your module:' },
    {
      code: `<html>
  <head>
    <title>Incident workbench</title>
    <sdk:now-ux-globals></sdk:now-ux-globals>
    <script src="./main.tsx" type="module"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`,
    },
    { p: 'The entry module mounts the app. In Solid 2, `render` comes from `@solidjs/web`:' },
    {
      code: `// src/client/main.tsx
import { render } from '@solidjs/web';
import App from './app';

render(() => <App />, document.getElementById('root')!);`,
    },
    {
      ui: [
        { p: 'The app is a plain Solid component:' },
        {
          code: `// src/client/app.tsx
import { Button } from '@semaphore-partners/sn-solid-components/ui/Button';
import { NowList } from '@semaphore-partners/sn-solid-components/ui/NowList';

export default function App() {
  return (
    <main>
      <h1>Open incidents</h1>
      <NowList table="incident" query="active=true" />
      <Button onClick={() => location.reload()}>Reload</Button>
    </main>
  );
}`,
        },
        {
          p: 'A UI Page has no properties. What it needs from outside comes in its address: `new URLSearchParams(location.search).get(\'sysparm_sys_id\')`.',
        },
      ],
    },
    {
      p: 'Compile JSX in `now.prebuild.mjs` with Solid\'s Babel plugin, ahead of ServiceNow\'s plugins:',
    },
    {
      code: `import babel from '@rollup/plugin-babel';

// inside the rollup({ plugins: [...] }) call
babel({
  extensions: ['.js', '.jsx', '.ts', '.tsx'],
  babelHelpers: 'bundled',
  plugins: ['@solidjs/babel-plugin'],
  presets: ['@babel/preset-typescript'],
}),
servicenowFrontEndPlugins({ scope: config.scope, rootDir: clientDir, registerExplicitId }),`,
    },
    {
      ui: [
        {
          p: 'ServiceNow\'s plugins take the components\' CSS imports as they are: the stylesheets are built into the page\'s script, with nothing to configure.',
        },
      ],
    },
    { p: 'Point TypeScript at Solid\'s JSX types in `src/client/tsconfig.json`:' },
    {
      code: `{
  "compilerOptions": {
    "jsx": "preserve",
    "jsxImportSource": "@solidjs/web",
    "moduleResolution": "bundler"
  }
}`,
    },
    { p: 'Publish the page with a Fluent record, in a folder of its own:' },
    {
      code: `// src/fluent/ui-pages/incident-workbench/ui-page.now.ts
import '@servicenow/sdk/global';
import { UiPage } from '@servicenow/sdk/core';
import page from '../../../client/index.html';

UiPage({
  $id: Now.ID['incident-workbench'],
  endpoint: 'x_acme_workbench_home.do',
  html: page,
  direct: true,
});`,
    },
    { p: 'Build, then install on the instance. Name the login every time, so the app cannot go to another instance by default:' },
    {
      code: `npx now-sdk build
npx now-sdk install --auth dev`,
    },
  ]),
});

/** The hosting sections for one page, in reading order. */
export const setup = (kind: Kind): GuideSection[] => [cli(kind), workspace(kind), properties(), uiPage(kind)];
