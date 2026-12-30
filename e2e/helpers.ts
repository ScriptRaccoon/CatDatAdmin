import type { Page } from '@playwright/test'

export const PASSWORD = process.env.ADMIN_PAGE_PASSWORD!

/** Submits the login form and waits for the response. */
export async function submit_password(page: Page, password: string) {
	await page.getByLabel('Password').fill(password)
	const response = page.waitForResponse((res) => res.request().method() === 'POST')
	await page.getByRole('button', { name: 'Login' }).click()
	await response
}

export async function login(page: Page) {
	await page.goto('/login')
	await submit_password(page, PASSWORD)
	await page.waitForURL('/')
}
