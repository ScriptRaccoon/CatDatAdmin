import { query_app } from '#lib/server/db.ts'
import sql from 'sql-template-tag'
import { is_object, is_bot, get_cors_headers } from '#lib/server/utils.ts'
import type { RequestEvent } from './$types'

type ValidBody = { action: string; value?: string }

const is_valid_body = (body: unknown): body is ValidBody =>
	is_object(body) &&
	'action' in body &&
	typeof body.action === 'string' &&
	(!('value' in body) || typeof body.value === 'string')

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

	const { action, value = null } = body

	const { err } = await query_app(
		sql`INSERT INTO user_actions (action, value) VALUES (${action}, ${value})`
	)

	if (err)
		return Response.json(
			{ error: 'Database error' },
			{ status: 500, headers: cors_headers }
		)

	return Response.json(
		{ message: 'User action has been recorded' },
		{ headers: cors_headers }
	)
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
