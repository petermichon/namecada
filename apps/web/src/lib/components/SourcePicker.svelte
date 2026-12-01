<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import DollarSignIcon from '@lucide/svelte/icons/dollar-sign';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import XIcon from '@lucide/svelte/icons/x';
	import { Input } from '$lib/components/ui/input/index.js';
	import type { SourceChoice } from '$lib/selection';
	import { filterSources, orderSources } from '$lib/source-search';

	export type PickerSource = SourceChoice;

	let {
		sources,
		selected,
		selectedIds,
		defaults,
		ontoggle,
		onall,
		onnone,
		onreset,
		onclose
	}: {
		sources: PickerSource[];
		selected: number;
		selectedIds: Set<string>;
		defaults: string[];
		ontoggle: (id: string) => void;
		onall: (ids: string[]) => void;
		onnone: (ids: string[]) => void;
		onreset: () => void;
		onclose: () => void;
	} = $props();

	let open = $state(false);
	let query = $state('');
	// pinned is the selection as it was when the panel opened. Ticked rows float
	// to the top from that snapshot, so a tap never moves the row under the
	// finger; the order catches up the next time the panel opens.
	let pinned = $state<ReadonlySet<string>>(new Set());
	let allBox = $state<HTMLInputElement | null>(null);
	let field = $state<HTMLElement | null>(null);
	// The selection a restore would replace, kept only while the confirmation is
	// open so the panel can name what is at stake.
	let confirming = $state(false);
	let cancelButton = $state<HTMLButtonElement | null>(null);
	let restoreButton = $state<HTMLButtonElement | null>(null);
	// The list can hold every source, so only the rows near the viewport are
	// rendered: a bulk toggle then touches a screenful of inputs, not 500.
	const ROW = 32;
	const OVERSCAN = 8;
	let scroller = $state<HTMLElement | null>(null);
	let scrollTop = $state(0);
	let viewport = $state(0);

	const filtered = $derived(orderSources(filterSources(sources, query), pinned));

	// searching is true once the query narrows the list, which changes what the
	// header line reports and whether the clear button is offered.
	const searching = $derived(query.trim() !== '');

	const start = $derived(
		Math.max(0, Math.min(filtered.length, Math.floor(scrollTop / ROW) - OVERSCAN))
	);
	const windowRows = $derived(
		filtered.slice(start, start + Math.ceil(viewport / ROW) + OVERSCAN * 2)
	);
	const padTop = $derived(start * ROW);
	const padBottom = $derived(Math.max(0, (filtered.length - start - windowRows.length) * ROW));

	const pickedVisible = $derived(filtered.filter((source) => selectedIds.has(source.id)).length);

	function close() {
		open = false;
		query = '';
		confirming = false;
		onclose();
	}

	// Opening snapshots the selection, which is what decides the order for the
	// whole session in the panel.
	function openPanel() {
		pinned = new Set(selectedIds);
		confirming = false;
		open = true;
	}

	// The restore replaces the whole selection, so it asks first. Focus lands on
	// Cancel: the safe answer is the one under the thumb that opened the panel.
	function askRestore() {
		confirming = true;
	}

	// Closing the panel unmounts the button that had focus, so focus goes back
	// to the control that opened it rather than to the page.
	function cancelRestore() {
		confirming = false;
		restoreButton?.focus();
	}

	function restoreDefaults() {
		confirming = false;
		onreset();
		// The selection just snapped back to the default set, so the order has to
		// follow it; leaving the old snapshot in place shows a block of unticked
		// rows that are no longer the selection.
		pinned = new Set(defaults);
		resetScroll();
		restoreButton?.focus();
	}

	$effect(() => {
		if (confirming) cancelButton?.focus();
	});

	// A new query restarts the list at the top, so the window never points past
	// the matches.
	function resetScroll() {
		scrollTop = 0;
		if (scroller) scroller.scrollTop = 0;
	}

	// Tapping clear must not drop the phone keyboard, so the field takes focus
	// back once the query is empty.
	function clearQuery() {
		query = '';
		resetScroll();
		field?.focus();
	}

	// The dialog overlays the page but does not remove it from the scroll chain.
	// `html` is the root scroller (app.css gives it `overflow-y: scroll`), so the
	// lock has to land there: body overflow only propagates to the viewport when
	// the root's overflow is `visible`, which here it is not. The stable
	// scrollbar gutter keeps the page from shifting when it goes.
	$effect(() => {
		if (!open) return;
		const root = document.documentElement;
		const previous = root.style.overflow;
		root.style.overflow = 'hidden';
		return () => {
			root.style.overflow = previous;
		};
	});

	// The header box summarises the visible rows: checked when all of them are
	// selected, a dash when only some are.
	$effect(() => {
		if (!allBox) return;
		allBox.indeterminate = pickedVisible > 0 && pickedVisible < filtered.length;
	});
</script>

<svelte:window
	onkeydown={(event) => {
		if (!open || event.key !== 'Escape') return;
		// Escape backs out of the confirmation first, then empties the query, and
		// only then closes the panel.
		if (confirming) cancelRestore();
		else if (searching) clearQuery();
		else close();
	}}
/>

<button
	type="button"
	aria-haspopup="dialog"
	aria-expanded={open}
	aria-label="Choose sources, {selected} of {sources.length} selected"
	onclick={openPanel}
	title="Choose sources"
	class="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-medium shadow-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
>
	<ListChecksIcon class="size-4 text-muted-foreground" aria-hidden="true" />
	<span class="tabular-nums">{selected}</span>
	<ChevronDownIcon class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
</button>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6"
		role="dialog"
		aria-modal="true"
		aria-label="Choose sources"
	>
		<button
			type="button"
			class="absolute inset-0 touch-none bg-background/70"
			aria-label="Close"
			onclick={close}
		></button>

		<div
			class="relative z-10 flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col rounded-xl border border-border bg-card shadow-lg sm:max-h-[calc(100dvh-3rem)]"
		>
			<header class="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
				<h2 class="text-sm font-semibold">Sources</h2>
				<button
					type="button"
					onclick={close}
					aria-label="Close"
					class="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				>
					<XIcon class="size-4" aria-hidden="true" />
				</button>
			</header>

			<div class="flex min-h-0 flex-1 flex-col px-4 py-3">
				<div class="relative">
					<Input
						bind:value={query}
						bind:ref={field}
						type="search"
						class="h-10 appearance-none rounded-lg pr-11 focus-visible:border-foreground/25 focus-visible:ring-0 [&::-webkit-search-cancel-button]:appearance-none"
						placeholder="Filter sources"
						aria-label="Filter sources"
						spellcheck="false"
						autocomplete="off"
						autocapitalize="off"
						autofocus
						oninput={resetScroll}
					/>
					{#if searching}
						<button
							type="button"
							onclick={clearQuery}
							aria-label="Clear filter"
							class="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-4xl text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
						>
							<XIcon class="size-4" aria-hidden="true" />
						</button>
					{/if}
				</div>

				<div class="-mx-2 mt-3 flex items-center gap-3 border-b border-border px-2 pt-3 pb-2.5">
					<label
						class="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium"
					>
						<input
							bind:this={allBox}
							type="checkbox"
							class="size-4 shrink-0 accent-foreground"
							checked={filtered.length > 0 && pickedVisible === filtered.length}
							onchange={(event) => {
								if (event.currentTarget.checked) {
									onall(filtered.map((source) => source.id));
								} else {
									onnone(filtered.map((source) => source.id));
								}
							}}
						/>
						<span class="truncate">
							{#if searching}
								Select all {filtered.length}
								{filtered.length === 1 ? 'match' : 'matches'}
							{:else}
								Select all {sources.length}
							{/if}
						</span>
					</label>
					<span class="sr-only" aria-live="polite">
						{searching ? `${filtered.length} ${filtered.length === 1 ? 'match' : 'matches'}` : ''}
					</span>
					<button
						bind:this={restoreButton}
						type="button"
						onclick={askRestore}
						aria-haspopup="dialog"
						title="Restore the default source selection"
						class="-mr-2.5 inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-muted"
					>
						Restore defaults
					</button>
				</div>

				<div
					bind:this={scroller}
					bind:clientHeight={viewport}
					onscroll={(event) => (scrollTop = event.currentTarget.scrollTop)}
					class="-mx-2 min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1"
				>
					<div style:height="{padTop}px"></div>
					<ul>
						{#each windowRows as source (source.id)}
							<li>
								<label
									class="flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm transition-colors hover:bg-muted active:bg-muted"
								>
									<input
										type="checkbox"
										class="size-4 shrink-0 accent-foreground"
										checked={selectedIds.has(source.id)}
										onchange={() => ontoggle(source.id)}
									/>
									<span class="truncate">{source.platformName}</span>
									{#if source.paid}
										<span class="flex shrink-0 items-center text-warning" aria-hidden="true">
											<DollarSignIcon class="size-3.5" />
										</span>
									{/if}
								</label>
							</li>
						{:else}
							<li class="px-2 py-6 text-center text-sm text-muted-foreground">
								<p>No sources match “{query}”.</p>
								<p class="mt-1">Try a name, an id, or a site.</p>
							</li>
						{/each}
					</ul>
					<div style:height="{padBottom}px"></div>
				</div>
			</div>
		</div>

		{#if confirming}
			<div class="fixed inset-0 z-[60] flex items-center justify-center p-4">
				<button
					type="button"
					class="absolute inset-0 touch-none bg-background/80"
					aria-label="Cancel"
					onclick={cancelRestore}
				></button>

				<div
					role="alertdialog"
					aria-modal="true"
					aria-labelledby="restore-title"
					aria-describedby="restore-body"
					class="relative z-10 w-full max-w-sm rounded-xl border border-border bg-card p-4 shadow-lg"
				>
					<h2 id="restore-title" class="text-base font-semibold">Restore the default sources?</h2>
					<p id="restore-body" class="mt-1.5 text-sm leading-5 text-pretty text-muted-foreground">
						Your selection of {selected}
						{selected === 1 ? 'source' : 'sources'} is replaced by the default set of
						{defaults.length}.
					</p>
					<div class="mt-4 flex justify-end gap-2">
						<button
							bind:this={cancelButton}
							type="button"
							onclick={cancelRestore}
							class="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-muted"
						>
							Cancel
						</button>
						<button
							type="button"
							onclick={restoreDefaults}
							class="inline-flex min-h-10 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-primary/70"
						>
							Restore
						</button>
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}
