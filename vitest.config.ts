import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';
import { cssTextAsShipped } from './scripts/css-text-as-shipped.mjs';

export default defineConfig({
  plugins: [cssTextAsShipped, solid()],
  test: {
    environment: 'jsdom',
    // A stylesheet taken as text is kept: Vitest empties every other one
    css: { include: /\.css\?raw$/ },
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
