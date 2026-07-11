<script lang="ts">
	import './app.css'
	import favicon from '$lib/assets/favicon.svg'

	let { children } = $props()
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>CatDat Admin Page</title>
</svelte:head>

<div class="wrapper">
	{@render children()}
</div>

<style>
	.wrapper {
		max-width: 600px;
		margin-inline: auto;
		padding-inline: 0.5rem;
	}
</style>
