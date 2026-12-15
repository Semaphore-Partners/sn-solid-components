import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';

// now-cli's build does not compile Solid's JSX, so Vite builds the Solid app
// into one file that the shell imports.
export default defineConfig({
  plugins: [solid()],
  build: {
    lib: {
      entry: './src/incident-card/app/index.tsx',
      formats: ['es'],
      fileName: () => 'app.js',
    },
    outDir: './src/incident-card/lib',
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
