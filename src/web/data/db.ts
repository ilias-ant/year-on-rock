/** The logbook lives in this browser's IndexedDB: one record, replaced on every import. */
import type { Logbook } from '../../shared/types.ts';

const DB = 'year-on-rock';
const STORE = 'logbook';
const KEY = 'current';

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB, 1);
		req.onupgradeneeded = () => req.result.createObjectStore(STORE);
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error ?? new Error('This browser blocked local storage.'));
	});
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
	const db = await open();
	try {
		return await new Promise<T>((resolve, reject) => {
			const req = fn(db.transaction(STORE, mode).objectStore(STORE));
			req.onsuccess = () => resolve(req.result as T);
			req.onerror = () => reject(req.error ?? new Error('Could not use local storage.'));
		});
	} finally {
		db.close();
	}
}

export const loadLogbook = async () => (await tx<Logbook | undefined>('readonly', (s) => s.get(KEY))) ?? null;
export const saveLogbook = (book: Logbook) => tx<void>('readwrite', (s) => s.put(book, KEY));
export const clearLogbook = () => tx<void>('readwrite', (s) => s.delete(KEY));
