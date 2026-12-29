import type { IncomingMessage, ServerResponse } from 'node:http';
import type { createApi } from './index.ts';

/** Connects the API to a Node server: Vite on a laptop, or a Vercel function. */
export const nodeHandler = (api: ReturnType<typeof createApi>, options: { behindProxy: boolean }) => async (req: IncomingMessage, res: ServerResponse) => {
  const header = (name: string) => String(req.headers[name] ?? '').split(',')[0]!.trim();
  // Only a proxy we trust may say who the visitor is.
  const proto = options.behindProxy ? header('x-forwarded-proto') || 'https' : 'http';
  const host = (options.behindProxy && header('x-forwarded-host')) || header('host');
  const ip = (options.behindProxy && (header('x-real-ip') || header('x-forwarded-for'))) || req.socket.remoteAddress || 'unknown';

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 100_000) return void res.writeHead(413).end();
    chunks.push(chunk);
  }
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (value !== undefined && !name.startsWith(':')) headers.set(name, String(value));
  const reply = await api(new Request(new URL(req.url!, `${proto}://${host}`), { method: req.method, headers, body: size ? Buffer.concat(chunks) : undefined }), ip);
  res.writeHead(reply.status, Object.fromEntries(reply.headers));
  res.end(Buffer.from(await reply.arrayBuffer()));
};
