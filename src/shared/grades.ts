import { THECRAG_GRADE_SCORES } from './gradeScores.ts';
import type { Discipline } from './types.ts';

type System = keyof typeof THECRAG_GRADE_SCORES;

const LOOKUP: Record<System, Map<string, number>> = Object.fromEntries(
	Object.entries(THECRAG_GRADE_SCORES).map(([system, ladder]) => [
		system,
		new Map(ladder.map(([grade, score]) => [grade, score]))
	])
) as Record<System, Map<string, number>>;

/** Pick the first grade out of ranges/slashes such as `6a/+`, `V1/2`, `21-22`, `7a+ (sit)`. */
export function firstGrade(text: string): string {
	return text.trim().split(/\s|\/|–|-(?=\d)/)[0] ?? '';
}

/**
 * theCrag universal score for a grade label, or null when the system isn't one we know.
 * Covers French, Font, YDS, V-scale and Australian (Ewbank) labels.
 */
export function gradeScore(grade: string | null | undefined, discipline?: Discipline): number | null {
	if (!grade) return null;
	const g = firstGrade(grade);
	if (!g) return null;

	if (/^v(b|\d+)[+-]?$/i.test(g)) return LOOKUP.V.get(g.toUpperCase()) ?? null;
	if (/^5\.\d+[a-d]?$/i.test(g)) return LOOKUP.YDS.get(g.toLowerCase()) ?? null;
	if (/^[1-9][abc]\+?$/i.test(g)) {
		// Font is written uppercase (7A), French lowercase (7a). Boulders lean Font.
		const isFont = /[ABC]/.test(g) || discipline === 'boulder';
		return isFont
			? (LOOKUP.FB.get(g.toUpperCase()) ?? null)
			: (LOOKUP.FR.get(g.toLowerCase()) ?? null);
	}
	// Low Font grades are often written bare: 4, 4+, 5, 5+.
	const bareFont = discipline === 'boulder' ? g.match(/^([345])(\+?)$/) : null;
	if (bareFont) return LOOKUP.FB.get(`${bareFont[1]}${bareFont[2] ? 'C' : 'A'}`) ?? null;
	if (/^\d{1,2}$/.test(g)) return LOOKUP.AU.get(g) ?? null;
	return null;
}

export const BANDS = [
	{ id: 1, name: 'Beginner' },
	{ id: 2, name: 'Intermediate' },
	{ id: 3, name: 'Experienced' },
	{ id: 4, name: 'Expert' },
	{ id: 5, name: 'Elite' }
] as const;

/** theCrag bands are 100 points wide on the universal scale. */
export function bandOf(score: number | null): number | null {
	if (score == null || !Number.isFinite(score)) return null;
	return Math.min(5, Math.max(1, Math.floor(score / 100) + 1));
}

export function disciplineOf(style: string | null | undefined): Discipline {
	const s = (style ?? '').toLowerCase();
	if (s.includes('boulder') || s === 'highball') return 'boulder';
	if (s.includes('trad')) return 'trad';
	if (s.includes('sport')) return 'sport';
	return 'other';
}
