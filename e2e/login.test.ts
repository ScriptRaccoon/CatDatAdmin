import { expect, test, type Page } from '@playwright/test'
import Redis from 'ioredis'

const PASSWORD = process.env.ADMIN_PAGE_PASSWORD!
const MAX_FAILED_ATTEMPTS = 5

const redis = new Redis(process.env.REDIS_URL!)

async function reset_rate_limit() {
	const keys = await redis.keys('rate_limit_admin_login:*')
	if (keys.length) await redis.del(keys)
}

test.beforeEach(reset_rate_limit)

test.afterAll(async () => {
	await reset_rate_limit()
	await redis.quit()
})

/** Submits the login form and waits for the response. */
async function submit_password(page: Page, password: string) {
	await page.getByLabel('Password').fill(password)
	const response = page.waitForResponse((res) => res.request().method() === 'POST')
	await page.getByRole('button', { name: 'Login' }).click()
	await response
}

/** Enters a wrong password several times, expecting the regular error each time. */
async function fail_login(page: Page, times: number) {
	for (let i = 0; i < times; i++) {
		await page.goto('/login')
		await submit_password(page, 'wrong')
		await expect(page.getByText('Password incorrect')).toBeVisible()
	}
}

const MENU_ITEMS = ['Statistics', 'Submissions', 'User Actions']

/** The menu is only shown to logged in admins. */
async function expect_menu(page: Page) {
	for (const name of MENU_ITEMS) {
		await expect(page.getByRole('link', { name })).toBeVisible()
	}
}

/** Checks that the login page is shown, and the menu is not. */
async function expect_login_page(page: Page) {
	await expect(page).toHaveURL('/login')
	await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible()
	for (const name of MENU_ITEMS) {
		await expect(page.getByRole('link', { name })).toBeHidden()
	}
}

for (const path of ['/', '/submissions', '/statistics', '/user_actions']) {
	test(`${path} redirects to the login page without a session`, async ({ page }) => {
		await page.goto(path)
		await expect_login_page(page)
	})
}

test('correct password logs in and the session persists', async ({ page }) => {
	await page.goto('/login')
	await submit_password(page, PASSWORD)

	await expect(page).toHaveURL('/')
	await expect_menu(page)

	await page.reload()
	await expect(page).toHaveURL('/')
	await expect_menu(page)
})

test('wrong password shows an error and does not log in', async ({ page }) => {
	await page.goto('/login')
	await submit_password(page, 'wrong')

	await expect(page.getByText('Password incorrect')).toBeVisible()
	await expect(page).toHaveURL(/\/login/)

	await page.goto('/')
	await expect_login_page(page)
})

test('too many failed attempts block even the correct password', async ({ page }) => {
	await fail_login(page, MAX_FAILED_ATTEMPTS)

	await submit_password(page, PASSWORD)
	await expect(page.getByText('Too many login attempts')).toBeVisible()

	await page.goto('/')
	await expect_login_page(page)
})

test('successful login resets the failed attempts', async ({ page }) => {
	await fail_login(page, MAX_FAILED_ATTEMPTS - 1)
	await submit_password(page, PASSWORD)
	await expect_menu(page)

	// would be blocked if the previous attempts still counted
	await fail_login(page, MAX_FAILED_ATTEMPTS - 1)
	await submit_password(page, PASSWORD)
	await expect_menu(page)
})
