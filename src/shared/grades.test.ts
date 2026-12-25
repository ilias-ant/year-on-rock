import { describe, expect, it } from 'vitest';
import { disciplineOf, firstGrade, gradeScore } from './grades.ts';
import { classifyTick } from './ticks.ts';

describe('gradeScore edge cases', () => {
	it('gives no score for missing or blank grades', () => {
		expect(gradeScore(null)).toBeNull();
		expect(gradeScore(undefined)).toBeNull();
		expect(gradeScore('')).toBeNull();
		expect(gradeScore('   ')).toBeNull();
	});

	it('gives no score for grades past the end of a known ladder', () => {
		expect(gradeScore('V99')).toBeNull();
		expect(gradeScore('5.16a')).toBeNull();
		expect(gradeScore('9C')).toBeNull();
		expect(gradeScore('9c+')).toBeNull();
		expect(gradeScore('40')).toBeNull();
	});

	it('reads bare low Font grades on boulders, and bare numbers elsewhere as Ewbank', () => {
		expect(gradeScore('4', 'boulder')).toBe(gradeScore('4A'));
		expect(gradeScore('4+', 'boulder')).toBe(gradeScore('4C'));
		expect(gradeScore('4', 'sport')).toBe(gradeScore('4'));
		expect(gradeScore('6', 'boulder')).toBe(gradeScore('6', 'sport'));
	});

	it('takes the first grade of a range', () => {
		expect(firstGrade(' 21-22 ')).toBe('21');
		expect(firstGrade('7a+ (sit)')).toBe('7a+');
		expect(firstGrade('V1/2')).toBe('V1');
	});
});

describe('disciplineOf', () => {
	it('maps theCrag gear styles to a discipline', () => {
		expect(disciplineOf('Boulder')).toBe('boulder');
		expect(disciplineOf('highball')).toBe('boulder');
		expect(disciplineOf('Trad')).toBe('trad');
		expect(disciplineOf('Sport')).toBe('sport');
		expect(disciplineOf('Aid')).toBe('other');
		expect(disciplineOf(null)).toBe('other');
		expect(disciplineOf(undefined)).toBe('other');
	});
});

describe('classifyTick', () => {
	it('treats a missing or unknown tick as other, and not a send', () => {
		expect(classifyTick(null)).toEqual({ kind: 'other', isSend: false });
		expect(classifyTick('Dogged it')).toEqual({ kind: 'other', isSend: false });
	});

	it('normalises dashes and underscores', () => {
		expect(classifyTick('Ground-up_onsight')).toEqual({ kind: 'onsight', isSend: true });
		expect(classifyTick('hang-dog')).toEqual({ kind: 'hangdog', isSend: false });
	});
});
