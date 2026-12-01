<script lang="ts">
	import InfoIcon from '@lucide/svelte/icons/info';
	import { Button } from '$lib/components/ui/button/index.js';

	// A mini about page in a popover: what the app does, and the one caveat that
	// belongs to every verdict it prints.
	let open = $state(false);
	let root = $state<HTMLDivElement | null>(null);
	let trigger = $state<HTMLElement | null>(null);
	const panelId = $props.id();

	function close(returnFocus = false) {
		open = false;
		if (returnFocus) trigger?.focus();
	}

	function onPointerDown(event: PointerEvent) {
		if (!open) return;
		if (root && !root.contains(event.target as Node)) close();
	}

	function onKeydown(event: KeyboardEvent) {
		if (!open || event.key !== 'Escape') return;
		event.stopPropagation();
		close(true);
	}
</script>

<svelte:window onpointerdown={onPointerDown} onkeydown={onKeydown} />

<div class="relative" bind:this={root}>
	<Button
		variant="ghost"
		size="icon"
		class="size-10 rounded-lg text-muted-foreground hover:text-foreground sm:size-9"
		bind:ref={trigger}
		aria-label="About Namecada"
		aria-expanded={open}
		aria-controls={panelId}
		onclick={() => (open = !open)}
	>
		<InfoIcon class="size-4" />
	</Button>

	{#if open}
		<div
			id={panelId}
			role="dialog"
			aria-label="About Namecada"
			class="absolute top-full right-0 z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-3.5 shadow-lg"
		>
			<p class="text-sm font-semibold">One name, every source.</p>
			<p class="mt-1.5 text-sm leading-5 text-muted-foreground">
				Namecada checks a single name against the domains, usernames and package registries that
				carry it, in one pass.
			</p>
			<p class="mt-2 text-sm leading-5 text-muted-foreground">
				Every check runs live. No accounts, no tracking, nothing stored.
			</p>

			<p class="mt-2 text-sm leading-5 text-muted-foreground">
				Some sources can’t be checked automatically — sites behind a login, sites that block bots,
				and sites that answer the same for every name.
			</p>

			<p class="mt-3 flex items-start gap-1.5 text-xs leading-5 text-muted-foreground">
				<InfoIcon class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
				<span>Availability doesn’t guarantee you can register the name.</span>
			</p>
		</div>
	{/if}
</div>
