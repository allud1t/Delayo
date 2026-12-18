import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'path';
import { crx } from '@crxjs/vite-plugin';
import react from '@vitejs/plugin-react-swc';
import { defineConfig, type Plugin } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

import manifest from './src/manifest';

/**
 * Removes the uncompiled `dist/html` mirror generated because Vite copies `public/`
 * verbatim while CRXJS emits compiled entrypoints under `dist/public/html/`.
 */
function stripDuplicatePublicHtml(): Plugin {
  return {
    name: 'strip-duplicate-public-html',
    closeBundle() {
      const distRoot = resolve(__dirname, 'dist');
      const compiledHtmlDir = resolve(distRoot, 'public', 'html');
      const duplicateRawHtmlDir = resolve(distRoot, 'html');
      if (existsSync(compiledHtmlDir) && existsSync(duplicateRawHtmlDir)) {
        rmSync(duplicateRawHtmlDir, { recursive: true, force: true });
      }
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tsconfigPaths(),
    crx({
      manifest,
      contentScripts: {
        injectCss: true,
      },
    }),
    stripDuplicatePublicHtml(),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@utils': resolve(__dirname, './src/utils'),
      '@assets': resolve(__dirname, './src/assets'),
    },
  },
  build: {
    minify: 'esbuild',
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
});