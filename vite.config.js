import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

// NEXT_PUBLIC_ is the AI Tutor gateway's variable name (src/lib/tutorApi.js).
const ENV_PREFIX = ['VITE_', 'NEXT_PUBLIC_'];
const DEFAULT_TUTOR_API = 'https://load-balancer-demo-five.vercel.app/api/v1';

// AI Tutor calls same-origin paths; in dev these stand in for vercel.json's rewrites.
function tutorProxy(mode) {
  const env = loadEnv(mode, process.cwd(), ENV_PREFIX);
  const target = (
    env.NEXT_PUBLIC_API_BASE_URL ||
    env.VITE_API_BASE_URL ||
    DEFAULT_TUTOR_API
  ).replace(/\/+$/, '');
  return {
    '/api/v1': {
      target,
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/v1/, ''),
    },
    '/api/visuals': {
      target: `${target}/visuals`,
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/visuals/, ''),
    },
  };
}

export default defineConfig(({ mode }) => ({
  envPrefix: ENV_PREFIX,
  plugins: [vue()],
  server: { proxy: tutorProxy(mode) },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  assetsInclude: ['**/*.JPEG'],
}));
