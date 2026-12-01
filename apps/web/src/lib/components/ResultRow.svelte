<script lang="ts">
	import BanIcon from '@lucide/svelte/icons/ban';
	import CheckCircle2Icon from '@lucide/svelte/icons/check-circle-2';
	import CircleMinusIcon from '@lucide/svelte/icons/circle-minus';
	import DollarSignIcon from '@lucide/svelte/icons/dollar-sign';
	import HelpCircleIcon from '@lucide/svelte/icons/help-circle';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import XCircleIcon from '@lucide/svelte/icons/x-circle';
	import type { Row } from '$lib/rows';

	const STATUS: Record<
		Row['status'],
		{ text: string; cls: string; Icon?: typeof CheckCircle2Icon }
	> = {
		available: { text: 'available', cls: 'text-success', Icon: CheckCircle2Icon },
		taken: { text: 'unavailable', cls: 'text-destructive', Icon: XCircleIcon },
		unknown: { text: 'unknown', cls: 'text-warning', Icon: HelpCircleIcon },
		invalid: { text: 'invalid', cls: 'text-muted-foreground', Icon: BanIcon },
		unsupported: { text: 'not checked', cls: 'text-muted-foreground', Icon: CircleMinusIcon },
		pending: { text: 'checking', cls: 'text-muted-foreground' }
	};

	let { row }: { row: Row } = $props();

	const pending = $derived(row.status === 'pending');
	const status = $derived(STATUS[row.status]);
	const text = $derived(row.url.replace(/^https?:\/\//, ''));
	// A row that is still checking or already taken is de-emphasised.
	const muted = $derived(pending || row.status === 'taken');
	const Icon = $derived(status.Icon);
</script>

{#snippet paidTag()}
	{#if row.paid}
		<span class="flex shrink-0 items-center text-warning" title="Paid to register">
			<DollarSignIcon class="size-3.5" aria-hidden="true" />
			<span class="sr-only">Paid to register</span>
		</span>
	{/if}
{/snippet}

<li class="result-row">
	<a
		href={row.url}
		target="_blank"
		rel="noopener noreferrer"
		class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-md px-2 py-2 transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]"
	>
		<span
			class="col-start-1 row-start-1 flex min-w-0 items-center gap-1.5 text-sm font-medium text-muted-foreground"
		>
			<span class="truncate">{row.platformName}</span>
			{@render paidTag()}
		</span>

		<div
			class="col-start-1 row-start-2 flex min-w-0 items-center gap-2 sm:col-start-2 sm:row-start-1"
		>
			<span class="truncate text-sm {muted ? 'text-muted-foreground' : 'text-foreground'}">
				{text}
			</span>
			{#if row.detail}
				<span class="hidden shrink-0 text-sm text-muted-foreground sm:inline">{row.detail}</span>
			{/if}
		</div>

		{#if row.detail && row.status === 'unsupported'}
			<span class="col-start-1 row-start-3 -mt-0.5 text-xs text-muted-foreground sm:hidden">
				{row.detail}
			</span>
		{/if}

		<span
			class="col-start-2 row-span-2 row-start-1 flex items-center gap-1.5 justify-self-end text-sm sm:col-start-3 sm:row-span-1 {status.cls}"
		>
			{#if pending}
				<LoaderCircleIcon
					class="size-3.5 shrink-0 animate-spin motion-reduce:animate-none"
					aria-hidden="true"
				/>
			{:else if Icon}
				<Icon class="size-3.5 shrink-0" aria-hidden="true" />
			{/if}
			<span class="w-20 text-right">{status.text}</span>
		</span>
	</a>
</li>
