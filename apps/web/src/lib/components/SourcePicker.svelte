<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import { Input } from '$lib/components/ui/input/index.js';

	export type PickerSource = {
		id: string;
		platformName: string;
		selected: boolean;
	};

	let {
		sources,
		selected,
		ontoggle,
		onall,
		onnone,
		ondefaults
	}: {
		sources: PickerSource[];
		selected: number;
		ontoggle: (id: string) => void;
		onall: () => void;
		onnone: () => void;
		ondefaults: () => void;
	} = $props();

	let open = $state(false);
	let query = $state('');

	const filtered = $derived.by(() => {
		const need = query.trim().toLowerCase();
		if (!need) return sources;
		return sources.filter(
			(source) =>
				source.platformName.toLowerCase().includes(need) || source.id.toLowerCase().includes(need)
		);
	});

	function close() {
		open = false;
		query = '';
	}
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
					class="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				>
					Done
				</button>
			</header>

			<div class="flex min-h-0 flex-1 flex-col gap-3 px-4 py-3">
				<Input bind:value={query} placeholder="Search sources…" autofocus />

				<div class="flex items-center gap-1 text-sm">
					<button
						type="button"
						onclick={onall}
						class="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
					>
						All
					</button>
					<button
						type="button"
						onclick={onnone}
						class="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
					>
						None
					</button>
					<button
						type="button"
						onclick={ondefaults}
						class="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
					>
						Defaults
					</button>
					<span class="ml-auto text-xs text-muted-foreground tabular-nums">
						{selected} of {sources.length}
					</span>
				</div>

				<ul class="-mx-2 min-h-0 flex-1 overflow-y-auto">
					{#each filtered as source (source.id)}
						<li>
							<label
								class="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
							>
								<input
									type="checkbox"
									class="size-4 shrink-0 accent-foreground"
									checked={source.selected}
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
			</div>
		</div>
	</div>
{/if}
