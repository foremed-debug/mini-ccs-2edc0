import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Serves the API from the dev server, with an embedded database in .data/ (no Postgres needed locally). */
const api = (): Plugin => ({
  name: 'ccs-api',
  apply: 'serve',
  async configureServer(server) {
    if (process.env.VITEST) return;
    const { getRequestListener } = await import('@hono/node-server');
    const { openDb } = await server.ssrLoadModule('/server/db.ts');
    const { createApp } = await server.ssrLoadModule('/server/app.ts');
    const dir = process.env.DATABASE_URL ? undefined : '.data/pglite';
    const { resolve } = await import('node:path');
    server.config.logger.info(`  ➜  Database: ${dir ? resolve(dir) : 'DATABASE_URL'}`);
    const handle = getRequestListener(createApp(await openDb(undefined, dir)).fetch);
    server.middlewares.use((req, res, next) => (req.url?.startsWith('/api/') ? handle(req, res) : next()));
  },
});

export default defineConfig({ plugins: [react(), api()] });
