export type Status = 'available' | 'taken' | 'unknown' | 'invalid';

export interface ProviderResult {
	id: string;
	platform: string;
	platformName: string;
	name: string;
	url: string;
	status: Status;
	detail?: string;
	paid: boolean;
}

// toLabel normalises what the user typed. Whether a name can exist on a given
// source is the engine's job; the input itself accepts anything.
export function toLabel(input: string): string | null {
	const value = input.trim().toLowerCase();
	return value || null;
}

export interface Row {
	id: string;
	platform: string;
	platformName: string;
	name: string;
	url: string;
	status: Status | 'pending' | 'unsupported';
	detail?: string;
	paid: boolean;
	// stale marks a row the user just selected and that has not been scanned
	// since; it reads as "not checked" but the reason is the missing run.
	stale?: boolean;
}

// FilterStatus is what the chips offer. `invalid` is not one of them: the
// source cannot hold the name, so the answer to "can I register it" is still
// no, and the row shows the reason inline instead.
export type FilterStatus = 'available' | 'taken' | 'unknown' | 'unsupported';

// A filter is the set of statuses to keep. An empty set means no selection,
// which shows every row (the default), so `available + not checked` unions
// those two and hides the rest.
export type Filter = FilterStatus[];

export type Counts = {
	available: number;
	taken: number;
	unknown: number;
	unsupported: number;
};

// validate turns raw input into a label. Any non-empty text is allowed: the
// engine reports per-source invalidity in the results. Blank input is simply
// not a search, so there is nothing to report.
export function validate(input: string): string | null {
	return toLabel(input);
}

// The default view is every verdict the report can carry, including sources we
// could not check: the list only holds what the user selected, so hiding an
// uncheckable row would silently drop a source they asked for. An invalid name
// folds into `taken` (see matchesStatus): it is a "no" too, and the row carries
// its reason instead of a status of its own.
export const DEFAULT_FILTER: Filter = ['available', 'taken', 'unknown', 'unsupported'];

// Order rows alphabetically by their display name, independent of status, so
// the list stays stable as results stream in. Ties break on the provider URL so
// the order is deterministic regardless of arrival order — domains sort by TLD
// (.ai .app .com .dev .io .org) and Hex sorts packages/ before users/.
export function byPlatformName(a: Row, b: Row): number {
	if (a.platformName < b.platformName) return -1;
	if (a.platformName > b.platformName) return 1;
	if (a.url < b.url) return -1;
	if (a.url > b.url) return 1;
	return 0;
}

export function matchesStatus(row: Row, filter: Filter): boolean {
	if (filter.length === 0) return false;
	// A name the source cannot hold is unavailable, not a status of its own.
	if (row.status === 'invalid') return filter.includes('taken');
	if (filter.includes(row.status as FilterStatus)) return true;
	// Pending rows stay visible while a verdict is selected, but not when the
	// only thing asked for is the not-checked rows.
	return row.status === 'pending' && filter.some((status) => status !== 'unsupported');
}

// tally counts the verdicts; pending rows are not a verdict, and invalid names
// count as unavailable because that is the user-facing answer.
export function tally(rows: Row[]): Counts {
	const counts: Counts = { available: 0, taken: 0, unknown: 0, unsupported: 0 };
	for (const row of rows) {
		if (row.status === 'pending') continue;
		counts[row.status === 'invalid' ? 'taken' : row.status]++;
	}
	return counts;
}

export function settlePending(rows: Row[]): Row[] {
	return rows.map((row) =>
		row.status === 'pending' ? { ...row, status: 'unknown' as const, detail: 'unreachable' } : row
	);
}

// visible is what the list shows: the status filter applied, in stable order.
export function visible(rows: Row[], filter: Filter): Row[] {
	if (filter.length === 0) return [];
	return rows.filter((row) => matchesStatus(row, filter)).toSorted(byPlatformName);
}

// announce is the screen-reader summary of the current selection.
export function announce(visible: Row[], filter: Filter, searching: boolean): string {
	if (searching) return '';
	if (filter.length === 0) return 'No statuses selected.';
	const counts = tally(visible);
	const summary = `${counts.available} available, ${counts.taken} unavailable, ${counts.unknown} unknown`;
	const notChecked = counts.unsupported ? `, ${counts.unsupported} not checked` : '';
	return `${visible.length} shown. ${summary}${notChecked}`;
}
