import { describe, it, expect, vi, afterEach } from 'vitest';
import { flush } from 'solid-js';
import { defineElement } from '../src/utils/defineElement';

type Host = HTMLElement & Record<string, any>;

let counter = 0;
const nextTag = () => `test-defined-${++counter}`;

function Card(props: { sysId: string; count: number; open: boolean; record: { number: string } | null }) {
  return (
    <p>
      {props.sysId}|{props.count}|{String(props.open)}|{props.record?.number ?? 'none'}
    </p>
  );
}
const defaults = { sysId: '', count: 0, open: false, record: null as { number: string } | null };

function mount(tag: string, attributes: Record<string, string> = {}): Host {
  const el = document.createElement(tag) as Host;
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  document.body.append(el);
  return el;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('defineElement', () => {
  it('mounts the component with the defaults', () => {
    const tag = nextTag();
    defineElement(tag, defaults, Card);
    expect(mount(tag).textContent).toBe('|0|false|none');
  });

  it('reads kebab-case attributes by the type of each default', () => {
    const tag = nextTag();
    defineElement(tag, defaults, Card);
    const el = mount(tag, { 'sys-id': 'abc', count: '3', open: '', record: '{"number":"INC1"}' });
    expect(el.textContent).toBe('abc|3|true|INC1');
  });

  it('follows an attribute that changes after mount', () => {
    const tag = nextTag();
    defineElement(tag, defaults, Card);
    const el = mount(tag, { 'sys-id': 'abc', open: '' });
    el.setAttribute('sys-id', 'def');
    el.removeAttribute('open');
    flush();
    expect(el.textContent).toBe('def|0|false|none');
  });

  it('takes any value through a property, and reads it back', () => {
    const tag = nextTag();
    defineElement(tag, defaults, Card);
    const el = mount(tag);
    el.record = { number: 'INC2' };
    el.sysId = 'xyz';
    flush();
    expect(el.textContent).toBe('xyz|0|false|INC2');
    expect(el.sysId).toBe('xyz');
  });

  it('keeps a property that was set before the element was defined', () => {
    const tag = nextTag();
    const el = mount(tag);
    el.sysId = 'early';
    defineElement(tag, defaults, Card);
    flush();
    expect(el.textContent).toBe('early|0|false|none');
  });

  it('keeps a function input as a value', () => {
    const tag = nextTag();
    const first = vi.fn();
    const second = vi.fn();
    defineElement(tag, { onPick: first as () => void }, (props) => (
      <button onClick={() => props.onPick()}>pick</button>
    ));
    const el = mount(tag);
    el.querySelector('button')!.click();
    el.onPick = second;
    flush();
    el.querySelector('button')!.click();
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });

  it('removes what it rendered when the element leaves the page, and renders again on return', () => {
    const tag = nextTag();
    defineElement(tag, defaults, Card);
    const el = mount(tag, { 'sys-id': 'abc' });
    el.remove();
    expect(el.childNodes.length).toBe(0);
    document.body.append(el);
    expect(el.textContent).toBe('abc|0|false|none');
  });

  it('ignores a second registration of the same tag', () => {
    const tag = nextTag();
    defineElement(tag, defaults, Card);
    expect(() => defineElement(tag, defaults, Card)).not.toThrow();
  });

  it('prints no Solid development warnings', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const tag = nextTag();
    defineElement(tag, defaults, Card);
    const el = mount(tag, { 'sys-id': 'abc' });
    el.count = 2;
    flush();
    el.remove();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });
});
