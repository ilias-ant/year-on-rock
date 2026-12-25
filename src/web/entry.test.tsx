// @vitest-environment happy-dom
import '../test/dom.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';

const createRoot = vi.fn(() => ({ render: vi.fn() }));
const hydrateRoot = vi.fn();
vi.mock('react-dom/client', () => ({ createRoot, hydrateRoot }));

/** Run main.tsx against a page with this #root content and head-script state. */
async function boot(rootHtml: string, hinted: boolean) {
	vi.resetModules();
	createRoot.mockClear();
	hydrateRoot.mockClear();
	document.body.innerHTML = `<div id="root">${rootHtml}</div>`;
	document.documentElement.classList.toggle('has-logbook', hinted);
	await import('./main.tsx');
	return document.getElementById('root')!;
}

afterEach(() => document.documentElement.classList.remove('has-logbook'));

describe('client entry', () => {
	it('hydrates the prerendered landing page for a new visitor', async () => {
		const root = await boot('<main class="setup"></main>', false);
		expect(hydrateRoot).toHaveBeenCalledWith(root, expect.anything());
		expect(createRoot).not.toHaveBeenCalled();
	});

	it('drops the landing page and renders afresh for a returning visitor', async () => {
		const root = await boot('<main class="setup"></main>', true);
		expect(root.childElementCount).toBe(0);
		expect(document.documentElement.classList.contains('has-logbook')).toBe(false);
		expect(createRoot).toHaveBeenCalledWith(root);
	});

	it('renders from scratch on the dev server, where nothing is prerendered', async () => {
		await boot('', false);
		expect(createRoot).toHaveBeenCalled();
		expect(hydrateRoot).not.toHaveBeenCalled();
	});
});
