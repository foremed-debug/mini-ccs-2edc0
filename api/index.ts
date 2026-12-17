// Vercel function: every /api/* request is rewritten here (see vercel.json). Needs DATABASE_URL (e.g. Neon).
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
const app = createApp(await openDb());

export default { fetch: app.fetch };
