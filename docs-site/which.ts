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
      p: 'This package holds two sets of components that draw the same Horizon look, and an app can use either or both. Start with the Solid components unless something below sends you to the Seismic wrappers.',
    },
    {
      p: 'The Solid components, imported from `/ui`, are plain HTML that Solid owns. They mirror ServiceNow\'s `@servicenow/ui-react`, and load and save through `@servicenow/ui-sdk`. Choose them when:',
    },
    {
      list: [
        'The app should run outside an instance as well as on one: in local development, in tests, or on another host. A form or list reaches the instance over REST.',
        'Speed or size matters. In our benchmark 1,000 buttons were on screen in about 18 ms against about 110 ms for Seismic buttons, and four components were 189 kB of script against 1.6 MB.',
        'You want to restyle them, or use them unstyled. The markup and `ds-*` classes are yours to style.',
        'You want to test in jsdom. These render there; Seismic elements do not.',
      ],
    },
    {
      p: 'The Seismic wrappers, imported from `/seismic` or the package root, drive the `now-*` elements an instance ships. Choose them when:',
    },
    {
      list: [
        'The screen needs what only the platform\'s own form does: UI policies, related lists, the activity stream and attachments. The ui-sdk does not cover these yet, so the Solid `NowForm` has none of them.',
        'The app must follow a customised instance theme. The Seismic elements read the instance\'s theme; the Solid components\' colours are fixed to Horizon\'s default, light and dark, until you override their `--ds-*` properties.',
        'It should match the workspace around it exactly, and pick up ServiceNow\'s changes to a component with each instance upgrade.',
        'The app is on Solid 1. The 0.1 line has the wrappers only.',
      ],
    },
    {
      p: 'What each costs. The wrappers add almost nothing of their own, and the elements under them are heavy: each has its own shadow root and draws itself after your code has finished, where nothing you write can make it faster. Their record components run only on an instance, so that is where you check them. The Solid components bring Kobalte and the ui-sdk as dependencies, and are newer: ServiceNow\'s packages under them reached 1.0 in late 2026.',
    },
    {
      p: 'Mixing them is fine. A bundle holds only what it imports, so a screen built from Solid components can still mount `ActivityStream` from the wrappers on an instance.',
    },
  ],
};
