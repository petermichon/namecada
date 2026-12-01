// The source picker's search. On a phone every keystroke is expensive, so the
// match is deliberately forgiving: the row's label, its id and its public host
// all count, and punctuation is ignored on a second pass.

import type { SourceChoice } from './selection';

const fold = (value: string) => value.trim().toLowerCase();

// compact drops spacing and punctuation so "git lab" and "npm.js" still land.
const compact = (value: string) => fold(value).replace(/[^a-z0-9]/g, '');

/**
 * matchesSource reports whether the query names this row, by platform name, id
 * or host. "npmjs", "npm.js" and "git hub" all find their source.
 */
export function matchesSource(source: SourceChoice, query: string): boolean {
	const need = fold(query);
	if (!need) return true;

	const fields = [source.platformName, source.id, source.host ?? ''].map(fold);
	if (fields.some((field) => field.includes(need))) return true;

	// A query of punctuation alone ("...") has nothing left to compare.
	const squashed = compact(need);
	if (!squashed) return false;
	return fields.some((field) => compact(field).includes(squashed));
}

/**
 * filterSources narrows the list to the query. Order is left alone here; the
 * picker decides where the ticked rows go.
 */
export function filterSources(sources: SourceChoice[], query: string): SourceChoice[] {
	return sources.filter((source) => matchesSource(source, query));
}

// groupOf keeps the list opening on "A": letters first, digits next, and the
// punctuation-led names — the TLD rows — last, where a leading dot reads as
// "not a platform" rather than as a sorting accident.
function groupOf(name: string): number {
	const first = name.charAt(0);
	if (first === '.') return 2;
	if (first >= '0' && first <= '9') return 1;
	return 0;
}

// byName sorts on the display name, ignoring case, with the id as a tie
// breaker so two equal names keep a stable position.
function byName(a: SourceChoice, b: SourceChoice): number {
	const group = groupOf(a.platformName) - groupOf(b.platformName);
	if (group !== 0) return group;

	const left = a.platformName.toLowerCase();
	const right = b.platformName.toLowerCase();
	if (left !== right) return left < right ? -1 : 1;
	if (a.id === b.id) return 0;
	return a.id < b.id ? -1 : 1;
}

/**
 * orderSources floats the sources that were already ticked when the panel
 * opened, then sorts both blocks alphabetically. It is deliberately a snapshot
 * rather than a live read of the selection: sorting on every tick would move
 * the row out from under the finger that just tapped it.
 */
export function orderSources(sources: SourceChoice[], pinned: ReadonlySet<string>): SourceChoice[] {
	return sources.toSorted(
		(a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id)) || byName(a, b)
	);
}
