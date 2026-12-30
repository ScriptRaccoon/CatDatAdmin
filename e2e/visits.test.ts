import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { createClient } from '@libsql/client'
import { login } from './helpers.ts'

type Visit = { device_type: string; theme: string; country: string }

const db = createClient({ url: process.env.DB_URL! })

/** Tracks a visit in the same way as CatDat does. Netlify adds the geo header. */
async function track_visit(
	request: APIRequestContext,
	{ device_type, theme, country }: Visit,
	headers: Record<string, string> = {}
) {
	const geo = Buffer.from(JSON.stringify({ country: { name: country } }))
	return await request.post('/api/track', {
		data: { device_type, theme },
		headers: { 'x-nf-geo': geo.toString('base64'), ...headers }
	})
}

/** Past visits cannot be created with the API, so add them to the database. */
async function add_past_visit(days_ago: number, { device_type, theme, country }: Visit) {
	await db.execute({
		sql: `INSERT INTO visits (created_at, device_type, theme, country)
			VALUES (datetime('now', ?), ?, ?, ?)`,
		args: [`-${days_ago} days`, device_type, theme, country]
	})
}

/** The (UTC) date in the format YYYY-MM-DD. */
function get_day(days_ago: number) {
	return new Date(Date.now() - days_ago * 24 * 60 * 60 * 1000)
		.toISOString()
		.slice(0, 10)
}

async function expect_row(page: Page, name: string) {
	await expect(page.getByRole('row', { name, exact: true })).toBeVisible()
}

test.beforeEach(async () => {
	await db.execute('DELETE FROM visits')
})

test.afterAll(() => db.close())

test('visits page summarizes the tracked visits', async ({ page, request }) => {
	const desktop = { device_type: 'desktop', theme: 'dark', country: 'Germany' }
	const mobile = { device_type: 'mobile', theme: 'light', country: 'France' }

	for (const visit of [desktop, desktop, mobile]) {
		const response = await track_visit(request, visit)
		expect(response.ok()).toBe(true)
	}

	await add_past_visit(3, desktop)
	await add_past_visit(10, { ...mobile, theme: 'dark' })
	await add_past_visit(60, { device_type: 'tablet', theme: 'light', country: 'Italy' })

	await login(page)
	await page.getByRole('link', { name: 'Visits' }).click()
	await expect(page.getByRole('heading', { name: 'Visits', exact: true })).toBeVisible()

	const summary = page.getByRole('paragraph')
	await expect(summary).toContainText(
		`visited 6 times since its launch on ${get_day(60)}`
	)
	await expect(summary).toContainText('3 visits in the last day')
	await expect(summary).toContainText('4 visits in the last week')
	await expect(summary).toContainText('5 visits in the last month')

	await expect_row(page, `${get_day(0)} 3`)
	await expect_row(page, `${get_day(3)} 1`)
	await expect_row(page, `${get_day(10)} 1`)
	// only the last two weeks are listed
	await expect(page.getByRole('row', { name: get_day(60) })).toBeHidden()

	await expect_row(page, 'Germany 3')
	await expect_row(page, 'France 2')
	await expect_row(page, 'Italy 1')

	await expect_row(page, 'desktop 3 50%')
	await expect_row(page, 'mobile 2 33.3%')
	await expect_row(page, 'tablet 1 16.7%')

	await expect_row(page, 'dark 4 66.7%')
	await expect_row(page, 'light 2 33.3%')
})

test('visits by crawlers are not counted', async ({ page, request }) => {
	const visit = { device_type: 'desktop', theme: 'dark', country: 'Germany' }
	await track_visit(request, visit)
	await track_visit(request, visit, { 'user-agent': 'Googlebot/2.1' })

	await login(page)
	await page.goto('/visits')
	await expect(page.getByRole('paragraph')).toContainText('visited 1 times')
})
