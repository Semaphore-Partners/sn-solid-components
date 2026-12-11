/// <reference types="vite/client" />
import { describe, it, expect } from 'vitest';

// A top-level createNowComponent() call is kept by every bundler unless it is
// marked pure — and one kept wrapper keeps the whole ServiceNowEvents map.
const sources = import.meta.glob<string>('../src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('tree-shaking', () => {
  it('finds the wrapper sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(40);
  });

  it('marks every wrapper definition pure', () => {
    const unmarked = Object.entries(sources).flatMap(([file, code]) =>
      code
        .split('\n')
        .filter((line) => /=\s*createNowComponent\s*</.test(line) && !line.includes('/* @__PURE__ */'))
        .map((line) => `${file}: ${line.trim()}`)
    );
    expect(unmarked).toEqual([]);
  });
});
