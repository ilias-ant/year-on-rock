/** Local Node server: the same API as the Worker, plus the built app in production mode. */
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { app } from './app.ts';

if (process.env.NODE_ENV === 'production') {
	app.use('/*', serveStatic({ root: './dist' }));
	app.get('*', serveStatic({ path: './dist/index.html' }));
}

const port = Number(process.env.PORT ?? (process.env.NODE_ENV === 'production' ? 5180 : 5181));
const hostname = process.env.HOST ?? '127.0.0.1';
serve({ fetch: app.fetch, port, hostname }, (info) => {
	console.log(`year-on-rock listening on http://${hostname}:${info.port}`);
});
