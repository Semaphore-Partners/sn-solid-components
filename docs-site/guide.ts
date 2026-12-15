/*
 * The written half of the docs site: how to install the library, host it in a
 * workspace component or on a UI Page, and the handful of patterns that differ from what a
 * React or plain-Solid developer would guess. Text marks code with backticks.
 */

export type Block = { p: string } | { code: string } | { list: string[] };

export interface GuideSection {
  id: string;
  title: string;
  blocks: Block[];
}

export const guide: GuideSection[] = [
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
        p: 'A workspace component is built, previewed and deployed by ServiceNow\'s component CLI, `now-cli`. It is the only route for custom components into workspaces and UI Builder, so set it up before anything else. It is a different tool from the ServiceNow SDK (`now-sdk`), which builds UI Pages and Fluent apps.',
      },
      {
        p: 'The usual way to get it is as the `ui-component` extension of the ServiceNow CLI (`snc`). Install `snc` from ServiceNow, then give it a profile for your instance and add the extension:',
      },
      {
        code: `snc configure profile set
snc extension add --name ui-component`,
      },
      {
        p: 'Its commands are then under `snc ui-component`. These three are the ones you use:',
      },
      {
        list: [
          '`project` scaffolds a component project: the shell, `now-ui.json`, `now-cli.json` and an example page.',
          '`develop` serves the component locally from `example/element.js`, and proxies the paths listed in `now-cli.json` (such as `/api`) to your instance, so the component works against real data.',
          '`deploy` builds the component and writes it to the instance, where it appears in UI Builder.',
        ],
      },
      {
        code: `snc ui-component project --name @acme/incident-card --scope x_acme_card
snc ui-component develop --open
snc ui-component deploy`,
      },
      {
        p: 'The scope is limited to 18 characters. Check which Node version your CLI release supports before you install dependencies; release 30 runs on Node 22.',
      },
      {
        p: 'You can also keep the CLI inside the project. The same program is published to npm as `@servicenow/cli`, with the command `now-cli`, so a project can pin its own version as a dev dependency and nobody needs the extension installed:',
      },
      {
        code: `npm install --save-dev @servicenow/cli
npx now-cli project --name @acme/incident-card --scope x_acme_card --offline`,
      },
      {
        p: 'Run this way it has no `snc` profile to sign in with. `develop` and `deploy` then need the instance and a login on the command line, as `--loginHost` with either `--oAuthToken` or `--username` and `--password`. Those options are not in the CLI\'s help, so treat them as unsupported and check them when you upgrade. It also runs `snc version` at startup and exits if nothing answers, so an `snc` still has to be on the path.',
      },
      {
        p: 'ServiceNow\'s own guide to the CLI is on the developer site under Next Experience, CLI, Getting started.',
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
        p: 'Start from the project the CLI\'s `project` command made (see Get the ServiceNow CLI). It gives you the shell, `now-ui.json` and the example page.',
      },
      {
        p: 'Add the library, Solid, and Vite with Solid\'s plugin:',
      },
      {
        code: `npm install @semaphore-partners/sn-solid-components solid-js @solidjs/web
npm install --save-dev vite @solidjs/vite-plugin`,
      },
      {
        p: 'Then add the ServiceNow package for each element your app renders. The wrappers render `now-button` and the rest by tag name but do not register them, and a workspace only loads the elements a component declares:',
      },
      {
        code: `npm install @servicenow/now-button @servicenow/now-input`,
      },
      {
        p: 'Write the app with the wrappers, as you would any Solid component. This one lives in `src/x-acme-incident-card/app/App.tsx`:',
      },
      {
        code: `import { createSignal } from 'solid-js';
import { Button, Input } from '@semaphore-partners/sn-solid-components';

export default function App(props: { sysId: string }) {
  const [note, setNote] = createSignal('');

  const save = async () => {
    await fetch(\`/api/now/table/incident/\${props.sysId}\`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-UserToken': window.g_ck },
      body: JSON.stringify({ work_notes: note() }),
    });
    setNote('');
  };

  return (
    <>
      <Input label="Work note" value={note()} onValueSet={({ value }) => setNote(value)} />
      <Button label="Add note" variant="primary" onClicked={save} />
    </>
  );
}`,
      },
      {
        p: 'The inner element mounts that app. It is a few lines of standard web component, and each value the shell passes in lands in a signal, so the app follows it:',
      },
      {
        code: `// src/x-acme-incident-card/app/index.tsx
import { createSignal } from 'solid-js';
import { render } from '@solidjs/web';
import App from './App';

class IncidentCardApp extends HTMLElement {
  static observedAttributes = ['sys-id'];
  #sysId = createSignal('');
  #dispose?: () => void;

  attributeChangedCallback(_name: string, _old: string | null, value: string | null) {
    this.#sysId[1](value ?? '');
  }
  connectedCallback() {
    this.#dispose = render(() => <App sysId={this.#sysId[0]()} />, this);
  }
  disconnectedCallback() {
    this.#dispose?.();
  }
}

customElements.define('acme-incident-card-app', IncidentCardApp);`,
      },
      {
        p: 'Attributes carry strings. For an object, give the class a property setter that writes to a signal the same way.',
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
      entry: './src/x-acme-incident-card/app/index.tsx',
      formats: ['es'],
      fileName: () => 'app.js',
    },
    outDir: './src/x-acme-incident-card/lib',
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});`,
      },
      {
        p: 'The shell is the component the platform sees. It imports the ServiceNow packages you installed, which registers their elements, then imports the built file and renders the inner element:',
      },
      {
        code: `// src/x-acme-incident-card/index.js
import '@servicenow/now-button';
import '@servicenow/now-input';
import { createCustomElement } from '@servicenow/ui-core';
import snabbdom from '@servicenow/ui-renderer-snabbdom';
import styles from './styles.scss';
import './lib/app.js';

const view = (state) => (
  <acme-incident-card-app attrs={{ 'sys-id': state.properties.sysId }} />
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
        p: 'Build the app before the CLI runs, so the shell always imports a current `lib/app.js`. In `package.json`:',
      },
      {
        code: `"scripts": {
  "develop": "vite build && snc ui-component develop",
  "deploy": "vite build && snc ui-component deploy"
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
          'In a workspace component, the Vite plugin is `vite-plugin-solid`, and `solid-element` can stand in for the hand-written inner element.',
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
