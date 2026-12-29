// Makes backup/Space-Lab-Backup.html: every lab and demonstration in one file that opens with a double-click.
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const web = join(root, 'apps/web');
const work = await mkdtemp(join(tmpdir(), 'space-lab-backup-'));
process.env.VITE_MADE = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

try {
  await build({
    root: web, mode: 'backup', configFile: false, logLevel: 'warn', plugins: [react(), tailwindcss()],
    build: { outDir: work, emptyOutDir: true, copyPublicDir: false, modulePreload: false, rollupOptions: { input: join(web, 'backup.html') } },
  });
  const assets = await readdir(join(work, 'assets'));
  const only = (end) => {
    const found = assets.filter((f) => f.endsWith(end));
    if (found.length !== 1) throw new Error(`Expected one ${end} file, found ${found.length}`);
    return readFile(join(work, 'assets', found[0]), 'utf8');
  };
  let css = await only('.css');
  for (const [address, name] of new Map([...css.matchAll(/\/fonts\/([\w-]+\.woff2)/g)].map((m) => [m[0], m[1]]))) {
    css = css.replaceAll(address, `data:font/woff2;base64,${(await readFile(join(web, 'public/fonts', name))).toString('base64')}`);
  }
  // A closing tag inside the code would end the script early.
  const js = (await only('.js')).replaceAll('</script', '<\\/script');
  const icon = (await readFile(join(web, 'public/icon.svg'))).toString('base64');
  // The policy blocks every network request, so the file can't come to depend on the internet by accident.
  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Space Lab Backup</title>
<link rel="icon" href="data:image/svg+xml;base64,${icon}">
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script type="module">${js}</script>
</body>
</html>
`;
  const out = join(root, 'backup');
  await mkdir(out, { recursive: true });
  await writeFile(join(out, 'Space-Lab-Backup.html'), page);
  console.log(`backup/Space-Lab-Backup.html is ready, ${Math.round(page.length / 1024)} KB`);
} finally {
  await rm(work, { recursive: true, force: true });
}
