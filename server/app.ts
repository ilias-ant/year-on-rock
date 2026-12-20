/** The only server route: a stateless pass-through to theCrag's logbook API. Shared by Node and Workers. */
import { Hono } from 'hono';
import { fetchLogbookPage, KEY_HEADER } from './thecrag.ts';

export const app = new Hono();

// A custom header can't be sent cross-site without a CORS preflight, which we never grant, so other
// sites can't drive this endpoint from a visitor's browser.
app.use('/api/*', async (c, next) => {
	if (c.req.header('x-requested-with') !== 'year-on-rock') return c.json({ error: 'Missing request header.' }, 403);
	await next();
});

app.get('/api/thecrag/ascents', (c) => fetchLogbookPage(c.req.header(KEY_HEADER)?.trim() ?? '', Number(c.req.query('page'))));

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404));
