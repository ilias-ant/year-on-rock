/**
 * Browser test setup: import first in any test that renders React or touches storage
 * (alongside `// @vitest-environment happy-dom`). Gives each test a clean DOM, storage,
 * and a controllable IntersectionObserver.
 */
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

/** Every IntersectionObserver created during the test; call `enter()` to scroll its targets into view. */
export const observers: { targets: Element[]; enter: () => void; disconnected: boolean }[] = [];

class FakeIntersectionObserver {
	private entry: (typeof observers)[number];
	constructor(callback: IntersectionObserverCallback) {
		const entry = {
			targets: [] as Element[],
			disconnected: false,
			enter: () =>
				callback(
					entry.targets.map((target) => ({ isIntersecting: true, target }) as IntersectionObserverEntry),
					this as never
				)
		};
		this.entry = entry;
		observers.push(entry);
	}
	observe(el: Element) {
		this.entry.targets.push(el);
	}
	disconnect() {
		this.entry.disconnected = true;
	}
}
globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;

/** Make `prefers-reduced-motion` report `reduce` (true) or not. */
export function setReducedMotion(reduce: boolean) {
	window.matchMedia = ((query: string) => ({ matches: reduce && query.includes('reduce'), media: query })) as typeof window.matchMedia;
}

afterEach(async () => {
	cleanup();
	observers.length = 0;
	localStorage.clear();
	setReducedMotion(false);
	await new Promise<void>((resolve) => {
		const req = indexedDB.deleteDatabase('year-on-rock');
		req.onsuccess = req.onerror = req.onblocked = () => resolve();
	});
});
