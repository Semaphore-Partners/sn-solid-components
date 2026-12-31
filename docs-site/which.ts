/*
 * The one section both pages open with: the library holds two sets of
 * components, and this says which to reach for. Text marks code with backticks.
 */
import type { GuideSection } from './guide';

export const which: GuideSection = {
  id: 'which',
  title: 'Two sets of components',
  blocks: [
    {
      p: 'Both draw the Horizon look. Start with the Solid components, and use the Seismic wrappers for what only the platform\'s elements do. They mix: a bundle holds only what it imports.',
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
          [
            'Drawing 1,000 buttons',
            'On screen in the next frame, about 18 ms. With the CPU slowed four times, 24 ms',
            'About 110 ms, seven frames; slowed, about 550 ms. The wrappers are 3 ms of it. The rest is each element drawing itself in its own shadow root',
          ],
          [
            'Script size',
            '189 kB minified for a page of buttons, inputs, selects and checkboxes, Solid included',
            '1.6 MB for the same page. The wrappers are 50 kB of it; the rest is the elements',
          ],
          ['Upgrades', 'Yours to take, with the package', 'Come with each instance upgrade, so it always matches the workspace around it'],
          ['Maturity', 'Newer. Brings Kobalte and the ui-sdk, whose packages reached 1.0 in late 2026', 'The elements ServiceNow ships'],
          ['Solid 1', 'No', 'Yes, on the 0.1 line'],
        ],
      },
    },
    {
      p: 'The two measured rows are medians of ten runs in headless Chrome on one laptop, from `bench/` in the repository, which is modelled on js-framework-benchmark. They show what a screen with many controls costs to put up: read them as a ratio, not as times your app will see.',
    },
  ],
};
