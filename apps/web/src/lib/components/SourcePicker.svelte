<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import XIcon from '@lucide/svelte/icons/x';
	import { Input } from '$lib/components/ui/input/index.js';
	import type { SourceChoice } from '$lib/selection';
	import { filterSources } from '$lib/source-search';

	export type PickerSource = SourceChoice;

	let {
		sources,
		selected,
		selectedIds,
		ontoggle,
		onall,
		onnone,
		onreset,
		onclose
	}: {
		sources: PickerSource[];
		selected: number;
		selectedIds: Set<string>;
		ontoggle: (id: string) => void;
		onall: (ids: string[]) => void;
		onnone: (ids: string[]) => void;
		onreset: () => void;
		onclose: () => void;
	} = $props();

	let open = $state(false);
	let query = $state('');
	let onlySelected = $state(false);
	let allBox = $state<HTMLInputElement | null>(null);
	let field = $state<HTMLElement | null>(null);
	// The list can hold every source, so only the rows near the viewport are
	// rendered: a bulk toggle then touches a screenful of inputs, not 500.
	const ROW = 32;
	const OVERSCAN = 8;
	let scroller = $state<HTMLElement | null>(null);
	let scrollTop = $state(0);
	let viewport = $state(0);

	const filtered = $derived(filterSources(sources, { query, onlySelected, selectedIds }));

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
		onlySelected = false;
		onclose();
	}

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

	// The selected-only view is a projection of the same list, so the window
	// restarts rather than pointing past a shorter set.
	function toggleSelected() {
		onlySelected = !onlySelected;
		resetScroll();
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
		// Escape empties the query before it closes the panel, so a desktop user
		// does not lose a filter they were still working with.
		if (searching) clearQuery();
		else close();
	}}
/>

<button
	type="button"
	aria-haspopup="dialog"
	aria-expanded={open}
	aria-label="Choose sources, {selected} of {sources.length} selected"
	onclick={() => (open = true)}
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
						class="h-10 appearance-none rounded-lg pr-11 [&::-webkit-search-cancel-button]:appearance-none"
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
						type="button"
						aria-pressed={onlySelected}
						onclick={toggleSelected}
						title="Show only the selected sources"
						class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-transparent px-2 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs"
					>
						<span>Selected</span>
						<span class="min-w-[2ch] text-right font-semibold tabular-nums">{selected}</span>
					</button>
					<button
						type="button"
						onclick={onreset}
						title="Restore the default source selection"
						class="-mr-2 inline-flex min-h-9 shrink-0 items-center rounded-md px-2 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						Defaults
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
								</label>
							</li>
						{:else}
							<li class="px-2 py-6 text-center text-sm text-muted-foreground">
								{#if searching}
									<p>No sources match “{query}”.</p>
									<p class="mt-1">Try a name, an id, or a site.</p>
								{:else if onlySelected}
									<p>Nothing is selected yet.</p>
									<p class="mt-1">Untick “Selected” to see all {sources.length}.</p>
								{/if}
							</li>
						{/each}
					</ul>
					<div style:height="{padBottom}px"></div>
				</div>
			</div>
		</div>
	</div>
{/if}
