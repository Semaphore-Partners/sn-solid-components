import { render } from '@solidjs/web';
// The Horizon theme is here for the page's own two typefaces only. The
// components below are styled by the stylesheets their entries import.
import '@servicenow/sass-theme/theme.scss';
import './styles.css';
import { App, type Site } from './App';
import { categories } from './ui-demos';
import { guide } from './ui-guide';

const site: Site = {
  id: 'ui',
  tagline: 'Solid 2 components',
  intro: [
    "Solid 2 components that mirror ServiceNow's `@servicenow/ui-react`: the same names, markup and stylesheets, built on Kobalte and `@servicenow/ui-sdk`. They are plain Solid components, with no Horizon elements under them, so they run anywhere Solid does.",
    'Every component below is live. Entries shown in italics in the list talk to an instance, so they have usage only, or a preview driven by sample data where the note says so.',
  ],
  guide,
  categories,
};

render(() => <App site={site} />, document.getElementById('root')!);
