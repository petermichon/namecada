// The checked sources are a user preference, not part of the URL: a shared link
// should not carry someone else's selection.

const KEY = 'namecada.sources';

/** SourceChoice is one row of the source picker. */
export type SourceChoice = { id: string; platformName: string; selected: boolean };

/** loadSelection returns the stored ids, or null for "use the default set". */
export function loadSelection(): string[] | null {
	try {
		const raw = localStorage.getItem(KEY);
		if (raw === null) return null;
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return null;
		return parsed.filter((id): id is string => typeof id === 'string');
	} catch {
		return null;
	}
}

export function saveSelection(ids: string[] | null): void {
	try {
		if (ids === null) {
			localStorage.removeItem(KEY);
			return;
		}
		localStorage.setItem(KEY, JSON.stringify(ids));
	} catch {
		// Storage is optional; the session still works without it.
	}
}
