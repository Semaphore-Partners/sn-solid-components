import { createSignal, type Component } from 'solid-js';
import { createComponent, render } from '@solidjs/web';

/**
 * Registers a custom element that mounts a Solid component, for hosts that
 * can only render an element: a workspace component's shell, most of all.
 *
 * `defaults` names the element's inputs and gives each its starting value.
 * Each input is a property on the element and, in kebab-case, an attribute
 * (`sysId` is also `sys-id`). The component receives them as ordinary props
 * and follows every change.
 *
 * An attribute is text, so it is read by the type of the input's default: a
 * string is taken as it is, a number is parsed, a boolean is true when the
 * attribute is present and not `"false"`, and anything else (an object, an
 * array, `null`) is parsed as JSON. Set the property to pass a value that
 * text cannot carry.
 *
 * The component renders into the element itself, with no shadow root.
 *
 * Solid has `solid-element` for this, but it has no Solid 2 release. This
 * helper stands in until it does.
 */
export function defineElement<P extends Record<string, unknown>>(
  tagName: string,
  defaults: P,
  component: Component<P>,
): void {
  // A second registration throws, which a hot reload or a bundle loaded twice
  // would trigger.
  if (customElements.get(tagName)) return;

  const names = Object.keys(defaults) as (keyof P & string)[];
  const attributeFor = new Map(names.map((name) => [toKebab(name), name]));

  class SolidElement extends HTMLElement {
    static observedAttributes = [...attributeFor.keys()];

    #read = {} as { [K in keyof P]: () => P[K] };
    #write = {} as { [K in keyof P]: (value: P[K]) => void };
    #dispose?: () => void;

    constructor() {
      super();
      for (const name of names) {
        // The function form keeps a function default a value: Solid 2 reads
        // `createSignal(fn)` as a derived signal, and a setter treats a
        // function as an updater.
        const [value, setValue] = createSignal<P[typeof name]>(() => defaults[name]);
        this.#read[name] = value;
        this.#write[name] = (next) => void setValue(() => next);
      }
    }

    connectedCallback() {
      // A property assigned before the element was defined sits on the
      // instance and hides the accessor. Move it through the accessor.
      for (const name of names) {
        if (Object.hasOwn(this, name)) {
          const value = (this as Record<string, unknown>)[name] as P[typeof name];
          delete (this as Record<string, unknown>)[name];
          this.#write[name](value);
        }
      }
      const props = {} as P;
      for (const name of names) {
        Object.defineProperty(props, name, { get: this.#read[name], enumerable: true });
      }
      this.#dispose = render(() => createComponent(component, props), this);
    }

    disconnectedCallback() {
      this.#dispose?.();
      this.#dispose = undefined;
    }

    attributeChangedCallback(attribute: string, _old: string | null, value: string | null) {
      const name = attributeFor.get(attribute);
      if (name) this.#write[name](fromAttribute(value, defaults[name]) as P[typeof name]);
    }

    /** Used by the property accessors below. */
    _get(name: keyof P & string) {
      return this.#read[name]();
    }
    _set(name: keyof P & string, value: P[keyof P & string]) {
      this.#write[name](value);
    }
  }

  for (const name of names) {
    Object.defineProperty(SolidElement.prototype, name, {
      get(this: SolidElement) {
        return this._get(name);
      },
      set(this: SolidElement, value: P[typeof name]) {
        this._set(name, value);
      },
      enumerable: true,
      configurable: true,
    });
  }

  customElements.define(tagName, SolidElement);
}

function toKebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function fromAttribute(value: string | null, fallback: unknown): unknown {
  if (typeof fallback === 'boolean') return value !== null && value !== 'false';
  if (value === null) return fallback;
  if (typeof fallback === 'number') return Number(value);
  if (typeof fallback === 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
