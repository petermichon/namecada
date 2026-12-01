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

/** SourceFilter is the picker's state: a query, a selected-only view, and the
 * ids currently ticked. */
export type SourceFilter = {
	query: string;
	onlySelected: boolean;
	selectedIds: ReadonlySet<string>;
};

/**
 * filterSources narrows the source list to what the picker shows. The
 * selected-only view is a projection, not a reordering, so ticking a row never
 * moves another one under the user's finger.
 */
export function filterSources(sources: SourceChoice[], filter: SourceFilter): SourceChoice[] {
	return sources.filter(
		(source) =>
			(!filter.onlySelected || filter.selectedIds.has(source.id)) &&
			matchesSource(source, filter.query)
	);
}
