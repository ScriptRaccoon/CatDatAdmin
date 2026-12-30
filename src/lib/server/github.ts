import { App } from '@octokit/app'
import { ENABLE_ISSUES, GITHUB_PRIVATE_KEY } from '$app/env/private'

const GITHUB_APP_ID = '3330448'
const GITHUB_INSTALLATION_ID = 122747163
const GITHUB_OWNER = 'ScriptRaccoon'
const GITHUB_REPO = 'CatDat'

type Issue = {
	title: string
	body: string
}

/**
 * Creates an issue in the CatDat repository and returns its URL.
 * Unless issues are enabled, the issue is only logged.
 */
export async function create_issue(issue: Issue): Promise<string> {
	if (ENABLE_ISSUES !== 'true') {
		log_issue(issue)
		return `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/issues`
	}

	if (!GITHUB_PRIVATE_KEY) {
		throw new Error('Issues are enabled but GITHUB_PRIVATE_KEY is not set')
	}

	const app = new App({ appId: GITHUB_APP_ID, privateKey: GITHUB_PRIVATE_KEY })
	const octokit = await app.getInstallationOctokit(GITHUB_INSTALLATION_ID)

	const { data } = await octokit.request('POST /repos/{owner}/{repo}/issues', {
		owner: GITHUB_OWNER,
		repo: GITHUB_REPO,
		...issue
	})

	return data.html_url
}

function log_issue(issue: Issue) {
	console.info('--- GitHub issue ---')
	console.info('\nTitle:')
	console.info(issue.title)
	console.info('\nBody:')
	console.info(issue.body)
}
