// Vite plugin: writes /sw.js at build time with the names of the files that build made.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Big code only an admin or a certificate needs, and the New Year gift on Home, needed for a few
// days a year; kept when first used, not ahead of time.
const ON_DEMAND = /^(admin|certificate|homegift)/i;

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
        // A chunk with everything it imports: code and styles.
        const withImports = (chunks) => {
          const found = new Set();
          const add = (chunk) => {
            if (!chunk || found.has(chunk.fileName)) return;
            found.add(chunk.fileName);
            for (const css of chunk.viteMetadata?.importedCss ?? []) found.add(css);
            for (const name of chunk.imports) add(bundle[name]);
          };
          chunks.forEach(add);
          return [...found].map(url);
        };
        const pages = files.filter(
          (f) => f.type === 'chunk' && !ON_DEMAND.test(f.fileName.slice('assets/'.length))
        );
        const build = {
          shell: withImports([entry, home]),
          pages: withImports(pages).sort(),
          all: files.map((f) => url(f.fileName)).sort(),
        };
        const source = await readFile(new URL('./sw.js', import.meta.url), 'utf8');
        build.id = createHash('sha256')
          .update(source + JSON.stringify(build) + (bundle['index.html']?.source ?? ''))
          .digest('hex')
          .slice(0, 10);
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: source.replace('__BUILD__', () => JSON.stringify(build)),
        });
      },
    },
  };
}
