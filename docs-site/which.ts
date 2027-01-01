/*
 * The two sections both pages open with: the library holds two sets of
 * components, and these say which to reach for and what each costs. Text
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
 * Medians of ten runs from bench/results (21 December 2026): local-all for
 * 1,000 buttons and 100 form rows, local-ui for ten times that. The closing
 * paragraph's figures are from demo5-wrappers (an instance) and local-all-cpu4. Times are
 * "to paint"; script is each page's built, minified size.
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

const html = (ui: number, uiReact: number) => [four(0, 0, ui, uiReact)[1]];

export const measured: GuideSection = {
  id: 'measured',
  title: 'What each costs',
  blocks: [
    {
      p: 'Solid and React are two ways to write the same screen, and each company publishes for one: ServiceNow for React, Semaphore for Solid. What a screen is drawn with matters more than which of the two wrote it: Seismic elements, or plain HTML.',
    },
    { chart: { title: 'Draw 1,000 buttons', unit: 'Time until they are on screen', suffix: 'ms', groups: four(111, 113, 18, 19) } },
    {
      chart: {
        title: 'Draw a form of 100 rows',
        unit: 'Time until an input, a select and a checkbox per row are on screen',
        suffix: 'ms',
        groups: four(77, 76, 18, 36),
      },
    },
    { chart: { title: 'Script the browser loads', unit: 'Minified, for a page of buttons, inputs, selects and checkboxes', suffix: 'kB', groups: four(1668, 1812, 189, 298) } },
    {
      p: 'On small screens Solid and React finish in the same frame. Solid pulls ahead as a screen grows. Ten times the size, plain HTML only:',
    },
    { chart: { title: 'Draw 10,000 buttons', unit: 'Time until they are on screen', suffix: 'ms', groups: html(50, 126) } },
    { chart: { title: 'Draw a form of 1,000 rows', unit: 'Time until they are on screen', suffix: 'ms', groups: html(132, 496) } },
    {
      p: 'Each bar is the median of ten runs in Chrome. The gaps are not one machine\'s accident: the Seismic figures came out the same on a ServiceNow instance (112 ms and 117 ms for 1,000 buttons), and with the CPU slowed four times the gap grew, to 549 ms on Seismic elements against 24 ms as plain HTML. Anything reaches the screen on a frame, and frames are about 17 ms apart, so 18 ms and 19 ms are the same result. `bench/README.md` in the repository has the commands to run it on your own machine.',
    },
  ],
};
