import { describe, it, expect, vi } from 'vitest';
import { render } from '@solidjs/testing-library';
import { HtmlEditor } from '../src';

const q = (c: HTMLElement) => c.querySelector('now-record-html-editor') as HTMLElement & Record<string, any>;

describe('HtmlEditor', () => {
  it('renders now-record-html-editor with its props as properties', () => {
    const { container } = render(() => (
      <HtmlEditor value="<p>hi</p>" toolbar={['bold italic']} plugins="lists link" height={90} placeholder="Say" />
    ));
    const el = q(container);
    expect(el.value).toBe('<p>hi</p>');
    expect(el.toolbar).toEqual(['bold italic']);
    expect(el.plugins).toBe('lists link');
    expect(el.height).toBe(90);
    expect(el.placeholder).toBe('Say');
  });

  it('hands staged and committed values to their handlers, payload first', () => {
    const staged = vi.fn();
    const committed = vi.fn();
    const { container } = render(() => <HtmlEditor onStagedValueChanged={staged} onValueChanged={committed} />);
    const fire = (name: string, value: string) =>
      q(container).dispatchEvent(new CustomEvent(name, { detail: { payload: { name: 'n', value } } }));

    fire('NOW_RECORD_HTML_EDITOR#STAGED_VALUE_CHANGED', '<p>a</p>');
    fire('NOW_RECORD_HTML_EDITOR#VALUE_CHANGED', '<p>ab</p>');
    expect(staged.mock.calls[0][0]).toEqual({ name: 'n', value: '<p>a</p>' });
    expect(committed.mock.calls[0][0]).toEqual({ name: 'n', value: '<p>ab</p>' });
  });
});
