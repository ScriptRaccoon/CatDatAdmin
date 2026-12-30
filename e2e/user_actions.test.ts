import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { createClient } from '@libsql/client'
import { login } from './helpers.ts'

const ACTION = 'download_database'

const db = createClient({ url: process.env.DB_URL! })

test.beforeEach(async () => {
	await db.execute('DELETE FROM user_actions')
})

test.afterAll(() => db.close())

async function send_user_action(
	request: APIRequestContext,
	data: { action: string; value?: string },
	headers: Record<string, string> = {}
) {
	return await request.post('/api/user_action', { data, headers })
}

async function open_user_actions(page: Page) {
	await login(page)
	await page.getByRole('link', { name: 'User Actions' }).click()
	await expect(page.getByRole('heading', { name: 'User actions' })).toBeVisible()
}

test('user action is listed', async ({ page, request }) => {
	await open_user_actions(page)
	await expect(page.getByRole('listitem')).toHaveCount(0)

	const response = await send_user_action(request, { action: ACTION })
	expect(response.status()).toBe(200)

	await page.reload()
	await expect(page.getByRole('listitem')).toHaveCount(1)
	await expect(page.getByRole('listitem')).toContainText(ACTION)
})

test('value of a user action is listed', async ({ page, request }) => {
	const response = await send_user_action(request, { action: ACTION, value: 'sample' })
	expect(response.status()).toBe(200)

	await open_user_actions(page)
	await expect(page.getByRole('listitem')).toContainText(`${ACTION} (sample)`)
})

test('user action by a crawler is rejected and not listed', async ({ page, request }) => {
	const response = await send_user_action(
		request,
		{ action: ACTION },
		{
			'user-agent': 'Googlebot/2.1'
		}
	)
	expect(response.status()).toBe(403)

	await open_user_actions(page)
	await expect(page.getByRole('listitem')).toHaveCount(0)
})
