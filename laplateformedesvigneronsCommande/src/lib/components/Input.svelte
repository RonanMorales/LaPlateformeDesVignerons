<script>
	import Icon from '@iconify/svelte';
	let {
		type = 'text',
		label,
		labelFor,
		name,
		placeholder = '',
		required = false,
		disabled = false,
		value = $bindable(''),
		error = null
	} = $props();

	let internalError = $state(error);

	$effect(() => {
		internalError = error;
	});

	function handleInput() {
		if (internalError) {
			internalError = null;
		}
	}

	let showPassword = $state(false);
	let currentType = $derived(type === 'password' ? (showPassword ? 'text' : 'password') : type);
</script>

<div class="form-control relative mt-4 w-full">
	{#if label}
		<label
			for={labelFor}
			class="absolute -top-3 left-4 z-10 bg-accent px-1 text-sm font-bold transition-colors {internalError
				? 'text-error'
				: 'text-base-content/70'}"
		>
			{label}{required ? '*' : ''}
		</label>
	{/if}

	<div class="relative">
		<input
			type={currentType}
			id={labelFor}
			{name}
			{placeholder}
			{disabled}
			bind:value
			oninput={handleInput}
			class="input-bordered input h-12 w-full rounded-xl transition-all focus:outline-none
                   {internalError
				? 'border-error text-error'
				: 'border-info focus:border-primary'}"
			{required}
		/>

		{#if type === 'password'}
			<button
				type="button"
				tabindex="-1"
				class="absolute inset-y-0 right-4 flex items-center transition-colors
                       {internalError ? 'text-error' : 'text-base-content/40 hover:text-primary'}"
				onclick={() => (showPassword = !showPassword)}
			>
				<Icon
					icon={showPassword ? 'ic:baseline-visibility-off' : 'ic:baseline-visibility'}
					width="22"
				/>
			</button>
		{/if}
	</div>

	{#if internalError}
		<p class="mt-1 ml-2 flex items-center gap-1 text-xs font-medium text-error">
			<Icon icon="mdi:alert-circle-outline" />
			{internalError}
		</p>
	{/if}
</div>
