import { render } from '@solidjs/web';
// The components below are styled by the stylesheets their entries import.
import '@fontsource-variable/ibm-plex-sans/wght.css';
import '@fontsource-variable/ibm-plex-sans/wght-italic.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-400-italic.css';
import './styles.css';
import { App, type Site } from './App';
import { categories } from './ui-demos';
import { guide } from './ui-guide';

const site: Site = {
  id: 'ui',
  tagline: 'Solid 2 components',
  intro: [
    "Semaphore's Solid 2 components that mirror ServiceNow's `@servicenow/ui-react`: the same names, markup and stylesheets, on Kobalte and `@servicenow/ui-sdk`.",
    'Everything below runs live. Entries in italics need an instance, so they show usage or a preview on sample data.',
  ],
  guide,
  categories,
};

render(() => <App site={site} />, document.getElementById('root')!);
