/** Canonical logbook shapes shared by the server (normalisers) and the web app. */

export type Discipline = 'sport' | 'trad' | 'boulder' | 'other';

export type TickKind =
	| 'onsight'
	| 'flash'
	| 'redpoint'
	| 'pinkpoint'
	| 'send'
	| 'toprope'
	| 'second'
	| 'solo'
	| 'hangdog'
	| 'attempt'
	| 'other';

export interface RouteTag {
	category: string;
	name: string;
}

export interface Place {
	id: string | null;
	name: string;
	url: string | null;
	lat: number | null;
	lon: number | null;
}

/**
 * One logged ascent. Notes/comments are deliberately not part of this shape:
 * they are private on theCrag and the year review never needs them.
 */
export interface Ascent {
	id: string;
	/** Calendar day the climb happened, `YYYY-MM-DD`. */
	date: string;
	tick: string | null;
	kind: TickKind;
	isSend: boolean;
	/** Tries recorded on this ascent (theCrag `numberAttempts`), when known. */
	tries: number | null;
	url: string | null;
	quality: string | null;
	partners: string[];
	route: {
		id: string;
		name: string;
		grade: string | null;
		/** theCrag universal difficulty score (≈100 points per band); null when unknown. */
		score: number | null;
		discipline: Discipline;
		style: string | null;
		heightM: number | null;
		stars: number | null;
		url: string | null;
		tags: RouteTag[];
	};
	crag: Place | null;
	sector: Place | null;
	country: string | null;
}

export interface Profile {
	name: string | null;
	login: string | null;
	avatar: string | null;
	country: string | null;
}

/** `csv` is theCrag's CSV export; `8a` is 8a.nu's. */
export type DataSource = 'api' | 'csv' | '8a' | 'demo';

export interface Logbook {
	source: DataSource;
	syncedAt: string;
	profile: Profile | null;
	ascents: Ascent[];
}

export interface Status {
	source: DataSource | null;
	syncedAt: string | null;
	ascentCount: number;
	years: number[];
	/** A theCrag API key is remembered in this browser, so Sync needs no prompt. */
	hasSavedKey: boolean;
}
