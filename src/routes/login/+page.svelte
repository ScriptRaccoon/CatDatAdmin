<script lang="ts">
	import { enhance } from '$app/forms'
	import type { PageProps } from './$types'

	let { form }: PageProps = $props()
</script>

<header>
	<h1>Login</h1>
</header>

<form action="?/login" method="POST" use:enhance>
	<div class="form-group">
		<label for="password">Password</label>
		<input
			type="password"
			name="password"
			id="password"
			class="input"
			autocomplete="off"
			required
		/>
	</div>
	<div>
		<button class="button">Login</button>
	</div>
</form>

{#if form?.error}
	<p class="error">{form.error}</p>
{/if}
