import type { TickKind } from './types.ts';

const KINDS: [RegExp, TickKind][] = [
	[/^(ground ?up )?onsight$/, 'onsight'],
	[/^(ground ?up )?flash$/, 'flash'],
	[/^(ground ?up )?red ?point$/, 'redpoint'],
	[/^pink ?point$/, 'pinkpoint'],
	[/^(top ?rope|toprope)( (clean|onsight|flash))?$/, 'toprope'],
	[/^second( clean)?$/, 'second'],
	[/solo/, 'solo'],
	[/^hang ?dog$/, 'hangdog'],
	[/^(attempt|working|retreat|dab|hit|target|mark|top ?rope with rest|second with rest)$/, 'attempt'],
	[/^(tick|send|clean|repeat|lead|all free with rest)$/, 'send']
];

/** Kinds that count as a clean send. Top rope and seconding count too, as volume. */
const SENDS = new Set<TickKind>([
	'onsight',
	'flash',
	'redpoint',
	'pinkpoint',
	'send',
	'toprope',
	'second',
	'solo'
]);

export function classifyTick(tick: string | null | undefined): { kind: TickKind; isSend: boolean } {
	const key = (tick ?? '').trim().toLowerCase().replace(/[-_]/g, ' ');
	const kind = KINDS.find(([re]) => re.test(key))?.[1] ?? 'other';
	return { kind, isSend: SENDS.has(kind) };
}

export const TICK_LABELS: Record<TickKind, string> = {
	onsight: 'Onsight',
	flash: 'Flash',
	redpoint: 'Redpoint',
	pinkpoint: 'Pinkpoint',
	send: 'Clean send',
	toprope: 'Top rope',
	second: 'Second',
	solo: 'Solo',
	hangdog: 'Hang dog',
	attempt: 'Attempt',
	other: 'Other'
};
