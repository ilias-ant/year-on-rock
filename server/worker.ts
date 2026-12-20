/** Cloudflare Workers entry. Static files come from the assets binding; only /api/* reaches this code. */
import { app } from './app.ts';

export default app;
