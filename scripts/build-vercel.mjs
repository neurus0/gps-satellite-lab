/** Builds the site and the API into .vercel/output, in Vercel's Build Output API format. */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
// Sent with every page. The browser then refuses anything from another domain.
import HEADERS from './headers.json' with { type: 'json' };

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const out = at('.vercel/output');
const api = `${out}/functions/api.func`;
rmSync(out, { recursive: true, force: true });

await build({ root: at('apps/web') });
cpSync(at('apps/web/dist'), `${out}/static`, { recursive: true });

await build({
  root: at('packages/server'),
  configFile: false,
  logLevel: 'warn',
  build: { ssr: 'src/vercel.ts', outDir: api, emptyOutDir: true, target: 'node22', rolldownOptions: { output: { entryFileNames: 'index.mjs' } } },
  ssr: { noExternal: true, external: ['pg-native'] },
});
mkdirSync(api, { recursive: true });
// Mumbai, close to the students and the database.
writeFileSync(`${api}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, regions: ['bom1'], maxDuration: 15 }));
writeFileSync(
  `${out}/config.json`,
  JSON.stringify({
    version: 3,
    routes: [
      { src: '/(.*)', headers: HEADERS, continue: true },
      { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
      { src: '/api/(.*)', dest: '/api?__path=$1' },
      { handle: 'filesystem' },
      { src: '/[^.]*', dest: '/index.html' },
    ],
  }),
);
console.log('Vercel output ready in .vercel/output');
