import { render } from '@solidjs/web';
import '@servicenow/sass-theme/theme.scss';
import './seismic-elements';
import './horizon-dark.css';
import './styles.css';
import { App, type Site } from './App';
import { categories } from './demos';
import { guide } from './guide';

const site: Site = {
  id: 'horizon',
  tagline: 'Solid 2 wrappers for Seismic',
  intro: [
    "Solid 2 wrappers for ServiceNow's Seismic components, the `now-*` elements an instance ships, and its record APIs: typed props, handlers that receive the payload, and a record layer built on stores.",
    "Every component below is live, running against the real elements from ServiceNow's published packages. No instance is involved. Entries shown in italics in the list need an instance, so they have usage only.",
  ],
  guide,
  categories,
};

render(() => <App site={site} />, document.getElementById('root')!);
