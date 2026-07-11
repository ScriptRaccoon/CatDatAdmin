import { createClient, type LibsqlError } from '@libsql/client'
import type { Arrayed } from '$lib/types'
import { DB_AUTH_TOKEN, DB_URL } from '$env/static/private'

const db = createClient({
	url: DB_URL,
	authToken: DB_AUTH_TOKEN
})

db.execute('PRAGMA foreign_keys = ON')

/**
 * Small wrapper around db.execute to handle errors,
 * use sql templates, and specify the type of the result.
 */
export async function query_app<T>({
	sql,
	values = []
}: {
	sql: string
	values?: any[]
}) {
	try {
		const { rows } = await db.execute(sql, values)
		return { rows: rows as T[], err: null }
	} catch (err) {
		console.error(err)
		return { rows: null, err: err as LibsqlError }
	}
}

/**
 * Small wrapper around db.batch to handle errors
 * use sql templates, and specify the type of the result.
 */
export async function batch_app<T extends any[]>(
	queries: { sql: string; values?: any[] }[]
) {
	try {
		const results = await db.batch(
			queries.map(({ sql, values = [] }) => ({ sql, args: values ?? [] }))
		)
		return {
			results: results.map(({ rows }) => rows) as Arrayed<T>,
			err: null
		}
	} catch (err) {
		console.error(err)
		return { results: null, err: err as LibsqlError }
	}
}
