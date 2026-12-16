import '@servicenow/now-button';
import '@servicenow/now-input';
import {createCustomElement} from '@servicenow/ui-core';
import snabbdom from '@servicenow/ui-renderer-snabbdom';
import styles from './styles.scss';
// Registers <incident-card-app>, the Solid app built by Vite
import './lib/app.js';

const view = (state) => (
	<incident-card-app attrs={{'sys-id': state.properties.sysId}} />
);

createCustomElement('x-acme-incident-card', {
	renderer: {type: snabbdom},
	view,
	properties: {sysId: {default: ''}},
	styles
});
