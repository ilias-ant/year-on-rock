/** Parse theCrag's logbook CSV export. Runs in the browser: the file never leaves the device. */
import { parse } from 'csv-parse/browser/esm/sync';
import { fromCsvRow } from './normalize.ts';
import type { Ascent, Profile } from './types.ts';

export const MAX_CSV_BYTES = 25 * 1024 * 1024;

export function parseCsvLogbook(text: string): Ascent[] {
	if (text.length > MAX_CSV_BYTES) throw new Error('That file is over 25 MB.');
	let rows: Record<string, string>[];
	try {
		rows = parse(text, { columns: true, skip_empty_lines: true, relax_column_count: true, bom: true });
	} catch {
		throw new Error("That doesn't look like a theCrag logbook CSV export.");
	}
	const ascents = rows.map(fromCsvRow).filter((a): a is Ascent => a != null);
	if (!ascents.length) throw new Error('No ascents found. Export your logbook as CSV from theCrag and upload that file.');
	return ascents;
}

/**
 * theCrag names exports `JANE_DOE-logbook-2026-12-20.csv`; that's the only place a CSV carries
 * the climber's name. Renamed files simply have no name.
 */
export function profileFromCsvFileName(fileName: string): Profile | null {
	const m = fileName.match(/^(.+?)-logbook-\d{4}-\d{2}-\d{2}(?: \(\d+\))?\.csv$/i);
	if (!m) return null;
	const name = m[1]
		.split(/[_\s]+/)
		.filter(Boolean)
		.map((w) => w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase())
		.join(' ')
		.slice(0, 60);
	return name ? { name, login: null, avatar: null, country: null } : null;
}
