import { Crawler } from 'es6-crawler-detect'
import { CATDAT_URL } from '$env/static/private'

export function is_object(obj: unknown): obj is Record<string, unknown> {
	return obj != null && obj.constructor.name === 'Object'
}

const crawler_detector = new Crawler()

export function is_bot(request: Request): boolean {
	const user_agent = request.headers.get('user-agent') ?? ''
	return crawler_detector.isCrawler(user_agent)
}

export function get_cors_headers(request: Request): Record<string, string> {
	const origin = request.headers.get('origin')
	const allowed_origin = is_allowed_origin(origin)

	if (!allowed_origin) return {}

	return {
		'Access-Control-Allow-Origin': origin,
		'Vary': 'Origin'
	}
}

function is_allowed_origin(origin: string | null): origin is string {
	if (!origin) return false

	try {
		const parsed = new URL(origin)
		if (origin === CATDAT_URL) return true
		if (parsed.hostname === 'catdat.netlify.app') return true
		if (parsed.hostname.endsWith('--catdat.netlify.app')) return true
	} catch (_) {
		return false
	}

	return false
}

export function get_geo_data(request: Request): {
	country: string | null
} {
	// Netlify specific geo header
	const geo_header = request.headers.get('x-nf-geo')

	if (!geo_header) return { country: null }

	try {
		const txt = decode_base64_utf8(geo_header)
		const decoded = JSON.parse(txt)
		const country = decoded.country?.name || null
		return { country }
	} catch (_) {
		console.error('Netlify geo header cannot be parsed:', geo_header)
		return { country: null }
	}
}

function decode_base64_utf8(input: string): string {
	const bytes = Uint8Array.from(atob(input), (c) => c.charCodeAt(0))
	return new TextDecoder('utf-8').decode(bytes)
}

export function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms))
}
