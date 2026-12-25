import { afterEach, describe, expect, it, vi } from 'vitest';

const serve = vi.fn();
const serveStatic = vi.fn(() => async () => {});
vi.mock('@hono/node-server', () => ({ serve }));
vi.mock('@hono/node-server/serve-static', () => ({ serveStatic }));

/** Load the entry fresh with these environment variables. */
async function start(env: Record<string, string | undefined>) {
	vi.resetModules();
	serve.mockClear();
	serveStatic.mockClear();
	for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
	await import('./index.ts');
	return serve.mock.calls[0];
}

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe('local Node server', () => {
	it('serves only the API on localhost in development', async () => {
		const [options] = await start({ NODE_ENV: 'development', PORT: undefined, HOST: undefined });
		expect(options).toMatchObject({ port: 5181, hostname: '127.0.0.1' });
		expect(serveStatic).not.toHaveBeenCalled();
	});

	it('also serves the built app in production, and logs where it listens', async () => {
		const log = vi.spyOn(console, 'log').mockImplementation(() => {});
		const [options, onListen] = await start({ NODE_ENV: 'production', PORT: undefined, HOST: undefined });
		expect(options).toMatchObject({ port: 5180, hostname: '127.0.0.1' });
		expect(serveStatic).toHaveBeenCalledWith({ root: './dist' });
		onListen({ port: 5180 });
		expect(log).toHaveBeenCalledWith('year-on-rock listening on http://127.0.0.1:5180');
	});

	it('honours PORT and HOST', async () => {
		const [options] = await start({ NODE_ENV: 'production', PORT: '9000', HOST: '0.0.0.0' });
		expect(options).toMatchObject({ port: 9000, hostname: '0.0.0.0' });
	});
});

describe('Worker entry', () => {
	it('exports the shared Hono app', async () => {
		const [{ default: worker }, { app }] = await Promise.all([import('./worker.ts'), import('./app.ts')]);
		expect(worker).toBe(app);
	});
});
