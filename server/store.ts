import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Logbook } from '../src/shared/types.ts';

const FILE = resolve(process.env.DATA_PATH ?? './data/logbook.json');

let cache: Logbook | null | undefined;

export async function loadLogbook(): Promise<Logbook | null> {
	if (cache !== undefined) return cache;
	try {
		cache = JSON.parse(await readFile(FILE, 'utf8')) as Logbook;
	} catch {
		cache = null;
	}
	return cache;
}

export async function saveLogbook(logbook: Logbook): Promise<void> {
	await mkdir(dirname(FILE), { recursive: true });
	const tmp = `${FILE}.tmp`;
	await writeFile(tmp, JSON.stringify(logbook), { mode: 0o600 });
	await rename(tmp, FILE);
	cache = logbook;
}

export async function clearLogbook(): Promise<void> {
	await rm(FILE, { force: true });
	cache = null;
}
