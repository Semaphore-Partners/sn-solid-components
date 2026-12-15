import { defineElement } from '@semaphore-partners/sn-solid-components';
import App from './App';

// The element the shell renders. Each input is an attribute (`sys-id`) and a
// property (`sysId`) on the element, and a prop on the component.
defineElement('incident-card-app', { sysId: '' }, App);
