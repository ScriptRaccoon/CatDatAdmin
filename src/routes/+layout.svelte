<script lang="ts">
	import './app.css'
	import favicon from '$lib/assets/favicon.svg'

	let { children } = $props()
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>CatDat Admin Page</title>
</svelte:head>

<div class="container">
	{@render children()}
</div>

<style>
	.container {
		max-width: 800px;
		margin: 0 auto;
		padding-inline: 0.75rem;
		padding-bottom: 1rem;
	}
</style>
