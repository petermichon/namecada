<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import XIcon from '@lucide/svelte/icons/x';
	import { Input } from '$lib/components/ui/input/index.js';

	export type PickerSource = {
		id: string;
		platformName: string;
	};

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
	let allBox = $state<HTMLInputElement | null>(null);
	// The list can hold every source, so only the rows near the viewport are
	// rendered: a bulk toggle then touches a screenful of inputs, not 500.
	const ROW = 32;
	const OVERSCAN = 8;
	let scroller = $state<HTMLElement | null>(null);
	let scrollTop = $state(0);
	let viewport = $state(0);

	const filtered = $derived.by(() => {
		const need = query.trim().toLowerCase();
		if (!need) return sources;
		return sources.filter(
			(source) =>
				source.platformName.toLowerCase().includes(need) || source.id.toLowerCase().includes(need)
		);
	});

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
		onclose();
	}

	// A new query restarts the list at the top, so the window never points past
	// the matches.
	function resetScroll() {
		scrollTop = 0;
		if (scroller) scroller.scrollTop = 0;
	}

	// The header box summarises the visible rows: checked when all of them are
	// selected, a dash when only some are.
	$effect(() => {
		if (!allBox) return;
		allBox.indeterminate = pickedVisible > 0 && pickedVisible < filtered.length;
	});
</script>

<svelte:window
	onkeydown={(event) => {
		if (open && event.key === 'Escape') close();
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
			class="absolute inset-0 bg-background/70"
			aria-label="Close"
			onclick={close}
		></button>

		<div
			class="relative z-10 mt-4 flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col rounded-xl border border-border bg-card shadow-lg sm:mt-6"
		>
			<header class="flex items-center justify-between border-b border-border px-4 py-3">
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
				<Input bind:value={query} placeholder="Search sources…" autofocus oninput={resetScroll} />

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
						<span class="truncate">Select all</span>
					</label>
					<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
						{selected} of {sources.length}
					</span>
					<button
						type="button"
						onclick={onreset}
						class="shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						Reset
					</button>
				</div>

				<div
					bind:this={scroller}
					bind:clientHeight={viewport}
					onscroll={(event) => (scrollTop = event.currentTarget.scrollTop)}
					class="-mx-2 min-h-0 flex-1 overflow-y-auto pt-1"
				>
					<div style:height="{padTop}px"></div>
					<ul>
						{#each windowRows as source (source.id)}
							<li>
								<label
									class="flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm hover:bg-muted"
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
								No sources match “{query}”.
							</li>
						{/each}
					</ul>
					<div style:height="{padBottom}px"></div>
				</div>
			</div>
		</div>
	</div>
{/if}
