import { query_app } from '#lib/server/db.ts'
import { error } from '@sveltejs/kit'
import sql from 'sql-template-tag'
import { has_session } from '#lib/server/sessions.ts'
import { redirect } from '@sveltejs/kit'
import type { PageServerLoadEvent } from './$types'

export const prerender = false

export const load = async (event: PageServerLoadEvent) => {
	if (!has_session(event)) redirect(307, '/login')

	const { rows, err } = await query_app<{
		id: string
		action: string
		value: string
		created_at: string
	}>(sql`
		SELECT id, action, value, created_at
		FROM user_actions
		ORDER BY id DESC	
	`)

	if (err) error(500, 'Failed to load user actions')

	return { user_actions: rows }
}
