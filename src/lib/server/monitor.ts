import { MONITOR_EMAIL } from '$app/env/private'
import { redis } from '#lib/server/redis.ts'
import { send_email } from '#lib/server/email.ts'
import { sleep } from '#lib/server/utils.ts'

const BASE_URL = 'https://catdat.app'

const MONITORED_PAGES = [
	'/',
	'/category-list',
	'/category/Ab',
	'/category-property/additive',
	'/category-implication/accessible_require_Cauchy_complete',
	'/category-search/results?satisfied=accessible&unsatisfied=complete',
	'/content/foundations',
	'/functor/discrete_topology',
	'/functor-property/monadic',
	'/missing'
]

const TIMEOUT_MS = 5_000
const RETRY_DELAY_MS = 3_000
const STATE_KEY = 'monitor:state'

// Failing pages only. A page is "suspect" after its first timeout,
// and "down" after any other error or a failure in the next run.
type State = Record<string, 'suspect' | 'down'>

export async function run_monitor() {
	const results = await Promise.all(MONITORED_PAGES.map(check_page))

	const stored = await redis.get(STATE_KEY)
	const old_state: State = stored ? JSON.parse(stored) : {}
	const new_state: State = {}

	for (const { path, ok, timed_out } of results) {
		if (ok) continue
		new_state[path] = timed_out && !old_state[path] ? 'suspect' : 'down'
	}

	const down = results.filter((r) => new_state[r.path] === 'down')
	const newly_down = down.filter((r) => old_state[r.path] !== 'down')
	const recovered = results.filter((r) => r.ok && old_state[r.path] === 'down')

	// save first, so that the state is not lost if the function is stopped while sending
	await redis.set(STATE_KEY, JSON.stringify(new_state))

	if (newly_down.length > 0 || recovered.length > 0) {
		const alert_sent = await send_alert(down, newly_down, recovered)
		// restore the old state, so that a failed email is retried next run
		if (!alert_sent) await redis.set(STATE_KEY, JSON.stringify(old_state))
	}

	return {
		down,
		newly_down: newly_down.map((r) => r.path),
		recovered: recovered.map((r) => r.path)
	}
}

type CheckResult = {
	path: string
	ok: boolean
	timed_out: boolean
	status: number | null
	error: string | null
}

async function check_page(path: string): Promise<CheckResult> {
	const first = await ping(path)
	if (first.ok) return first
	await sleep(RETRY_DELAY_MS)
	return await ping(path)
}

async function ping(path: string): Promise<CheckResult> {
	try {
		const res = await fetch(BASE_URL + path, {
			signal: AbortSignal.timeout(TIMEOUT_MS),
			headers: { 'User-Agent': 'CatDat-Monitor' }
		})
		await res.body?.cancel() // body is not needed, free the connection
		return { path, ok: res.ok, timed_out: false, status: res.status, error: null }
	} catch (err) {
		const error = err instanceof Error ? err.message : String(err)
		const timed_out = err instanceof Error && err.name === 'TimeoutError'
		return { path, ok: false, timed_out, status: null, error }
	}
}

async function send_alert(
	down: CheckResult[],
	newly_down: CheckResult[],
	recovered: CheckResult[]
): Promise<boolean> {
	const subject = `CatDat – ${down.length} page(s) down, ${recovered.length} recovered`

	const lines: string[] = []

	if (down.length) {
		lines.push('Down:')
		for (const r of down) {
			const cause = r.status !== null ? `HTTP ${r.status}` : r.error
			const marker = newly_down.includes(r) ? ' [new]' : ''
			lines.push(`- ${BASE_URL}${r.path} (${cause})${marker}`)
		}
	}

	if (recovered.length) {
		if (lines.length) lines.push('')
		lines.push('Recovered:')
		for (const r of recovered) lines.push(`- ${BASE_URL}${r.path}`)
	}

	try {
		await send_email({ to: MONITOR_EMAIL, subject, text: lines.join('\n') })
		return true
	} catch (err) {
		console.error(err)
		return false
	}
}
