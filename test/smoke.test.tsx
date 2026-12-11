import { describe, it, expect } from 'vitest';
import { render } from '@solidjs/testing-library';
import { createSignal, flush } from 'solid-js';

describe('test harness', () => {
  it('renders solid components reactively in jsdom', () => {
    const [n, setN] = createSignal(1);
    const { getByText, queryByText } = render(() => <div>count:{n()}</div>);
    expect(getByText('count:1')).toBeTruthy();
    setN(2);
    flush(); // Solid 2 batches on microtasks — force synchronous application
    expect(queryByText('count:2')).toBeTruthy();
  });
});
