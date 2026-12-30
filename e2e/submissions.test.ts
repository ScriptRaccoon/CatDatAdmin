import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { createClient } from '@libsql/client'
import Redis from 'ioredis'
import { login } from './helpers.ts'

const MAX_SUBMISSIONS = 5

const SAMPLE_SUBMISSION = {
	title: 'Add the category of cats',
	body: 'It is missing.\n\nPlease add it.',
	url: 'https://catdat.app/category-list',
	name: 'Alice'
}

const db = createClient({ url: process.env.DB_URL! })
const redis = new Redis(process.env.REDIS_URL!)

async function reset_rate_limit() {
	const keys = await redis.keys('rate_limit_submissions:*')
	if (keys.length) await redis.del(keys)
}

test.beforeEach(async () => {
	await reset_rate_limit()
	await db.execute('DELETE FROM submissions')
})

test.afterAll(async () => {
	await reset_rate_limit()
	await redis.quit()
	db.close()
})

async function send_submission(
	request: APIRequestContext,
	data: unknown,
	headers: Record<string, string> = {}
) {
	return await request.post('/api/submissions', {
		data,
		headers: { origin: process.env.CATDAT_URL!, ...headers }
	})
}

async function open_submissions(page: Page) {
	await login(page)
	await page.getByRole('link', { name: 'Submissions' }).click()
	await expect(page.getByRole('heading', { name: 'Submissions' })).toBeVisible()
}

function get_submission(page: Page, title: string) {
	return page
		.getByRole('article')
		.filter({ has: page.getByRole('heading', { name: title, exact: true }) })
}

async function approve_submission(page: Page, title: string) {
	await get_submission(page, title).getByRole('button', { name: 'Approve' }).click()
}

test('submission is listed', async ({ page, request }) => {
	const response = await send_submission(request, SAMPLE_SUBMISSION)
	expect(response.status()).toBe(200)

	await open_submissions(page)
	const submission = get_submission(page, SAMPLE_SUBMISSION.title)
	await expect(submission).toContainText('Please add it.')
	await expect(submission).toContainText(SAMPLE_SUBMISSION.url)
	await expect(submission).toContainText(SAMPLE_SUBMISSION.name)
})

test('submission can be approved once', async ({ page, request }) => {
	await send_submission(request, SAMPLE_SUBMISSION)
	await open_submissions(page)
	await approve_submission(page, SAMPLE_SUBMISSION.title)

	await expect(page.getByText('The GitHub issue has been created')).toBeVisible()

	const submission = get_submission(page, SAMPLE_SUBMISSION.title)
	await expect(submission).toBeVisible()
	await expect(submission.getByRole('button', { name: 'Approve' })).toBeHidden()
})

test('submission does not need a sender name', async ({ page, request }) => {
	const submission_without_name = { ...SAMPLE_SUBMISSION, name: undefined }
	const response = await send_submission(request, submission_without_name)
	expect(response.status()).toBe(200)

	await open_submissions(page)
	await expect(get_submission(page, SAMPLE_SUBMISSION.title)).toBeVisible()
})

test('only the selected submission is deleted', async ({ page, request }) => {
	await send_submission(request, { ...SAMPLE_SUBMISSION, title: 'Spam' })
	await send_submission(request, { ...SAMPLE_SUBMISSION, title: 'Useful' })

	await open_submissions(page)
	await get_submission(page, 'Spam').getByRole('button', { name: 'Delete' }).click()

	await expect(get_submission(page, 'Spam')).toBeHidden()
	await expect(get_submission(page, 'Useful')).toBeVisible()

	await get_submission(page, 'Useful').getByRole('button', { name: 'Delete' }).click()
	await expect(page.getByText('No submissions found')).toBeVisible()
})

const INVALID_SUBMISSIONS = [
	{
		change: { title: '' },
		error: 'Title required'
	},
	{
		change: { body: '' },
		error: 'Body required'
	},
	{
		change: { url: '' },
		error: 'URL required'
	},
	{
		change: { title: 42 },
		error: 'Title must be a string'
	},
	{
		change: { title: 'a'.repeat(51) },
		error: 'Title must have at most 50 characters'
	},
	{
		change: { body: 'a'.repeat(10001) },
		error: 'Body must have at most 10000 characters'
	},
	{
		change: { name: 'a'.repeat(51) },
		error: 'Name must have at most 50 characters'
	},
	{
		change: { url: 'javascript:alert(1)' },
		error: 'URL must be a valid URL'
	}
]

for (const { change, error } of INVALID_SUBMISSIONS) {
	const [field] = Object.keys(change)
	test(`invalid ${field} is rejected: ${error}`, async ({ request }) => {
		const response = await send_submission(request, {
			...SAMPLE_SUBMISSION,
			...change
		})
		expect(response.status()).toBe(400)
		expect(await response.json()).toEqual({ error })
	})
}

test('rejected submission is not listed', async ({ page, request }) => {
	await send_submission(request, { ...SAMPLE_SUBMISSION, title: '' })
	await open_submissions(page)
	await expect(page.getByText('No submissions found')).toBeVisible()
})

test('submission with another content type is rejected', async ({ request }) => {
	const response = await send_submission(request, JSON.stringify(SAMPLE_SUBMISSION), {
		'content-type': 'text/plain'
	})
	expect(response.status()).toBe(400)
	expect(await response.json()).toEqual({ error: 'Forbidden' })
})

test('too many submissions are blocked', async ({ request }) => {
	for (let i = 0; i < MAX_SUBMISSIONS; i++) {
		const response = await send_submission(request, SAMPLE_SUBMISSION)
		expect(response.status()).toBe(200)
	}

	const response = await send_submission(request, SAMPLE_SUBMISSION)
	expect(response.status()).toBe(429)
})

test('CatDat can read success and error responses', async ({ request }) => {
	const success = await send_submission(request, SAMPLE_SUBMISSION)
	expect(success.status()).toBe(200)
	expect(success.headers()['access-control-allow-origin']).toBe(process.env.CATDAT_URL)

	const error = await send_submission(request, { ...SAMPLE_SUBMISSION, title: '' })
	expect(error.status()).toBe(400)
	expect(error.headers()['access-control-allow-origin']).toBe(process.env.CATDAT_URL)
})

test('CORS headers only allow CatDat and its deploy previews', async ({ request }) => {
	const get_allowed_origin = async (origin: string) => {
		const response = await request.fetch('/api/submissions', {
			method: 'OPTIONS',
			headers: { origin }
		})
		return response.headers()['access-control-allow-origin']
	}

	const catdat_url = process.env.CATDAT_URL!
	const preview_url = 'https://deploy-preview-1--catdat.netlify.app'
	expect(await get_allowed_origin(catdat_url)).toBe(catdat_url)
	expect(await get_allowed_origin(preview_url)).toBe(preview_url)
	expect(await get_allowed_origin('https://example.com')).toBeUndefined()
})
