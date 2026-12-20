import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { parse } from 'csv-parse/sync';
import { Hono } from 'hono';
import { demoLogbook } from '../src/shared/demo.ts';
import { fromCsvRow } from '../src/shared/normalize.ts';
import type { Ascent, Status } from '../src/shared/types.ts';
import { availableYears, computeWrapped, defaultYear } from '../src/shared/wrapped.ts';
import { clearLogbook, loadLogbook, saveLogbook } from './store.ts';
import { fetchLogbook } from './thecrag.ts';

const app = new Hono();
const apiKey = () => process.env.THECRAG_API_KEY?.trim() ?? '';
const MAX_CSV_BYTES = 25 * 1024 * 1024;

// Mutations need a custom header, which a cross-site form or fetch can't send without CORS.
app.use('/api/*', async (c, next) => {
	if (c.req.method !== 'GET' && c.req.header('x-requested-with') !== 'climbing-wrapped')
		return c.json({ error: 'Missing request header.' }, 403);
	await next();
});

async function status(): Promise<Status> {
	const book = await loadLogbook();
	return {
		source: book?.source ?? null,
		syncedAt: book?.syncedAt ?? null,
		ascentCount: book?.ascents.length ?? 0,
		years: book ? availableYears(book.ascents) : [],
		apiKeyConfigured: apiKey() !== ''
	};
}

app.get('/api/status', async (c) => c.json(await status()));

let syncing: Promise<unknown> | null = null;
app.post('/api/sync', async (c) => {
	if (!apiKey()) return c.json({ error: 'Set THECRAG_API_KEY in .env and restart to sync.' }, 400);
	if (syncing) return c.json({ error: 'A sync is already running.' }, 409);
	try {
		syncing = fetchLogbook(apiKey());
		const { profile, ascents } = (await syncing) as Awaited<ReturnType<typeof fetchLogbook>>;
		if (!ascents.length) return c.json({ error: 'theCrag returned no ascents for this key.' }, 502);
		await saveLogbook({ source: 'api', syncedAt: new Date().toISOString(), profile, ascents });
		return c.json(await status());
	} catch (e) {
		return c.json({ error: e instanceof Error ? e.message : 'Sync failed.' }, 502);
	} finally {
		syncing = null;
	}
});

app.post('/api/import/csv', async (c) => {
	const size = Number(c.req.header('content-length') ?? 0);
	if (size > MAX_CSV_BYTES) return c.json({ error: 'That file is over 25 MB.' }, 413);
	const text = await c.req.text();
	if (text.length > MAX_CSV_BYTES) return c.json({ error: 'That file is over 25 MB.' }, 413);
	let rows: Record<string, string>[];
	try {
		rows = parse(text, { columns: true, skip_empty_lines: true, relax_column_count: true, bom: true });
	} catch {
		return c.json({ error: "That doesn't look like a theCrag logbook CSV export." }, 400);
	}
	const ascents = rows.map(fromCsvRow).filter((a): a is Ascent => a != null);
	if (!ascents.length)
		return c.json({ error: "No ascents found. Export your logbook as CSV from theCrag and upload that file." }, 400);
	const previous = await loadLogbook();
	// A CSV has no profile; keep a synced one if we have it.
	await saveLogbook({
		source: 'csv',
		syncedAt: new Date().toISOString(),
		profile: previous?.profile ?? null,
		ascents
	});
	return c.json(await status());
});

app.post('/api/demo', async (c) => {
	await saveLogbook(demoLogbook());
	return c.json(await status());
});

app.delete('/api/data', async (c) => {
	await clearLogbook();
	return c.json(await status());
});

app.get('/api/wrapped', async (c) => {
	const book = await loadLogbook();
	if (!book?.ascents.length) return c.json({ error: 'No logbook loaded yet.' }, 404);
	const asked = Number(c.req.query('year'));
	const year = Number.isInteger(asked) && asked > 1900 ? asked : defaultYear(book.ascents);
	if (year == null) return c.json({ error: 'No dated ascents in this logbook.' }, 404);
	return c.json(computeWrapped(book.ascents, book.profile, year));
});

if (process.env.NODE_ENV === 'production') {
	app.use('/*', serveStatic({ root: './dist' }));
	app.get('*', serveStatic({ path: './dist/index.html' }));
}

const port = Number(process.env.PORT ?? (process.env.NODE_ENV === 'production' ? 5180 : 5181));
const hostname = process.env.HOST ?? '127.0.0.1';
serve({ fetch: app.fetch, port, hostname }, (info) => {
	console.log(`climbing-wrapped API listening on http://${hostname}:${info.port}`);
});
