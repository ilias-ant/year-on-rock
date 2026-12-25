// @vitest-environment happy-dom
import '../test/dom.ts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoLogbook } from '../shared/demo.ts';
import { App } from './App.tsx';
import { saveLogbook } from './data/db.ts';
import * as sources from './data/sources.ts';

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 50)));

afterEach(() => {
	history.replaceState(null, '', '/');
	vi.restoreAllMocks();
});

describe('App', () => {
	it('shows the landing page at once for a new visitor', async () => {
		render(<App hinted={false} />);
		expect(screen.getByRole('button', { name: 'Load demo data' })).toBeTruthy();
		await settle();
		expect(screen.getByRole('button', { name: 'Load demo data' })).toBeTruthy();
	});

	it('waits for a returning visitor’s logbook, then opens the year from the URL', async () => {
		await saveLogbook(demoLogbook());
		history.replaceState(null, '', '/?year=2025');
		render(<App hinted />);
		expect(screen.getByLabelText('Loading')).toBeTruthy();
		await screen.findByRole('button', { name: '2025', pressed: true }, { timeout: 5000 });
		fireEvent.click(screen.getByRole('button', { name: '2026' }));
		expect(location.search).toBe('?year=2026');
		expect(screen.getByRole('button', { name: '2026', pressed: true })).toBeTruthy();
	});

	it('falls back to the default year for a bad or missing year in the URL', async () => {
		await saveLogbook(demoLogbook());
		history.replaceState(null, '', '/?year=1066');
		render(<App hinted />);
		await screen.findByRole('button', { name: '2026', pressed: true }, { timeout: 5000 });
		history.replaceState(null, '', '/?year=abc');
	});

	it('says so when local storage cannot be opened', async () => {
		vi.spyOn(sources, 'openLogbook').mockRejectedValueOnce(new Error('This browser blocked local storage.'));
		render(<App hinted />);
		expect(await screen.findByText('This browser blocked local storage.')).toBeTruthy();
	});

	it('has a fallback message for odd storage failures', async () => {
		vi.spyOn(sources, 'openLogbook').mockRejectedValueOnce('weird');
		render(<App hinted />);
		expect(await screen.findByText('Could not open local storage.')).toBeTruthy();
	});
});
