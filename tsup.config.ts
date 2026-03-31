import { defineConfig } from 'tsup';

export default defineConfig([
  // Main entry + client — browser + edge compatible
  {
    entry: {
      index: 'src/index.ts',
      'client/index': 'src/client/index.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: true,
    external: ['next', 'react', 'react-dom'],
    // No server-only code in this bundle
    banner: {},
  },
  // Server-only entry — Node.js + Edge (no browser APIs)
  {
    entry: {
      'server/index': 'src/server/index.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    external: ['next', 'react', 'react-dom'],
  },
]);
