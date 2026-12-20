import { describe, expect, it } from 'vitest';
import { profileFromCsvFileName } from './csv.ts';

describe('profileFromCsvFileName', () => {
	it('reads the climber name theCrag puts in the export file name', () => {
		expect(profileFromCsvFileName('JANE_DOE-logbook-2026-12-20.csv')?.name).toBe('Jane Doe');
		expect(profileFromCsvFileName('JANE_DOE-logbook-2026-12-20 (1).csv')?.name).toBe('Jane Doe');
		expect(profileFromCsvFileName('jane-logbook-2026-01-02.CSV')?.name).toBe('Jane');
	});

	it('gives no name for renamed files', () => {
		expect(profileFromCsvFileName('logbook.csv')).toBeNull();
		expect(profileFromCsvFileName('my climbs 2026.csv')).toBeNull();
	});
});
