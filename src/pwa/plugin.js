// Vite plugin: writes /sw.js at build time with the names of the files that build made.
import { readFile } from 'node:fs/promises';

// Big code only an admin or a certificate needs; kept when first used, not ahead of time.
const ON_DEMAND = /^(admin|certificate)/i;

export function serviceWorker() {
  return {
    name: 'sundarbans-service-worker',
    apply: 'build',
    generateBundle: {
      order: 'post', // after Vite has dropped the chunks that only held styles
      async handler(_options, bundle) {
        const files = Object.values(bundle).filter((f) => f.fileName.startsWith('assets/'));
        const entry = files.find((f) => f.type === 'chunk' && f.isEntry);
        const url = (name) => `/${name}`;
        // The home page too: it is where the app opens, and it loads apart from the entry.
        const home = files.find((f) => f.facadeModuleId?.endsWith('/pages/HomePage.vue'));
        const shell = new Set();
        const need = (chunk) => {
          if (!chunk || shell.has(chunk.fileName)) return;
          shell.add(chunk.fileName);
          for (const css of chunk.viteMetadata?.importedCss ?? []) shell.add(css);
          for (const name of chunk.imports) need(bundle[name]);
        };
        need(entry);
        need(home);
        const names = files.map((f) => f.fileName).sort();
        const build = {
          shell: [...shell].map(url),
          pages: names
            .filter((n) => /\.(js|css)$/.test(n) && !ON_DEMAND.test(n.slice('assets/'.length)))
            .map(url),
          all: names.map(url),
        };
        const source = await readFile(new URL('./sw.js', import.meta.url), 'utf8');
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: source.replace('__BUILD__', () => JSON.stringify(build)),
        });
      },
    },
  };
}
