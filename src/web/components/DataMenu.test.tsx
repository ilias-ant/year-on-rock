// @vitest-environment happy-dom
import '../../test/dom.ts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Status } from '../../shared/types.ts';
import { DataMenu, KeyForm } from './DataMenu.tsx';
import { Setup } from './Setup.tsx';

vi.mock('../data/sources.ts', () => ({
	clearAll: vi.fn(async () => {}),
	importCsv: vi.fn(async () => {}),
	loadDemo: vi.fn(async () => {}),
	savedKey: vi.fn(() => 'saved-key-123'),
	syncFromTheCrag: vi.fn(async () => {})
}));
vi.mock('../lazy.ts', () => ({ loadReview: vi.fn(async () => ({})) }));
const sources = await import('../data/sources.ts');
const { loadReview } = await import('../lazy.ts');

const status: Status = { source: 'api', syncedAt: null, ascentCount: 1234, years: [2026], hasSavedKey: false };
const onChanged = vi.fn();
const click = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole('button', { name })));
const csv = new File(['x'], 'log.csv', { type: 'text/csv' });
const chooseFile = (files: File[]) =>
	act(async () => void fireEvent.change(document.querySelector('input[type=file]')!, { target: { files } }));

beforeEach(() => {
	onChanged.mockReset();
	vi.mocked(sources.syncFromTheCrag).mockReset().mockResolvedValue();
});
afterEach(() => vi.unstubAllGlobals());

describe('DataMenu', () => {
	it('describes where the logbook came from', () => {
		const { rerender } = render(<DataMenu status={status} onChanged={onChanged} />);
		expect(screen.getByText(/1,234 ascents from theCrag API/)).toBeTruthy();
		rerender(<DataMenu status={{ ...status, source: 'csv' }} onChanged={onChanged} />);
		expect(screen.getByText(/from a theCrag CSV export/)).toBeTruthy();
		rerender(<DataMenu status={{ ...status, source: '8a' }} onChanged={onChanged} />);
		expect(screen.getByText(/from an 8a.nu CSV export/)).toBeTruthy();
		rerender(<DataMenu status={{ ...status, source: 'demo' }} onChanged={onChanged} />);
		expect(screen.getByText(/from demo data/)).toBeTruthy();
	});

	it('syncs straight away with a remembered key, showing progress', async () => {
		let report: (done: number, total: number) => void = () => {};
		let finish: () => void = () => {};
		vi.mocked(sources.syncFromTheCrag).mockImplementation((_key, _remember, onProgress) => {
			report = onProgress!;
			return new Promise<void>((resolve) => (finish = resolve));
		});
		render(<DataMenu status={{ ...status, hasSavedKey: true }} onChanged={onChanged} />);
		await click('Sync from theCrag');
		expect(sources.syncFromTheCrag).toHaveBeenCalledWith('saved-key-123', true, expect.any(Function));
		act(() => report(250, 1000));
		expect(document.querySelector('summary')?.textContent).toBe('Syncing 250 of 1000…');
		await act(async () => finish());
		expect(onChanged).toHaveBeenCalled();
		expect(document.querySelector('summary')?.textContent).toBe('Data');
	});

	it('asks for a key when none is remembered', async () => {
		render(<DataMenu status={status} onChanged={onChanged} />);
		await click('Sync with an API key');
		expect(screen.getByLabelText('Logbook Read API key')).toBeTruthy();
	});

	it('imports a CSV, loads the demo, and clears only after confirming', async () => {
		render(<DataMenu status={status} onChanged={onChanged} />);
		await click('Import CSV export');
		await chooseFile([csv]);
		expect(sources.importCsv).toHaveBeenCalledWith(csv);
		await chooseFile([]);
		expect(sources.importCsv).toHaveBeenCalledTimes(1);
		await click('Load demo data');
		expect(sources.loadDemo).toHaveBeenCalled();
		vi.stubGlobal('confirm', () => false);
		await click('Clear data');
		expect(sources.clearAll).not.toHaveBeenCalled();
		vi.stubGlobal('confirm', () => true);
		await click('Clear data');
		expect(sources.clearAll).toHaveBeenCalled();
	});

	it('shows failures, and keeps going when the dashboard chunk fails to preload', async () => {
		vi.mocked(loadReview).mockRejectedValueOnce(new Error('offline'));
		vi.mocked(sources.loadDemo).mockRejectedValueOnce(new Error('Storage is full.')).mockRejectedValueOnce('weird');
		render(<DataMenu status={status} onChanged={onChanged} />);
		await click('Load demo data');
		expect(screen.getByRole('alert').textContent).toBe('Storage is full.');
		await click('Load demo data');
		expect(screen.getByRole('alert').textContent).toBe('Something went wrong.');
		expect(onChanged).not.toHaveBeenCalled();
	});
});

describe('KeyForm', () => {
	it('syncs the trimmed key, remembering it only when ticked', async () => {
		render(<KeyForm onChanged={onChanged} />);
		const submit = screen.getByRole('button', { name: 'Sync my logbook' }) as HTMLButtonElement;
		expect(submit.disabled).toBe(true);
		fireEvent.change(screen.getByLabelText('Logbook Read API key'), { target: { value: '  my-key-123  ' } });
		fireEvent.click(screen.getByLabelText(/Remember on this/));
		await act(async () => void fireEvent.submit(submit.form!));
		expect(sources.syncFromTheCrag).toHaveBeenCalledWith('my-key-123', true, expect.any(Function));
		const report = vi.mocked(sources.syncFromTheCrag).mock.calls[0][2]!;
		act(() => report(1, 2));
	});

	it('shows why a sync failed', async () => {
		vi.mocked(sources.syncFromTheCrag).mockRejectedValueOnce(new Error('theCrag rejected this API key.'));
		render(<KeyForm onChanged={onChanged} compact />);
		fireEvent.change(screen.getByLabelText('Logbook Read API key'), { target: { value: 'bad-key-123' } });
		await act(async () => void fireEvent.submit(screen.getByRole('button', { name: 'Sync my logbook' }).closest('form')!));
		const input = screen.getByLabelText('Logbook Read API key');
		expect(screen.getByRole('alert').textContent).toBe('theCrag rejected this API key.');
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
		// Editing the key clears the complaint.
		fireEvent.change(input, { target: { value: 'better-key-123' } });
		expect(screen.queryByRole('alert')).toBeNull();
		expect(input.getAttribute('aria-invalid')).toBe('false');
		expect(input.getAttribute('aria-describedby')).toBeNull();
	});

	it('does nothing for a blank key', async () => {
		render(<KeyForm onChanged={onChanged} inline />);
		fireEvent.change(screen.getByLabelText('Logbook Read API key'), { target: { value: '   ' } });
		await act(async () => void fireEvent.submit(screen.getByRole('button', { name: 'Sync' }).closest('form')!));
		expect(sources.syncFromTheCrag).not.toHaveBeenCalled();
	});
});

describe('Setup', () => {
	it('offers CSV, sync, and demo, with the code link and the photo credit', async () => {
		const scrollTo = vi.fn();
		vi.stubGlobal('scrollTo', scrollTo);
		let finish: () => void = () => {};
		vi.mocked(sources.importCsv).mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
		const { unmount } = render(<Setup onChanged={onChanged} />);
		expect(screen.getByText('CC BY-NC-SA 2.0')).toBeTruthy();
		expect(screen.getByRole('link', { name: 'Open source on GitHub' }).getAttribute('href')).toBe(
			'https://github.com/ilias-ant/year-on-rock'
		);
		await chooseFile([csv]);
		expect(screen.getByRole('button', { name: 'Importing…' })).toBeTruthy();
		await act(async () => finish());
		await click('Demo');
		expect(sources.loadDemo).toHaveBeenCalled();
		vi.mocked(sources.loadDemo).mockRejectedValueOnce(new Error('No space left.'));
		await click('Demo');
		expect(screen.getByRole('alert').textContent).toBe('No space left.');
		unmount();
		expect(scrollTo).toHaveBeenCalledWith(0, 0);
	});
});
