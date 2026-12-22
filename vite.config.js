import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { oppeDevApiPlugin } from './vite.oppe-api.js';

export default defineConfig({
  plugins: [vue(), oppeDevApiPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  assetsInclude: ['**/*.JPEG'],
  optimizeDeps: {
    include: [
      'monaco-editor/editor/editor.worker.js',
      'monaco-editor/language/typescript/ts.worker.js',
    ],
  },
});
