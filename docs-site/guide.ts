/*
 * The written half of the Seismic page: how to install the library, host it in
 * a workspace component or on a UI Page, and the patterns that differ from
 * what a React or plain-Solid developer would guess. Text marks code with backticks.
 */

export type Block =
  | { p: string }
  | { code: string }
  | { list: string[] }
  /** A comparison. Each row starts with what it compares. */
  | { table: { head: string[]; rows: string[][] } }
  | { chart: Chart };

/** One measure, as bars from a shared zero. Bars come in groups that share what they draw. */
export interface Chart {
  title: string;
  /** What a bar's number is, said once under the title. */
  unit: string;
  /** The unit written after each number: `ms`, `kB`. */
  suffix: string;
  groups: { label: string; bars: ChartBar[] }[];
}

export interface ChartBar {
  /** Colour says which framework: Semaphore's library is Solid, ServiceNow's is React. */
  series: 'solid' | 'react';
  name: string;
  value: number;
}

import { measured, which } from './which';

export interface GuideSection {
  id: string;
  title: string;
  blocks: Block[];
}

export const guide: GuideSection[] = [
  which,
  measured,
  {
    id: 'install',
    title: 'Install',
    blocks: [
      {
        p: '`sn-solid-components` needs Solid 2 and its web renderer, and nothing else. On Solid 1.9, see Using Solid 1 below.',
      },
      {
        code: `pnpm add @semaphore-partners/sn-solid-components solid-js @solidjs/web`,
      },
      {
        p: 'The wrappers name `now-button` and the rest by tag and never register them. A UI Page gets them from the instance; a workspace component installs the ones it uses.',
      },
    ],
  },
  {
    id: 'cli',
    title: 'Get the ServiceNow CLI',
    blocks: [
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
    ],
  },
  {
    id: 'workspace',
    title: 'Build a workspace component',
    blocks: [
      {
        p: 'The CLI builds with ServiceNow\'s own renderer, so a Solid app goes in as two layers: a thin shell registered with `createCustomElement`, and inside it a custom element that mounts Solid. Vite compiles the Solid layer into one file the shell imports.',
      },
      {
        p: 'The starter already has every piece below.',
      },
      {
        p: 'Install `sn-solid-components`, Solid, and Vite with Solid\'s plugin:',
      },
      {
        code: `npm install @semaphore-partners/sn-solid-components solid-js @solidjs/web
npm install --save-dev vite @solidjs/vite-plugin typescript@5`,
      },
      {
        p: 'Install the ServiceNow package for each element the app renders. A workspace loads only the elements a component declares:',
      },
      {
        code: `npm install @servicenow/now-button @servicenow/now-input`,
      },
      {
        p: 'Write the app as any Solid 2 component. This one, `src/incident-card/app/App.tsx`, loads an incident and adds a work note:',
      },
      {
        code: `import {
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
}`,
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
        p: '`defineElement` registers the inner element. The second argument names each input and its starting value, and the component receives them as props.',
      },
      {
        code: `// src/incident-card/app/index.tsx
import { defineElement } from '@semaphore-partners/sn-solid-components';
import App from './App';

defineElement('incident-card-app', { sysId: '' }, App);`,
      },
      {
        p: 'Each input is a property (`sysId`) and a kebab-case attribute (`sys-id`). An attribute is text, read by the type of the starting value: a number is parsed, a boolean is true when present, an object is parsed as JSON. To pass an object as it is, set the property.',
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
        p: 'jsdom does not register the ServiceNow elements, so check what the app draws on an instance.',
      },
    ],
  },
  {
    id: 'setup',
    title: 'Set up a UI Page',
    blocks: [
      {
        p: 'The wrappers also run on a ServiceNow SDK UI Page, SDK 4 or newer: an HTML entry, a Solid entry module, a build step that compiles JSX, and a Fluent record that publishes it.',
      },
      { p: 'The HTML entry loads ServiceNow\'s globals, then your module:' },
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
        code: `import { render } from '@solidjs/web';
import App from './app';

render(() => <App />, document.getElementById('root')!);`,
      },
      {
        p: 'The SDK builds client code with Rollup in `now.prebuild.mjs`. Compile JSX there with Solid\'s Babel plugin, ahead of ServiceNow\'s plugins:',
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
      { p: 'Point TypeScript at Solid\'s JSX types in the client `tsconfig.json`:' },
      {
        code: `{
  "compilerOptions": {
    "jsx": "preserve",
    "jsxImportSource": "@solidjs/web",
    "moduleResolution": "bundler"
  }
}`,
      },
      { p: 'Then publish the page with a Fluent record:' },
      {
        code: `import '@servicenow/sdk/global';
import { UiPage } from '@servicenow/sdk/core';
import page from '../../client/index.html';

UiPage({
  $id: Now.ID['incident-workbench'],
  endpoint: 'x_acme_app_workbench.do',
  html: page,
  direct: true,
});`,
      },
    ],
  },
  {
    id: 'handlers',
    title: 'Handlers and events',
    blocks: [
      {
        p: 'ServiceNow\'s components announce changes with events named like `NOW_BUTTON#CLICKED`. Each wrapper gives those a prop (`onClicked`, `onValueSet`) and calls your handler with the payload first and the event second.',
      },
      {
        code: `<Input
  label="Short description"
  onValueSet={({ value }) => setTitle(value)}
/>

<Button
  label="Save"
  variant="primary"
  onClicked={(payload, event) => {
    event.stopPropagation(); // the CustomEvent is still there when you need it
    save();
  }}
/>`,
      },
      {
        p: 'ServiceNow\'s React library passes the event, and you read `event.detail.payload`. That is the one difference in the API.',
      },
      {
        p: 'A handler can change at any time; the listener is not re-attached.',
      },
    ],
  },
  {
    id: 'values',
    title: 'Who owns a field\'s value',
    blocks: [
      {
        p: 'A field shows what you pass in `value`. When the user types, `onValueSet` tells you, and the field waits for the new value. Keep it in a signal:',
      },
      {
        code: `const [title, setTitle] = createSignal('');

<Input label="Short description" value={title()}
  onValueSet={({ value }) => setTitle(value)} />`,
      },
      {
        p: 'To read the value only on submit, add `manageValue` and the component keeps its own state. The same goes for `manageSelectedItem`, `manageChecked` and `manageOpened`.',
      },
      {
        code: `<Input label="Short description" value="Printer offline" manageValue />`,
      },
    ],
  },
  {
    id: 'records',
    title: 'Records and forms',
    blocks: [
      {
        p: '`RecordProvider` loads one record and shares it with everything inside. Change `sysId` and it loads the other record:',
      },
      {
        code: `<RecordProvider table="incident" sysId={sysId()}>
  <FormActionBar />
  <FormColumnLayout />
  <ActivityStream />
  <Attachments />
</RecordProvider>`,
      },
      {
        p: 'Your own components read the record with `useRecord()`. Read its properties in JSX or an effect, and only what you read updates:',
      },
      {
        code: `function SaveHint() {
  const record = useRecord();
  return (
    <Show when={record.form.state.isDirty}>
      <Alert status="info" content="This record has unsaved changes." />
    </Show>
  );
}`,
      },
      {
        p: 'Records need an instance, so their entries below show usage only.',
      },
    ],
  },
  {
    id: 'solid-rules',
    title: 'Solid habits that matter here',
    blocks: [
      {
        list: [
          'Do not destructure `props`. Read `props.label` where it is used, or the value stops updating.',
          'A component function runs once. Put changing values in signals and read them in JSX.',
          'Pass objects and arrays (`items`, `configAria`) as stable references. A new array on every read makes the component re-render its list.',
          'Load data in a memo that returns a promise, and read it under `<Loading>`. Solid waits for it; there is no loading flag to keep.',
          'Write to the instance in an `action`, and call `refresh` on the reads it changed.',
          'In tests, call `flush()` from `solid-js` after a write or a dispatched event, before asserting. Solid 2 batches writes.',
        ],
      },
    ],
  },
  {
    id: 'from-react',
    title: 'Coming from the React library',
    blocks: [
      {
        p: 'Component, prop and handler names match `@servicenow/react-components`. Most of a migration is changing the import and deleting React plumbing.',
      },
      {
        list: [
          '`useState` becomes `createSignal`; read the value by calling it.',
          '`useCallback` and `useMemo` go away. Handlers are plain functions.',
          '`useEffect` becomes `createEffect`, in Solid 2\'s two-part form: what to watch, then what to do.',
          'A `useEffect` that fetches into state becomes a memo that returns the promise. `<Suspense>` is `<Loading>`, and an error boundary is `<Errored>`.',
          'Handlers take the payload first, not the event.',
        ],
      },
    ],
  },
  {
    id: 'solid-1',
    title: 'Using Solid 1',
    blocks: [
      {
        p: 'Apps on Solid 1.9 use the 0.1 line: the same components, props and handlers, with fixes but no new features.',
      },
      { code: `pnpm add @semaphore-partners/sn-solid-components@solid-1 solid-js` },
      {
        p: 'The setup differs here:',
      },
      {
        list: [
          'Solid 1 has no `@solidjs/web` package. Import `render` from `solid-js/web`.',
          'In `now.prebuild.mjs`, compile JSX with the `babel-preset-solid` preset in place of the `@solidjs/babel-plugin` plugin: `presets: [\'babel-preset-solid\', \'@babel/preset-typescript\']`.',
          'In the client `tsconfig.json`, set `jsxImportSource` to `solid-js`.',
          '`createEffect` takes one function that both reads and acts.',
          'In a workspace component, the Vite plugin is `vite-plugin-solid`. `defineElement` is not in the 0.1 line; register the inner element with `solid-element`.',
          'Async reads, `action`, `<Loading>` and `<Errored>` are Solid 2. In Solid 1 use `createResource`, `<Suspense>` and `<ErrorBoundary>`.',
        ],
      },
      {
        code: `import { render } from 'solid-js/web';
import App from './app';

render(() => <App />, document.getElementById('root')!);`,
      },
      {
        p: 'To move to Solid 2, install `sn-solid-components` without the `@solid-1` tag. Your use of the components does not change.',
      },
    ],
  },
];
