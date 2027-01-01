/*
 * The two sections both pages open with: the library holds two sets of
 * components, and these say which to reach for and how each performs. Text
 * marks code with backticks.
 */
import type { ChartBar, GuideSection } from './guide';

export const which: GuideSection = {
  id: 'which',
  title: 'Two sets of components',
  blocks: [
    {
      p: 'Semaphore\'s `sn-solid-components` holds two sets of components. Both draw the Horizon look. Start with the Solid components, and use the Seismic wrappers for what only the platform\'s elements do. They mix: a bundle holds only what it imports.',
    },
    {
      table: {
        head: ['', 'Solid components', 'Seismic wrappers'],
        rows: [
          ['Import from', '`/ui`', '`/seismic`, or the package root'],
          ['Draws', 'Plain HTML that Solid owns', 'The `now-*` elements an instance ships'],
          ['Runs', 'Anywhere Solid does, jsdom included', 'Record components on an instance only; nothing in jsdom'],
          ['Theme', 'Horizon\'s default, light and dark. Override `--ds-*` to change it', 'The instance\'s own, custom themes included'],
          [
            'Forms',
            'Layout, rules, lookups and UI actions through `@servicenow/ui-sdk`. No UI policies, related lists, activity stream or attachments yet',
            'The platform\'s form, whole',
          ],
          ['Upgrades', 'Yours to take, with the package', 'Come with each instance upgrade, so it always matches the workspace around it'],
          ['Maturity', 'Newer. Brings Kobalte and the ui-sdk, whose packages reached 1.0 in late 2026', 'The elements ServiceNow ships'],
          ['Solid 1', 'No', 'Yes, on the 0.1 line'],
        ],
      },
    },
  ],
};

/*
 * Medians of 100 runs from bench/results/2026-12-31, the pages taking
 * turns in ten rounds of ten: local-all-100 for 1,000 buttons and 100 form
 * rows, local-wrappers-10x-100 and local-ui-10x-100 for ten times that, and
 * local-sheet-100 and local-sheet-10x-100 for the order sheet. The closing
 * paragraph's instance and slowed-CPU figures are from demo5-wrappers and
 * local-all-cpu4 (21 December, ten runs). Times are "to paint", except the
 * order sheet's, which are the time its changes held the script; script is
 * each page's built, minified size; memory is the whole page's, elements
 * included.
 */
const four = (wrappers: number, reactWrappers: number, ui: number, uiReact: number) => [
  {
    label: 'On Seismic elements',
    bars: [
      { series: 'solid', name: 'Semaphore\'s sn-solid-components/seismic', value: wrappers },
      { series: 'react', name: 'ServiceNow\'s react-components', value: reactWrappers },
    ] satisfies ChartBar[],
  },
  {
    label: 'As plain HTML',
    bars: [
      { series: 'solid', name: 'Semaphore\'s sn-solid-components/ui', value: ui },
      { series: 'react', name: 'ServiceNow\'s ui-react', value: uiReact },
    ] satisfies ChartBar[],
  },
];

/** The order sheet: the two frameworks alone, with no component library on either side. */
const sheet = (solid: number, react: number) => [
  {
    label: 'A plain table',
    bars: [
      { series: 'solid', name: 'Solid 2', value: solid },
      { series: 'react', name: 'React 19', value: react },
    ] satisfies ChartBar[],
  },
];

export const measured: GuideSection = {
  id: 'measured',
  title: 'Performance',
  blocks: [
    {
      p: 'Solid and React are two ways to write the same screen, and each company publishes for one: ServiceNow for React, Semaphore for Solid. What a screen is drawn with matters more than which of the two wrote it: Seismic elements, or plain HTML.',
    },
    { chart: { title: 'Draw 1,000 buttons', unit: 'Time until they are on screen', suffix: 'ms', groups: four(109, 111, 18, 19) } },
    {
      chart: {
        title: 'Draw a form of 100 rows',
        unit: 'Time until an input, a select and a checkbox per row are on screen',
        suffix: 'ms',
        groups: four(77, 76, 18, 35),
      },
    },
    {
      chart: {
        title: 'Swap two of 1,000 buttons',
        unit: 'Time until the second and the second from last have changed places',
        suffix: 'ms',
        groups: four(30, 110, 18, 20),
      },
    },
    { chart: { title: 'Script the browser loads', unit: 'Minified, for a page of buttons, inputs, selects and checkboxes', suffix: 'kB', groups: four(1668, 1813, 190, 299) } },
    {
      chart: {
        title: 'Memory with 1,000 buttons on screen',
        unit: 'The whole page, elements included',
        suffix: 'MB',
        groups: four(18.6, 18.9, 4.5, 4.4),
      },
    },
    {
      p: 'A Seismic button is four elements in the page where a plain one is one. On small screens Solid and React finish in the same frame. Solid pulls ahead as a screen grows. Ten times the size:',
    },
    { chart: { title: 'Draw 10,000 buttons', unit: 'Time until they are on screen', suffix: 'ms', groups: four(1664, 1850, 46, 124) } },
    { chart: { title: 'Draw a form of 1,000 rows', unit: 'Time until they are on screen', suffix: 'ms', groups: four(944, 948, 130, 481) } },
    { chart: { title: 'Swap two of 10,000 buttons', unit: 'Time until they have changed places', suffix: 'ms', groups: four(62, 1354, 24, 131) } },
    { chart: { title: 'Memory with 10,000 buttons on screen', unit: 'The whole page, elements included', suffix: 'MB', groups: four(111.4, 107.4, 20.7, 14.6) } },
    {
      p: 'Two things to read with care. Solid is faster here and holds more memory: it wires each changing value to its place in the page once and keeps that wiring, where React works the page out again on each change. And the form gap is mostly one control. ServiceNow\'s select builds every option while its list is closed and Semaphore\'s builds none until it opens; inputs alone take the two the same time.',
    },
    {
      p: 'Drawing is where the two are closest. A live screen mostly changes what is already drawn, so the last test is an order sheet: each row has a total, each hundred rows a subtotal, and the sheet a grand total and a count of large rows. One quantity feeds four figures. A thousand quantities change, one at a time, the page brought up to date after each:',
    },
    { chart: { title: '1,000 changes to a sheet of 1,000 rows', unit: 'Time the changes hold the script', suffix: 'ms', groups: sheet(7, 23) } },
    { chart: { title: '1,000 changes to a sheet of 10,000 rows', unit: 'Time the changes hold the script', suffix: 'ms', groups: sheet(9, 60) } },
    {
      p: 'Solid\'s cost barely moves with the size of the sheet, because a change reaches only the figures made from it. React\'s grows, because each change works through the sheet again to find them, though its rows are memoised as a careful app has them. Three things keep this in proportion. One change alone is under half a millisecond in either. The same thousand changes made as one cost the two the same (2 ms and 4 ms), as does a tax rate that every row depends on. And Solid does not win by default: with the count of large rows written as one sum over every row, its 10,000-row figure was 167 ms, behind React. Counted a group at a time it is the 9 ms above.',
    },
    {
      p: 'Each bar is the median of 100 runs in Chrome, the pages taking turns so that a busy moment slows them all alike. The gaps are not one machine\'s accident: the Seismic figures came out the same on a ServiceNow instance (112 ms and 117 ms for 1,000 buttons), and with the CPU slowed four times the gap grew, to 549 ms on Seismic elements against 24 ms as plain HTML. Anything reaches the screen on a frame, and frames are about 17 ms apart, so 18 ms and 19 ms are the same result. `bench/README.md` in the repository has the commands to run it on your own machine.',
    },
  ],
};
