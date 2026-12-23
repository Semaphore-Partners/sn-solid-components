/*
 * The written half of the docs site: how to install the library, host it in a
 * workspace component or on a UI Page, and the handful of patterns that differ from what a
 * React or plain-Solid developer would guess. Text marks code with backticks.
 */

export type Block = { p: string } | { code: string } | { list: string[] };

import { which } from './which';

export interface GuideSection {
  id: string;
  title: string;
  blocks: Block[];
}

export const guide: GuideSection[] = [
  which,
  {
    id: 'install',
    title: 'Install',
    blocks: [
      {
        p: 'The library has no runtime dependencies of its own. It needs Solid 2 and its web renderer, which your app installs.',
      },
      {
        code: `pnpm add @semaphore-partners/sn-solid-components solid-js @solidjs/web`,
      },
      {
        p: 'This is the Solid 2 line. For an app still on Solid 1.9, see Using Solid 1 at the end of this guide.',
      },
      {
        p: 'The library refers to `now-button`, `now-input` and the rest by tag name and never registers them. On a UI Page the instance supplies them when the page loads. In a workspace component you install the ones you use; the next section shows how.',
      },
    ],
  },
  {
    id: 'cli',
    title: 'Get the ServiceNow CLI',
    blocks: [
      {
        p: 'A workspace component is built, previewed and deployed by ServiceNow\'s component CLI, `now-cli`. It is the only route for custom components into workspaces and UI Builder. It is a different tool from the ServiceNow SDK (`now-sdk`), which builds UI Pages and Fluent apps; here the SDK is used only to sign in.',
      },
      {
        p: 'This guide runs `now-cli` directly, as a dev dependency of the project (`@servicenow/cli` on npm). Each project pins its own version, and no password is stored. ServiceNow also ships it as the `ui-component` extension of its older `snc` tool; that route is not covered here.',
      },
      {
        p: 'The quickest start is the starter project, which has the CLI, Solid and this library already wired together:',
      },
      {
        code: `npx degit Semaphore-Partners/sn-solid-components/starter incident-card
cd incident-card
npm install`,
      },
      {
        p: 'Sign in to your instance once with the SDK, which stores an OAuth login under a name you choose. The starter\'s scripts expect `dev`:',
      },
      {
        code: `npx now-sdk auth --add https://acme.service-now.com --type oauth --alias dev`,
      },
      {
        p: 'Then two commands cover the work:',
      },
      {
        code: `npm run develop   # preview locally; /api calls are proxied to the instance
npm run deploy    # build the component and write it to the instance`,
      },
      {
        list: [
          '`develop` serves the component from `example/element.js` and proxies the paths listed in `now-cli.json` to your instance, so it works against real data.',
          '`deploy` writes the component to the instance, where it appears in UI Builder under the label in `now-ui.json`.',
        ],
      },
      {
        p: 'Two small files in the starter make `now-cli` work on its own. `scripts/now-cli.mjs` takes a fresh token from the SDK login and passes it to `now-cli` as `--loginHost` and `--oAuthToken`. `scripts/snc-shim/snc` answers `snc version`, which `now-cli` asks at startup and exits without. Neither option is in the CLI\'s help, so check both files when you upgrade `@servicenow/cli`.',
      },
      {
        p: 'The starter is what `now-cli project` scaffolds, with the pieces in the next section added. It is tested with `@servicenow/cli` 30.2.0 on Node 22 and 24. Keep TypeScript on 5: the CLI\'s type checker fails with 6.',
      },
    ],
  },
  {
    id: 'workspace',
    title: 'Build a workspace component',
    blocks: [
      {
        p: 'The CLI builds a component with ServiceNow\'s own renderer, so a Solid app goes into a workspace as two layers: a thin shell registered with `createCustomElement`, and inside it a custom element that mounts Solid. Vite compiles the Solid layer into one file, and the shell imports it.',
      },
      {
        p: 'The starter already has every piece below. This section explains each one, so you can change it or add the same thing to a project of your own.',
      },
      {
        p: 'The project depends on the library, Solid, and Vite with Solid\'s plugin:',
      },
      {
        code: `npm install @semaphore-partners/sn-solid-components solid-js @solidjs/web
npm install --save-dev vite @solidjs/vite-plugin typescript@5`,
      },
      {
        p: 'It also needs the ServiceNow package for each element the app renders. The wrappers render `now-button` and the rest by tag name but do not register them, and a workspace only loads the elements a component declares:',
      },
      {
        code: `npm install @servicenow/now-button @servicenow/now-input`,
      },
      {
        p: 'Write the app as you would any Solid 2 component. This one, in `src/incident-card/app/App.tsx`, loads an incident and adds a work note to it:',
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
          '`incident` is an async read: a memo whose function returns a promise. It asks again when `sysId` changes. `<Loading>` covers the first wait, and `<Errored>` shows a failed request.',
          '`addNote` is an action. Each `yield` waits for a promise, and what follows it lands on screen as one change: the field clears as the refreshed incident arrives.',
          '`saving` is an optimistic signal. It turns true on the click and goes back to false by itself when the action ends, however it ends.',
          '`getIncident` and `addWorkNote` are two small `fetch` calls in `app/incident.ts`. They return promises and throw on a failed response.',
        ],
      },
      {
        p: 'The inner element mounts that app. `defineElement` registers it: the second argument names each input and its starting value, and the component receives them as props.',
      },
      {
        code: `// src/incident-card/app/index.tsx
import { defineElement } from '@semaphore-partners/sn-solid-components';
import App from './App';

defineElement('incident-card-app', { sysId: '' }, App);`,
      },
      {
        p: 'Each input is a property on the element (`sysId`) and an attribute in kebab-case (`sys-id`). An attribute is text, so it is read by the type of the starting value: a number is parsed, a boolean is true when the attribute is present, and an object is parsed as JSON. To pass an object without turning it into text, set the property.',
      },
      {
        p: 'The CLI\'s build does not compile Solid\'s JSX, so Vite builds the app into one file beside the shell:',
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
        p: 'The shell is the component the platform sees. It imports the ServiceNow packages you installed, which registers their elements, then imports the built file and renders the inner element:',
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
        p: 'The shell renders into a shadow root, and the app sits inside it. Page stylesheets do not reach it, so the app\'s CSS belongs in the shell\'s `styles`.',
      },
      {
        p: 'Declare the component in `now-ui.json`, listing every element the app renders under `innerComponents`:',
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
        p: 'The tag and the scope both carry the instance\'s vendor code, `acme` here. Yours is the system property `glide.appcreator.company.code`. An instance refuses a deploy whose tag does not start with `x-<code>-` or `<code>-`; the local preview does not check, so replace `acme` before the first deploy.',
      },
      {
        p: 'Build the app before the CLI runs, so the shell always imports a current `lib/app.js`. In `package.json`:',
      },
      {
        code: `"scripts": {
  "develop": "vite build && node scripts/now-cli.mjs dev develop --open",
  "deploy": "vite build && node scripts/now-cli.mjs dev deploy"
}`,
      },
      {
        p: 'After a deploy the component is in UI Builder\'s component list under the label you gave it. Add it to a workspace page and bind its `sysId` property to the record.',
      },
      {
        p: 'jsdom does not register the ServiceNow elements, so tests cannot show that they render. Check a change to what the app draws on an instance.',
      },
    ],
  },
  {
    id: 'setup',
    title: 'Set up a UI Page',
    blocks: [
      {
        p: 'The wrappers also run on a ServiceNow SDK UI Page (SDK 4 or newer). A UI Page can be built other ways too; a workspace component cannot, which is why that setup comes first. A page is an HTML entry, a Solid entry module, a build step that compiles JSX, and a Fluent record that publishes it.',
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
        p: 'The SDK builds client code with Rollup in `now.prebuild.mjs`. Compile JSX there with Solid\'s Babel plugin, ahead of ServiceNow\'s own plugins:',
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
        p: 'ServiceNow\'s components announce changes with custom events named like `NOW_BUTTON#CLICKED`. Each wrapper gives those a prop name (`onClicked`, `onValueSet`) and calls your handler with the payload first and the raw event second.',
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
        p: 'This is the one place the API differs from ServiceNow\'s React library, where handlers receive the event and read `event.detail.payload`.',
      },
      {
        p: 'A handler can change at any time without the listener being re-attached: the wrapper looks up the current handler when the event arrives.',
      },
    ],
  },
  {
    id: 'values',
    title: 'Who owns a field\'s value',
    blocks: [
      {
        p: 'A field shows what you pass in `value`. When the user types, the component tells you with `onValueSet` and waits for you to pass the new value back. Keep it in a signal:',
      },
      {
        code: `const [title, setTitle] = createSignal('');

<Input label="Short description" value={title()}
  onValueSet={({ value }) => setTitle(value)} />`,
      },
      {
        p: 'If you only need the value when the form is submitted, add `manageValue` and the component keeps its own state. Other props follow the same naming: `manageSelectedItem`, `manageChecked`, `manageOpened`.',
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
        p: '`RecordProvider` loads one record and shares it with everything inside, so a working form is the provider plus the pieces you want. Change `sysId` and it loads the other record:',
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
        p: 'Your own components read the same record with `useRecord()`. Read its properties inside JSX or an effect, where Solid can track them, and only what you read will update:',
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
        p: 'Records need an instance, so these components cannot run on this site. Their entries below show usage only.',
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
        p: 'Component, prop and handler names match `@servicenow/react-components`, so most of a migration is changing the import and deleting React plumbing.',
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
        p: 'Apps on Solid 1.9 use the 0.1 line of this library. It has the same components, props and handlers as everything on this site, and it gets fixes but not new features.',
      },
      { code: `pnpm add @semaphore-partners/sn-solid-components@solid-1 solid-js` },
      { p: 'The setup differs from the Solid 2 steps above in these places:' },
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
        p: 'When you move the app to Solid 2, install the library without the `@solid-1` tag. Your use of these components does not change.',
      },
    ],
  },
];
