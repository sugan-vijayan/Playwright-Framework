# Multi-user Login Scenarios

- User IDs, roles, credential variable names, and expected login results are defined in [multi-user-credentials.json](./TestData/multi-user-credentials.json).
- Run a scenario from the project root using the npm command for the target environment:
  - `npm run multiuser:qaGe1`
  - `npm run multiuser:qaGe2`
  - `npm run multiuser:staging`
  - `npm run multiuser:prod`
- Choose a scenario when prompted:
  - **SCE1 - all users:** Enter `1` to run an individual login test for every record in the JSON file.
  - **SCE2 - selected users:** Enter `2`, then provide comma-separated JSON IDs or 1-based row numbers. It creates one individual test per selected user.
- SCE2 examples:
  - JSON IDs: `admin,admin2`
  - Row numbers: `1,2`
  - JSON IDs are recommended because row numbers depend on the order of records in the JSON file.
- Expected login behavior:
  - `expectedLogin: true` means the test expects a successful login and the Dashboard.
  - `expectedLogin: false` means the test expects the application to reject the login. The test passes when the invalid-credentials message appears; it is annotated as `expected-rejection`.
- `admin2` has a separate test ID but currently uses the same credentials as `admin`; it is not a separate account.

## End-to-End Execution Flow

- Start a run with an npm script or the Playwright CLI.
- The environment npm scripts use `cross-env` to set `test_env` before Playwright starts.
- Playwright loads [playwright.config.ts](./playwright.config.ts).
- The config calls `loadEnvironment()` from [load-environment.ts](./Utlity-Helpers/load-environment.ts):
  - Loads `environmentConfig/.env.<test_env>`.
  - Loads the ignored `environmentConfig/.env.local` when it exists.
  - Validates the required application URLs.
  - Defaults to `qaGe2` when `test_env` is not set, such as during test discovery.
- [env.ts](./Utlity-Helpers/env.ts) exposes the loaded base, login, and dashboard URLs.
- Playwright runs the configured `globalSetup` before the selected tests:
  - It reads the Admin credentials for the selected environment.
  - It validates the saved Admin session, or logs in and saves a new state file.
- Playwright selects the tests for the requested file and project, creates an isolated page/context for each test, and runs its fixtures and assertions.
- The HTML and JSON reporters write the test results after execution.

## Playwright Configuration

- `testDir` is `tests/`; test files ending in `.spec.ts` are discovered there.
- The `chromium` project runs the normal tests and excludes the two authenticated specs.
- The `chromium-authenticated` project runs `04LoginpageAuthStorage.spec.ts` and `05AdminUserSearch.storageState.spec.ts` with the environment-specific storage state.
- `globalSetup` runs once before the test run and prepares the Admin session used by authenticated tests.
- Browser defaults include headless mode, screenshots on failure, video retained on failure, and tracing on the first retry.
- On CI, `forbidOnly` prevents accidental `test.only` runs and workers are limited to one.
- The active reporters are the HTML report and `test-results/report.json`.

## Page Object Model and Fixtures

- [basePage.ts](./pages/basePage.ts) contains shared page actions and assertions.
- [loginPage.ts](./pages/loginPage.ts) holds login-page locators and login, validation, password-reset, and form-check methods.
- [homePage.ts](./pages/homePage.ts) handles Dashboard navigation and assertions.
- [adminPage.ts](./pages/adminPage.ts) handles Admin user search and result checks.
- [pageObjectsManager.ts](./pages/pageObjectsManager.ts) constructs the page objects for the current Playwright `Page`.
- [fixtures.ts](./pages/customFixtures/fixtures.ts) extends Playwright's `test` with:
  - `pageObjects`, which creates the manager and its page objects.
  - `validCredentials`, which resolves the Admin credentials at runtime.
  - `negativeLoginCases`, which loads negative test data and supplies the valid Admin credential half when a case needs one.
- The login, JSON, CSV, and authenticated-dashboard specs use these custom fixtures. The multi-user specs call `loginAs()` directly and assert their own outcomes.

## Authentication and Storage State

- [auth-helpers.ts](./Utlity-Helpers/auth-helpers.ts) maps each `test_env` to its credential prefix, resolves user records from JSON, and provides `loginAs()`.
- Actual usernames and passwords are supplied through environment variables; local values belong in the ignored `.env.local`, and CI values belong in GitHub Secrets.
- [auth-storage-state.ts](./Utlity-Helpers/auth-storage-state.ts) builds a separate storage-state file path for each environment.
- [global-setup.ts](./Utlity-Helpers/global-setup.ts) checks whether that saved state still opens the Dashboard. If not, it logs in as Admin and saves a fresh state.
- The authenticated project applies the saved state to its selected specs; normal Chromium tests use fresh test contexts.
- Storage-state files and local credentials are excluded from Git by [.gitignore](./.gitignore).
- `auth-hooks.ts` exists but is not imported by the current specs; the active authenticated setup is the global setup plus the authenticated project configuration.

## Data-Driven Test Flows

- `01Loginpage.spec.ts` uses the Login and Home page objects to cover form display, valid and invalid login, required fields, password masking, and password-reset navigation.
- `02LoginpageJsonData.spec.ts` reads login cases from [login-credentials.json](./TestData/login-credentials.json) and registers one test per record.
- `03LoginpageCsv.spec.ts` reads login cases from [login-credentials.csv](./TestData/login-credentials.csv) and registers one test per row.
- [csv-data-loader.ts](./Utlity-Helpers/csv-data-loader.ts) parses CSV files, checks required columns and non-empty values, and maps rows to typed records. It also loads Admin user-search data for the search spec.
- [login-negative-test-data.json](./TestData/login-negative-test-data.json) stores negative-login test inputs; valid credential values are resolved from the selected environment rather than copied into each test.
- [multi-user-credentials.json](./TestData/multi-user-credentials.json) stores multi-user IDs, roles, expected outcomes, and credential-variable names. It does not provide the secret values.

## Multi-User Terminal Flow

- [run-multiuser-scenario.js](./scripts/run-multiuser-scenario.js) prompts for SCE1 or SCE2 and starts the matching Playwright spec.
- **SCE1** runs every record in `multi-user-credentials.json` as an individual login test through [MultiUserLogin.spec.ts](./tests/MultiUserLogin.spec.ts).
- **SCE2** asks for selected JSON IDs or 1-based row numbers, then [MultiUserWorkflow.spec.ts](./tests/MultiUserWorkflow.spec.ts) registers one individual test per selected user.
- `expectedLogin: true` cases must reach the Dashboard. `expectedLogin: false` cases pass when the application rejects the login; they receive an `expected-rejection` annotation, not Playwright's expected-failure marker.
- SCE2 is a local interactive terminal flow. The current GitHub Actions workflow does not offer SCE1/SCE2 selection.

## GitHub Actions and Reports

- [playwright.yml](./.github/workflows/playwright.yml) runs on pushes and pull requests targeting `main` or `master`, and supports manual runs with an environment selection.
- CI installs dependencies and browsers, then runs the matching `env:<environment>` npm script. Those scripts run `01Loginpage.spec.ts`; they do not run the multi-user scenarios.
- The workflow uploads the HTML report and JSON results as an artifact.
- [2-Report_summary.js](./scripts/2-Report_summary.js) writes the environment, test names, statuses, and report links to the GitHub Actions run summary.
- [1-Report_mail.js](./scripts/1-Report_mail.js) contains the Microsoft Graph email implementation, but its workflow step is commented out. No email is sent by the current workflow.

## Xray Integration

- The GitHub Actions workflow uploads Playwright's JUnit report to Xray Cloud using its REST API v2:
  - Authentication: `https://xray.cloud.getxray.app/api/v2/authenticate`
  - JUnit execution import: `https://xray.cloud.getxray.app/api/v2/import/execution/junit`
- These are shared Xray Cloud API endpoints, not organization-specific URLs. Use the client ID and client secret issued for the target organization's Xray Cloud account. Xray Data Center or Server uses different endpoints; confirm those with the organization.
- `XRAY_CLIENT_ID` and `XRAY_CLIENT_SECRET` are generated in Xray Cloud's API Key Management (in Jira, open **Settings → Marketplace apps → Xray → API Key Management**). They authenticate with [Xray Cloud](https://getxraydocs.atlassian.net/wiki/display/XRAYCLOUD/) to import JUnit results and update the mapped tests' execution results. The current workflow does not set the Test Environments field.
- `JIRA_USER_EMAIL` is the email address for the Jira account used by the workflow. `JIRA_API_TOKEN` is generated from [Atlassian API tokens](https://id.atlassian.com/manage-profile/security/api-tokens). Together, they authenticate with the [Jira Cloud REST API v2](https://developer.atlassian.com/cloud/jira/platform/rest/v2/). In this workflow, they are used only to add a comment to the Test Execution; the account needs permission to comment on it.
- Store all four credentials as GitHub Actions environment secrets for each environment that runs the workflow. Never commit them to the repository or paste them into chat.
- After a successful Xray import, the workflow adds a comment to the Test Execution with the selected environment, test job result, UTC timestamp, and GitHub Actions run link. It currently uses `https://suganth456.atlassian.net/rest/api/2/issue/{key}/comment`.
- The workflow currently imports results into Test Execution `PTR-5`. Before upload, the Xray script adds each test's `test_key` property from the Jira key in its title (for example, `PTR-17`), mapping the login tests to `PTR-6` through `PTR-17`.
