<script lang="ts">
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import * as InputGroup from '$lib/components/ui/input-group/index.js';
	import { autofocus } from '$lib/attachments';

	let {
		value = $bindable(''),
		loading = false,
		onsubmit
	}: {
		value: string;
		loading?: boolean;
		onsubmit?: () => void;
	} = $props();
</script>

<form
	role="search"
	onsubmit={(e) => {
		e.preventDefault();
		onsubmit?.();
	}}
>
	<InputGroup.Root
		class="h-11 rounded-xl border-border bg-card shadow-xs has-[[data-slot=input-group-control]:focus-visible]:border-foreground/25 has-[[data-slot=input-group-control]:focus-visible]:ring-0"
	>
		<label for="domain" class="sr-only">Name</label>
		<InputGroup.Input
			id="domain"
			name="domain"
			bind:value
			class="h-full pl-3.5 text-base md:text-sm"
			{@attach autofocus}
			onkeydown={(e) => {
				if (e.key === 'Escape') value = '';
			}}
			placeholder="Search a name"
			autocomplete="off"
			autocapitalize="off"
			spellcheck={false}
			aria-keyshortcuts="/"
		/>
		<InputGroup.Addon align="inline-end">
			{#if value}
				<InputGroup.Button
					size="icon-sm"
					type="button"
					class="relative size-10 rounded-lg after:absolute after:-inset-0.5 after:content-[''] sm:size-8 sm:after:hidden"
					onmousedown={(e) => e.preventDefault()}
					onclick={() => (value = '')}
					aria-label="Clear name"
				>
					<XIcon class="size-4 sm:size-3.5" />
				</InputGroup.Button>
			{/if}
			<InputGroup.Button
				variant="default"
				size="icon-sm"
				class="relative size-10 rounded-lg after:absolute after:-inset-0.5 after:content-[''] sm:size-9 sm:after:hidden"
				type="submit"
				aria-label={loading ? 'Check name again' : 'Check name'}
			>
				<SearchIcon
					class="size-5 text-white sm:size-4 dark:text-primary-foreground"
					aria-hidden="true"
				/>
			</InputGroup.Button>
		</InputGroup.Addon>
	</InputGroup.Root>
</form>
