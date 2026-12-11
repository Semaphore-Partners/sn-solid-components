import { render } from '@solidjs/web';
import '@servicenow/sass-theme/theme.scss';
import './seismic-elements';
import './horizon-dark.css';
import './styles.css';
import { App } from './App';

render(() => <App />, document.getElementById('root')!);
