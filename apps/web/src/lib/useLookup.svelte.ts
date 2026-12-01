import { onMount } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import {
	appCheckClient,
	isAbort,
	type CheckClient,
	type CheckEvent,
	type StreamOptions
} from './api';
import { loadRecent, rememberLabel, clearRecent as clearStoredRecent } from './recent';
import { hostOf, loadSelection, saveSelection, type SourceChoice } from './selection';
import { toLabel } from './rows';
import {
	announce,
	DEFAULT_FILTER,
	ALL_STATUSES,
	settlePending,
	tally,
	validate,
	visible,
	type Filter,
	type Row
} from './rows';

// POLL_MS spaces continuation requests. The scan is a server-side job, so the
// client is collecting pages, not waiting for work it could have done itself.
const POLL_MS = 120;

function queryParam(): string {
	if (typeof location === 'undefined') return '';
	return new URLSearchParams(location.search).get('q') ?? '';
}

function syncUrl(query: string) {
	const url = new URL(location.href);
	if (url.searchParams.get('q') === query) return;
	url.searchParams.set('q', query);
	history.pushState(null, '', url);
}

// Lookup owns the form state, the abort/generation guards that keep a stale
// stream from winning, and the query's URL persistence.
export class Lookup {
	input = $state(queryParam());
	rows = $state<Row[]>([]);
	// failure is a whole-scan problem (the engine never answered), not input
	// feedback: it is rendered as a notice, never attached to the search field.
	failure = $state('');
	loading = $state(false);
	// Seed from the URL so a shared ?q= link renders the results page straight
	// away, without a flash of the landing page.
	lastLabel = $state<string | null>(toLabel(queryParam()));
	filter = $state<Filter>([...DEFAULT_FILTER]);
	// selection is the user's source list; null means "use the default set",
	// which the first manifest resolves into a concrete list.
	selection = $state<string[] | null>(loadSelection());
	// sources is the static list of checkable rows for the picker; the chosen
	// ids live in `selection`, so a bulk toggle never rebuilds 500 objects.
	sources = $state<SourceChoice[]>([]);
	// defaults is the curated set the Reset button restores, sent with the
	// manifest so resetting does not have to wait for a scan.
	defaults = $state<string[]>([]);
	selectedIds = $derived(new SvelteSet(this.selection ?? []));
	sourcesTotal = $derived(this.sources.length);
	sourcesSelected = $derived(this.selection?.length ?? 0);
	// recent is the landing page's list of previous searches, newest first.
	recent = $state<string[]>(loadRecent());

	#controller: AbortController | null = null;
	#generation = 0;
	// attempts counts the automatic retries for the current check, so a
	// transient failure costs one silent rescan instead of a scary banner.
	#attempts = 0;
	// next is the page the server handed back: when set, the check is still
	// running and the client asks for the remainder instead of settling.
	#next: StreamOptions | null = null;
	#timer: ReturnType<typeof setTimeout> | null = null;
	// dirty marks a source-list change that still owes a scan, applied when the
	// picker closes.
	#dirty = false;
	#inFlight = 0;
	#client: CheckClient;

	constructor(client: CheckClient = appCheckClient) {
		this.#client = client;
	}

	// reset abandons any in-flight scan and clears the per-scan feedback.
	#reset(): void {
		this.#clearTimer();
		this.#dirty = false;
		this.#controller?.abort();
		this.#controller = null;
		this.#inFlight = 0;
		this.failure = '';
		this.filter = [...DEFAULT_FILTER];
	}

	// holdRows keeps the previous row slots mounted as pending until the
	// manifest arrives, so the document keeps its height and the browser cannot
	// clamp the scroll position to the top. Deferred rows stay deferred and are
	// hidden by the default filter.
	#holdRows(): void {
		if (!this.rows.length) return;
		this.rows = this.rows.map((row) =>
			row.status === 'unsupported'
				? row
				: { ...row, name: '', url: '', status: 'pending' as const, detail: undefined }
		);
	}

	check = ({ sync = true }: { sync?: boolean } = {}): void => {
		const label = validate(this.input);
		const generation = ++this.#generation;
		this.#reset();

		if (!label) {
			this.rows = [];
			this.lastLabel = null;
			this.loading = false;
			return;
		}

		if (sync) syncUrl(this.input.trim());
		this.recent = rememberLabel(label);

		this.#attempts = 0;
		this.#next = null;
		this.#clearTimer();
		this.#controller = new AbortController();
		this.lastLabel = label;
		this.loading = true;
		this.#holdRows();
		this.#stream(label, generation);
	};

	// select stores the new list without re-checking: the picker applies it when
	// it closes, so a bulk toggle never fights a scan the user cannot see yet.
	#select(ids: string[] | null): void {
		this.selection = ids;
		this.#dirty = true;
		saveSelection(ids);
	}

	// applySelection folds the new selection into the report after the picker
	// closes. It deliberately does not scan: a search starts from the button, so
	// sources the user just added appear as "not checked" until they ask again.
	applySelection = (): void => {
		if (!this.#dirty) return;
		this.#dirty = false;
		this.#syncRows();
	};

	// syncRows keeps every verdict the report already has for a still-selected
	// source, drops the rest, and adds the newly selected ones as unchecked.
	#syncRows(): void {
		if (!this.lastLabel) return;
		const selected = new SvelteSet(this.selection ?? []);
		const kept = this.rows.filter((row) => selected.has(row.id));
		const known = new SvelteSet(kept.map((row) => row.id));

		const added: Row[] = this.sources
			.filter((source) => selected.has(source.id) && !known.has(source.id))
			.map((source) => ({
				id: source.id,
				platform: source.id,
				platformName: source.platformName,
				name: this.lastLabel ?? '',
				url: source.url ?? '',
				status: 'unsupported' as const,
				paid: source.paid ?? false,
				stale: true
			}));

		this.rows = [...kept, ...added];
	}

	toggleSource = (id: string): void => {
		const current = this.selection ?? [];
		this.#select(current.includes(id) ? current.filter((each) => each !== id) : [...current, id]);
	};

	// setSources checks or unchecks a batch; the picker's header applies it to
	// the rows its search currently shows.
	setSources = (ids: string[], selected: boolean): void => {
		const next = new SvelteSet(this.selection ?? []);
		for (const id of ids) {
			if (selected) next.add(id);
			else next.delete(id);
		}
		this.#select([...next]);
	};

	// resetSources restores the curated default set instantly; the deferred scan
	// then confirms it.
	resetSources = (): void => {
		if (this.defaults.length) this.#select([...this.defaults]);
		else this.#select(null);
	};

	// stream runs one scan. The generation guard stops a stale stream from
	// writing rows once a newer check has started.
	#clearTimer(): void {
		if (this.#timer !== null) {
			clearTimeout(this.#timer);
			this.#timer = null;
		}
	}

	#stream(label: string, generation: number, continuing = false, options?: StreamOptions): void {
		const ac = this.#controller;
		if (!ac) return;
		let manifestReceived = false;
		// inFlight counts attempts, including a retry started from the previous
		// attempt's catch: loading must stay true until the last one settles, or
		// the retry gap renders one frame of "finished, no rows, no failure".
		this.#inFlight += 1;

		this.#client
			.stream(
				this.input.trim(),
				(event) => {
					if (generation !== this.#generation || ac.signal.aborted) return;
					if (event.type === 'manifest') {
						manifestReceived = true;
						// A continuation re-sends the same manifest; keep the rows
						// and the verdicts they already carry.
						if (continuing) return;
					}
					this.#apply(event, label);
				},
				ac.signal,
				{ sources: this.selection ?? undefined, ...options }
			)
			.then(() => {
				if (ac.signal.aborted || generation !== this.#generation) return;
				this.#finish(label, generation);
			})
			.catch((e) => {
				if (isAbort(e)) return;
				if (ac.signal.aborted || generation !== this.#generation) return;
				if (!manifestReceived) {
					// Nothing arrived, so this is a whole-scan failure. Retry once
					// silently: most of these are a blip, and a banner that appears
					// and disappears is worse than a slightly slower first row.
					if (this.#attempts === 0) {
						this.#attempts = 1;
						this.#stream(label, generation);
						return;
					}
					// The retained slots belong to the previous scan; do not show
					// them as unknown results for this one.
					this.rows = [];
					// Users get a plain message; the technical cause stays in the
					// console for bug reports.
					console.error('[namecada] scan failed before the manifest', e);
					this.failure = 'Couldn’t run the check.';
					return;
				}
				// A scan that fails after the manifest still knows every source;
				// mark the ones that never resolved so they are not stuck pending.
				this.rows = settlePending(this.rows);
			})
			.finally(() => {
				if (generation !== this.#generation) return;
				this.#inFlight = Math.max(0, this.#inFlight - 1);
				// A scheduled continuation keeps the check loading across the
				// gap between pages.
				if (this.#inFlight === 0 && this.#timer === null) this.loading = false;
			});
	}

	// finish closes one page. A pending page means the scan is still running
	// server-side: collect the rest. Only a scan that has no page left settles,
	// and only then can a row that never answered become unknown.
	#finish(label: string, generation: number): void {
		if (generation !== this.#generation) return;
		const next = this.#next;
		this.#next = null;
		if (next) {
			this.#timer = setTimeout(() => {
				this.#timer = null;
				this.#stream(label, generation, true, next);
			}, POLL_MS);
			return;
		}
		this.rows = settlePending(this.rows);
	}

	#apply(event: CheckEvent, label: string): void {
		if (event.type === 'manifest') {
			// The curated set comes with every manifest, so Reset is instant.
			if (event.defaults?.length) this.defaults = event.defaults;
			// Every row is in the picker; whether the app can check it is a result
			// concern, not a selection one.
			this.sources = event.sources.map((source) => ({
				id: source.id,
				platformName: source.platformName,
				host: hostOf(source.url),
				paid: source.paid,
				url: source.url
			}));
			const known = new SvelteSet(this.sources.map((source) => source.id));
			if (this.selection === null) {
				// The server picked the default set; adopt it so the picker and the
				// next scan work from the same concrete list.
				const picked = event.sources
					.filter((source) => source.selected !== false)
					.map((source) => source.id);
				this.selection = picked;
				saveSelection(picked);
			} else if (this.selection.some((id) => !known.has(id))) {
				// Drop ids a deleted source left behind.
				this.selection = this.selection.filter((id) => known.has(id));
			}
			// The report shows what the user asked for; a row without a provider
			// still appears, marked "not checked" by its status.
			this.rows = event.sources
				.filter((source) => source.selected !== false)
				.map((source) => ({
					id: source.id,
					platform: source.id,
					platformName: source.platformName,
					name: event.label || label,
					url: source.url,
					status: source.checked ? ('pending' as const) : ('unsupported' as const),
					paid: source.paid,
					detail: source.note
				}));
			return;
		}
		if (event.type === 'done') {
			// The page is complete; #finish runs once the stream closes.
			return;
		}
		if (event.type === 'pending') {
			this.#next = { scan: event.scan, cursor: event.cursor };
			return;
		}
		const next: Row = {
			id: event.id,
			platform: event.platform,
			platformName: event.platformName,
			name: event.name,
			url: event.url,
			status: event.status,
			detail: event.detail,
			paid: event.paid
		};
		this.rows = this.rows.some((row) => row.id === event.id)
			? this.rows.map((row) => (row.id === event.id ? next : row))
			: [...this.rows, next];
	}

	// retry re-runs the label that just failed, so a transient backend problem
	// costs one click instead of retyping the name. The URL already points at
	// this label, so there is nothing to sync first.
	retry = (): void => {
		this.check({ sync: false });
	};

	// clearRecent forgets the stored labels; the landing chips and the header
	// menu both read this list.
	clearRecent = (): void => {
		this.recent = clearStoredRecent();
	};

	// showAll widens the status filter to include deferred sources.
	showAll = (): void => {
		this.filter = [...ALL_STATUSES];
	};

	// goHome returns to the landing state without a reload: it abandons any
	// in-flight scan (so a late result cannot repopulate the page) and drops
	// the results, while pushing "/" so Back still returns to the report.
	goHome = (): void => {
		this.#reset();
		this.#generation += 1;
		this.input = '';
		this.rows = [];
		this.loading = false;
		this.lastLabel = null;
		if (typeof location !== 'undefined' && location.search) {
			history.pushState(null, '', location.pathname);
		}
	};

	searching = $derived(this.loading || this.rows.some((row) => row.status === 'pending'));

	// Selection is what is shown. Pending rows stay visible while a verdict
	// status is selected so the list does not empty and refill mid-scan.
	visibleRows = $derived(visible(this.rows, this.filter));

	counts = $derived(tally(this.rows));

	statusTotal = $derived(
		this.counts.available +
			this.counts.taken +
			this.counts.unknown +
			this.counts.invalid +
			this.counts.unsupported
	);

	visibleCounts = $derived(tally(this.visibleRows));

	// staleCount is how many selected sources have not been scanned since they
	// were added, so the report can offer the run they need.
	staleCount = $derived(this.rows.filter((row) => row.stale).length);

	announcement = $derived(announce(this.visibleRows, this.filter, this.searching));
}

export function useLookup(client: CheckClient = appCheckClient): Lookup {
	const lookup = new Lookup(client);

	onMount(() => {
		if (toLabel(lookup.input)) lookup.check({ sync: false });

		const onPop = () => {
			lookup.input = queryParam();
			lookup.check({ sync: false });
		};
		addEventListener('popstate', onPop);
		return () => removeEventListener('popstate', onPop);
	});

	return lookup;
}
