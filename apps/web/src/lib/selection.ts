// The checked sources are a user preference, not part of the URL: a shared link
// should not carry someone else's selection.

const KEY = 'namecada.sources';

/** SourceChoice is one row of the source picker. */
export type SourceChoice = {
	id: string;
	platformName: string;
	// host is the public page's hostname, so the search finds "npmjs" or
	// "crates.io" rather than only the id someone has to guess.
	host?: string;
	// paid marks a source whose registration costs money, so the picker can say
	// so before the scan does.
	paid?: boolean;
	// url is the source's public page for the current label, which is what a
	// newly selected row shows before it has been checked.
	url?: string;
};

/** hostOf returns the hostname of a public page, or undefined without a URL. */
export function hostOf(url: string): string | undefined {
	try {
		const host = new URL(url).host.toLowerCase();
		return host.startsWith('www.') ? host.slice(4) : host;
	} catch {
		return undefined;
	}
}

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
