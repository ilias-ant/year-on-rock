import { describe, expect, it } from 'vitest';
import { validKey } from './apiKey.ts';

describe('validKey', () => {
	it('refuses what cannot be a key and lets the rest through', () => {
		expect(['', 'abcde', 'abc def123', 'a'.repeat(201), 'abcdéfgh12'].map(validKey)).toEqual([false, false, false, false, false]);
		expect(['abc123def456gh78', 'a'.repeat(200)].map(validKey)).toEqual([true, true]);
	});
});
