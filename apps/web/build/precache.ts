import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Not needed by students offline, or must always come from the network. */
const SKIP = /(^|\/)(sw\.js|LICENSES\.txt|.*\.map)$|^assets\/(admin|demo)-/;

/**
 * After the build, list every student file and write sw.js with that list.
 * Name admin and demo chunks `admin-*` and `demo-*` to keep them out of student downloads.
 */
export function precache(): Plugin {
  let outDir = 'dist';
  let root = '.';
  return {
    name: 'precache',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(outDir, join(f.parentPath, f.name)).split(sep).join('/'))
        .filter((f) => !SKIP.test(f))
        .sort();
      const hash = createHash('sha256');
      const assets = files.map((f) => {
        const body = readFileSync(join(outDir, f));
        hash.update(f).update(body);
        return { url: f === 'index.html' ? '/' : `/${f}`, bytes: body.length };
      });
      const source = readFileSync(join(root, 'src/offline/sw.js'), 'utf8');
      hash.update(source);
      const manifest = JSON.stringify({ version: hash.digest('hex').slice(0, 12), assets });
      const parts = source.split('self.__MANIFEST__');
      if (parts.length !== 2) throw new Error('sw.js must contain self.__MANIFEST__ exactly once');
      writeFileSync(join(outDir, 'sw.js'), parts.join(manifest));
      const kb = Math.round(assets.reduce((n, a) => n + a.bytes, 0) / 1024);
      console.log(`precache: ${assets.length} files, ${kb} KB before compression`);
    },
  };
}
