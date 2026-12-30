import { defineConfig, devices } from '@playwright/test'
import dotenv from 'dotenv'

// override: .env.test must win over variables exported in the shell.
// The dev server inherits these values as well.
dotenv.config({ path: '.env.test', override: true, quiet: true })

const PORT = 5199
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
	testDir: 'e2e',
	// The database and the login rate limit are shared by all tests, so run them serially.
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: 'list',
	use: {
		baseURL: BASE_URL,
		trace: 'retain-on-failure'
	},
	// The session cookie is `secure`. Chromium accepts it on http://localhost, WebKit does not.
	projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
	webServer: {
		command: `pnpm db:setup && pnpm exec vite dev --mode test --port ${PORT} --strictPort`,
		url: `${BASE_URL}/login`,
		// Never reuse a server that may be running with the real .env
		reuseExistingServer: false
	}
})
