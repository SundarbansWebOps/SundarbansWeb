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
        const names = files.map((f) => f.fileName).sort();
        const build = {
          shell: [entry.fileName, ...entry.imports, ...(entry.viteMetadata?.importedCss ?? [])].map(
            url
          ),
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
