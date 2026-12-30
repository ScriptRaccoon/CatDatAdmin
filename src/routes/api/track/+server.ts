import { query_app } from '#lib/server/db.ts'
import sql from 'sql-template-tag'
import { is_object, is_bot, get_geo_data, get_cors_headers } from '#lib/server/utils.ts'
import type { RequestEvent } from './$types'

type ValidBody = { device_type: string; theme: string }

const is_valid_body = (body: unknown): body is ValidBody =>
	is_object(body) &&
	'device_type' in body &&
	typeof body.device_type === 'string' &&
	'theme' in body &&
	typeof body.theme === 'string'

export const POST = async (event: RequestEvent) => {
	const cors_headers = get_cors_headers(event.request)

	if (is_bot(event.request))
		return Response.json(
			{ error: 'Forbidden' },
			{ status: 403, headers: cors_headers }
		)

	if (event.request.headers.get('Content-Type') !== 'application/json') {
		return Response.json(
			{ error: 'Invalid Request' },
			{ status: 400, headers: cors_headers }
		)
	}

	const body: unknown = await event.request.json()

	if (!is_valid_body(body)) {
		return Response.json(
			{ error: 'Invalid Request Body' },
			{ status: 400, headers: cors_headers }
		)
	}

	const { device_type, theme } = body

	const { country } = get_geo_data(event.request)

	const { err } = await query_app(sql`
		INSERT INTO visits (theme, device_type, country)
		VALUES (${theme}, ${device_type}, ${country})
	`)

	if (err)
		return Response.json(
			{ error: 'Database error' },
			{ status: 500, headers: cors_headers }
		)

	return Response.json({ message: 'Visit has been tracked' }, { headers: cors_headers })
}

export function OPTIONS(event: RequestEvent) {
	const cors_headers = get_cors_headers(event.request)

	return new Response(null, {
		headers: {
			...cors_headers,
			'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type, Authorization'
		}
	})
}
