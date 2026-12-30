import { error, fail, redirect } from '@sveltejs/kit'
import { query_app } from '#lib/server/db.ts'
import sql from 'sql-template-tag'
import { create_issue } from '#lib/server/github.ts'
import { has_session } from '#lib/server/sessions.ts'
import type { PageServerLoadEvent, RequestEvent } from './$types'

export const prerender = false

export const load = async (event: PageServerLoadEvent) => {
	if (!has_session(event)) redirect(307, '/login')

	const { rows: submissions, err } = await query_app<{
		id: number
		title: string
		body: string
		url: string
		name: string | null
		created_at: string
		approved_at: string | null
	}>(sql`
		SELECT id, title, body, url, name, created_at, approved_at
		FROM submissions
		ORDER BY created_at DESC	
	`)

	if (err) {
		error(500, 'Could not load submissions')
	}

	return { submissions }
}

export const actions = {
	delete: async (event: RequestEvent) => {
		if (!has_session(event)) redirect(307, '/login')

		const form = await event.request.formData()
		const submission_id = form.get('id')
		if (!submission_id) return fail(400, { error: 'Submission ID required' })

		const { err } = await query_app(
			sql`DELETE FROM submissions WHERE id = ${submission_id}`
		)

		if (err) return fail(500, { error: 'Failed to delete submission' })
	},

	approve: async (event: RequestEvent) => {
		if (!has_session(event)) redirect(307, '/login')

		const form = await event.request.formData()
		const submission_id = form.get('id')
		if (!submission_id) return fail(400, { error: 'Submission ID required' })

		const { rows, err } = await query_app<{
			title: string
			body: string
			name: string | null
			url: string
		}>(
			sql`
				UPDATE submissions
				SET approved_at = CURRENT_TIMESTAMP
				WHERE id = ${submission_id}
				RETURNING title, body, name, url
			`
		)

		if (err) return fail(500, { error: 'Failed to approve submission' })

		const { title, body, name, url } = rows[0]

		const footer = name
			? `This issue has been created by **${name}** via the submission form on ${url}`
			: `This issue has been created via the submission form on ${url}`

		const full_body = `${body}\n\n---\n${footer}`

		try {
			const issue_url = await create_issue({ title, body: full_body })
			return { issue_url }
		} catch (err) {
			console.error(err)

			await query_app(
				sql`
					UPDATE submissions
					SET approved_at = NULL
					WHERE id = ${submission_id}
				`
			)

			return fail(502, { error: 'Issue could not be created' })
		}
	}
}
