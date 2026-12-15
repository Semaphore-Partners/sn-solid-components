import { createSignal, type Accessor, type Setter } from 'solid-js';
import { render } from '@solidjs/web';
import App from './App';

// The element the shell renders. Each value the shell passes in lands in a
// signal, so the Solid app follows it.
class IncidentCardApp extends HTMLElement {
  static observedAttributes = ['sys-id'];
  #sysId: Accessor<string>;
  #setSysId: Setter<string>;
  #dispose?: () => void;

  constructor() {
    super();
    [this.#sysId, this.#setSysId] = createSignal('');
  }

  attributeChangedCallback(_name: string, _old: string | null, value: string | null) {
    this.#setSysId(value ?? '');
  }
  connectedCallback() {
    this.#dispose = render(() => <App sysId={this.#sysId()} />, this);
  }
  disconnectedCallback() {
    this.#dispose?.();
  }
}

customElements.define('incident-card-app', IncidentCardApp);
