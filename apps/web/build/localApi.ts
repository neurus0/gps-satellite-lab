import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { runnerImport, type Connect, type Plugin } from 'vite';

/** Answers /api on this laptop from an in-memory database, for development and tests. Never part of the built site. */
export function localApi(): Plugin {
  const attach = (middlewares: Connect.Server) => {
    let ready: ReturnType<typeof start> | undefined;
    // Vite loads it, because older Node versions can't run TypeScript by themselves.
    const start = async () => {
      const file = fileURLToPath(new URL('../../../packages/server/src/local.ts', import.meta.url));
      return (await runnerImport<typeof import('@lab/server/local')>(file)).module.localApi();
    };
    middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
      if (!req.url?.startsWith('/api/')) return next();
      ready ??= start();
      ready.then((api) => api.handle(req, res)).catch((e) => {
        console.error(e);
        res.writeHead(500).end();
      });
    });
  };
  return { name: 'local-api', configureServer: (s) => attach(s.middlewares), configurePreviewServer: (s) => attach(s.middlewares) };
}
