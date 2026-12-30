import { redirect } from '@sveltejs/kit'
import { has_session } from '#lib/server/sessions.ts'
import type { PageServerLoadEvent } from './$types'

export const prerender = false

export const load = (event: PageServerLoadEvent) => {
	if (!has_session(event)) redirect(307, '/login')
}
