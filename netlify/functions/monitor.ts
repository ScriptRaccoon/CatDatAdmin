/// <reference types="node" />

/**
 * Netlify scheduled function that triggers the uptime check of catdat.app.
 * The actual check runs in the SvelteKit endpoint /api/monitor.
 */
export default async () => {
	try {
		const res = await fetch(`${process.env.URL}/api/monitor`, {
			method: 'POST',
			headers: {
				'Authorization': `Bearer ${process.env.MONITOR_SECRET}`,
				// without this, SvelteKit's CSRF check rejects the request with a 403
				'Content-Type': 'application/json'
			}
		})
		console.info('Monitor:', res.status, await res.text())
	} catch (err) {
		console.error('Monitor request failed:', err)
	}
}

export const config = {
	schedule: '@hourly'
}
