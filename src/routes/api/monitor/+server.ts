import { MONITOR_SECRET } from '$app/env/private'
import { run_monitor } from '#lib/server/monitor.ts'
import type { RequestEvent } from './$types'

export const POST = async (event: RequestEvent) => {
	const auth = event.request.headers.get('Authorization')

	if (!MONITOR_SECRET || auth !== `Bearer ${MONITOR_SECRET}`) {
		return Response.json({ error: 'Unauthorized' }, { status: 401 })
	}

	const summary = await run_monitor()

	return Response.json(summary)
}
