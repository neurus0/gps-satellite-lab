import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PLACES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
];

/**
 * Chrome with only the page attached. Playwright also attaches to service workers, and that
 * intermittently stops Chrome from switching to a new one. Plain Chrome switched 11 times out of 11.
 *
 * The profile goes in the system temp folder: inside the project its paths pass Windows' 260-character
 * limit, and Chrome then can't save the offline copy.
 */
export async function plainChrome() {
  const exe = PLACES.find((p) => p && existsSync(p));
  if (!exe) throw new Error('Chrome not found. Set CHROME_PATH.');
  const profile = await mkdtemp(join(tmpdir(), 'vsel-'));
  const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', `--user-data-dir=${profile}`, 'about:blank']);

  const until = async <T>(what: string, read: () => Promise<T>, ms = 10_000): Promise<NonNullable<T>> => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const value = await read().catch(() => undefined);
      if (value) return value as NonNullable<T>;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Timed out: ${what}`);
  };

  const port = await until('Chrome to start', async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
  const target = (await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()) as { webSocketDebuggerUrl: string };
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (socket.onopen = r));
  let id = 0;
  const waiting = new Map<number, (message: any) => void>();
  socket.onmessage = (m) => {
    const message = JSON.parse(String(m.data));
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  };
  const send = (method: string, params: object) =>
    new Promise<any>((r) => {
      waiting.set(++id, r);
      socket.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression: string) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

  return {
    run,
    open: (url: string) => send('Page.navigate', { url }),
    type: (text: string) => send('Input.insertText', { text }),
    /** Wait until a page expression is true. */
    see: (expression: string) => until(expression, () => run(expression)),
    close: async () => {
      const ended = new Promise((r) => chrome.once('exit', r));
      socket.close();
      chrome.kill();
      await ended;
      // Chrome's helpers can hold files for a moment. A leftover temp folder is harmless.
      await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
    },
  };
}
