import { defineEnvVars } from '@sveltejs/kit/env'

export const variables = defineEnvVars({
	GITHUB_PRIVATE_KEY: { static: true },
	ADMIN_PAGE_PASSWORD: { static: true },
	APPROVAL_EMAIL: { static: true },
	MONITOR_SECRET: { static: true },
	DB_AUTH_TOKEN: { static: true },
	DB_URL: { static: true },
	EMAIL_ADDRESS: { static: true },
	EMAIL_PASSWORD: { static: true },
	ENABLE_EMAILS: { static: true },
	ENABLE_ISSUES: { static: true },
	MONITOR_EMAIL: { static: true },
	REDIS_URL: { static: true },
	CATDAT_URL: { static: true }
})
