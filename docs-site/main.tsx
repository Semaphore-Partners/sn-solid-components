import { render } from '@solidjs/web';
import '@servicenow/sass-theme/theme.scss';
import './seismic-elements';
import './horizon-dark.css';
import '@fontsource-variable/ibm-plex-sans/wght.css';
import '@fontsource-variable/ibm-plex-sans/wght-italic.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-400-italic.css';
import './styles.css';
import { App, type Site } from './App';
import { categories } from './demos';
import { guide } from './guide';

const site: Site = {
  id: 'horizon',
  tagline: 'Solid 2 wrappers for Seismic',
  intro: [
    "Semaphore's Solid 2 wrappers for ServiceNow's Seismic components: typed props, handlers that receive the payload, and records as stores.",
    "Everything below runs live on the real elements from ServiceNow's published packages. Entries in italics need an instance, so they show usage only.",
  ],
  guide,
  categories,
};

render(() => <App site={site} />, document.getElementById('root')!);
