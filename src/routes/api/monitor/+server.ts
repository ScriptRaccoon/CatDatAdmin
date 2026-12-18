import { json } from '@sveltejs/kit'
import { MONITOR_SECRET } from '$env/static/private'
import { run_monitor } from '$lib/server/monitor'

export const POST = async (event) => {
	const auth = event.request.headers.get('Authorization')

	if (!MONITOR_SECRET || auth !== `Bearer ${MONITOR_SECRET}`) {
		return json({ error: 'Unauthorized' }, { status: 401 })
	}

	const summary = await run_monitor()

	return json(summary)
}
