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
import { setup } from './setup';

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
  ...setup('seismic'),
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
