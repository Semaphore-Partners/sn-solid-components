import { createSignal } from 'solid-js';
import { render } from '@solidjs/web';
import App from './App';

// The element the shell renders. Each value the shell passes in lands in a
// signal, so the Solid app follows it.
class IncidentCardApp extends HTMLElement {
  static observedAttributes = ['sys-id'];
  #sysId = createSignal('');
  #dispose?: () => void;

  attributeChangedCallback(_name: string, _old: string | null, value: string | null) {
    this.#sysId[1](value ?? '');
  }
  connectedCallback() {
    this.#dispose = render(() => <App sysId={this.#sysId[0]()} />, this);
  }
  disconnectedCallback() {
    this.#dispose?.();
  }
}

customElements.define('incident-card-app', IncidentCardApp);
