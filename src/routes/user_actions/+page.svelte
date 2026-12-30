<script lang="ts">
	import type { PageProps } from './$types'

	let { data }: PageProps = $props()
</script>

<header>
	<h1>User actions</h1>
	<a href="/">Home</a>
</header>

<ul>
	{#each data.user_actions as action (action.id)}
		<li>
			<strong>#{action.id}: {action.action}</strong>
			{#if action.value}
				<span>({action.value})</span>
			{/if}
			<br />
			<span class="hint">{action.created_at}</span>
		</li>
	{/each}
</ul>

<style>
	li {
		margin-block: 0.5rem;
	}
</style>
