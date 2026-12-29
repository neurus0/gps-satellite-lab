import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

it('uses no clock, network, page or unseeded randomness', () => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const files = readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
  expect(files.length).toBeGreaterThan(4);
  for (const f of files) expect(readFileSync(root + f, 'utf8'), f).not.toMatch(/Math\.random|\bDate\b|performance\.|\bfetch\(|\bwindow\b|\bdocument\b/);
});
