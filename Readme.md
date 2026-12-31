# Playwright Framework for OrangeHRM

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off.

TypeScript + Playwright Test framework for end-to-end tests of the OrangeHRM demo application. All environments point to the same demo site today, but the structure supports separate QA, staging and production sites.

## Quick start

1. Install Node 24, then run `npm ci` and `npx playwright install chromium`.
2. Put the Admin login for your environment in `environmentConfig/.env.local` (Git ignores this file). For qaGe2 the names are `QA_GE2_LOGIN_ADMIN_USERNAME` and `QA_GE2_LOGIN_ADMIN_PASSWORD`.
3. Run the login tests: `npm run env:qaGe2`.
4. Open the report: `npx playwright show-report`.
5. Before you push, run `npm run check`.

| To learn about | Read |
|---|---|
| How the framework works, file by file | [Readme/framework-details.md](Readme/framework-details.md) |
| Running tests on GitHub | [CI-CD-PIPELINE.md](CI-CD-PIPELINE.md) |
| From a Jira story to tests with Claude | [claude-workflow.md](claude-workflow.md) |
| Running in Docker | [Readme/notes-docker-qaops.md](Readme/notes-docker-qaops.md) |
| Security testing basics (OWASP) | [Readme/notes-security-owasp.md](Readme/notes-security-owasp.md) |

**On this page:** [At a glance](#at-a-glance) · [Folders](#1-folders) · [Commands](#2-commands) · [Environments and credentials](#3-environments-and-credentials) · [Test list](#4-test-list) · [Reports and CI](#5-reports-and-ci) · [Extend](#6-how-to-extend-the-framework) · [Troubleshooting](#7-troubleshooting) · [Limitations](#8-known-limitations)

## At a glance

- **TypeScript + Playwright Test** end-to-end automation framework.
- **Page Object Model** — specs call page-object methods, not raw locators; shared actions live in `BasePage`.
- **Environment-driven** — `test_env` selects `qaGe1`, `qaGe2`, `staging`, or `prod` via `environmentConfig/.env.*` files.
- **Credential-based auth** — secrets stay out of the repo; resolved from environment variables / `.env.local`.
- **Reused Admin sessions** — `global-setup.ts` saves Playwright storage state so authenticated specs skip repeated logins.
- **Two test projects** — `chromium` for fresh-context specs, `chromium-authenticated` for storage-state specs (`04`/`05`).
- **Data-driven tests** — JSON/CSV test data in `TestData/`, loaded through fixtures and `csv-data-loader.ts`.
- **CI/CD ready** — GitHub Actions workflow with HTML/JSON/JUnit reports, Xray import, and Jira comments.
- **Multi-user scenarios** — interactive runner (`run-multiuser-scenario.js`) validates accept/reject login matrices.

## 1. Folders

| Folder or file | What it holds |
|---|---|
| `tests/` | Test specs |
| `pages/` | Page objects, `BasePage` and the custom fixtures |
| `TestData/` | JSON and CSV test data (variable names only, no passwords) |
| `environmentConfig/` | URLs per environment, plus your own `.env.local` with credentials (not in Git) |
| `Utlity-Helpers/` | Environment loading, login, saved session, CSV loader, password masking |
| `CI-PipelineScripts/` | Jira and Xray scripts, report summary and email |
| `.github/workflows/` | The CI pipeline |
| `.claude/` | The Claude QA steps and reviewer |
| `.github/agents/`, `.github/skills/` | The Copilot QA steps, rules and agents, see [copilot-workflow.md](copilot-workflow.md) |
| `.ai-agents/workflow/` | Jira scripts, plans and reports, used by Claude and Copilot |
| `Certificates/` | Dummy certificates for optional SSL setup |
| `Readme/` | Detailed guides and notes |
| `playwright.config.ts` | All Playwright settings |

Each file is explained in [framework-details.md](Readme/framework-details.md#2-files-and-their-purpose).

## 2. Commands

```bash
# Install dependencies
npm ci

# Install Playwright browsers
# Windows/local: npx playwright install chromium
# Linux/CI:     npx playwright install --with-deps chromium

# Check the code before you push: types, lint rules, script unit tests
npm run check

# Run the fixed spec per environment (prod needs ALLOW_PROD=yes)
npm run env:qaGe1
npm run env:qaGe2
npm run env:staging
npm run env:prod

# Run interactive multi-user scenarios
npm run multiuser:qaGe1
npm run multiuser:qaGe2
npm run multiuser:staging
npm run multiuser:prod

# List discovered tests without executing them
npx playwright test --list

# Run a specific spec with an environment set
# Bash / Git Bash
test_env=qaGe2 npx playwright test tests/02LoginpageJsonData.spec.ts

# PowerShell
$env:test_env = "qaGe2"
npx playwright test tests/02LoginpageJsonData.spec.ts
```

### AI QA workflow in Claude Code

Three steps, run in order with the story key and environment: `/qa-1-plan`, `/qa-2-automate`, `/qa-3-xray`. See [claude-workflow.md](claude-workflow.md) for the guide and `.claude/qa-guide.md` for the rules.

```bash
npm run jira:story -- <STORY_KEY>             # save the Jira story (read-only)
npm run jira:coverage -- <STORY_KEY>          # list existing Xray Tests (read-only)
npm run xray:publish-dry-run -- <STORY_KEY>   # show what would be created
npm run xray:publish -- <STORY_KEY>           # writes to Jira/Xray
```

## 3. Environments and credentials

### URL configuration

Each supported environment has a file:

```text
environmentConfig/.env.<environment>
```

It must define:

```env
BASE_URL=<application base URL>
LOGIN_URL=<login page URL>
DASHBOARD_URL=<authenticated dashboard URL>
```

`load-environment.ts` validates these values before tests are registered. `env.ts` exposes them to tests and page objects.

Currently, all four checked-in environment files contain the same OrangeHRM demo URLs. Update the URL values when real environment-specific endpoints are available.

### Credential naming convention

Credential data files store logical variable names such as:

```text
LOGIN_ADMIN_USERNAME
LOGIN_ADMIN_PASSWORD
```

`auth-helpers.ts` prefixes those names with the selected environment:

- `test_env`: `qaGe1`
  - Credential prefix: `QA_GE1_`
  - Example resolved variable: `QA_GE1_LOGIN_ADMIN_USERNAME`
- `test_env`: `qaGe2`
  - Credential prefix: `QA_GE2_`
  - Example resolved variable: `QA_GE2_LOGIN_ADMIN_USERNAME`
- `test_env`: `staging`
  - Credential prefix: `STAGING_`
  - Example resolved variable: `STAGING_LOGIN_ADMIN_USERNAME`
- `test_env`: `prod`
  - Credential prefix: `PROD_`
  - Example resolved variable: `PROD_LOGIN_ADMIN_USERNAME`

`prod` is blocked unless `ALLOW_PROD=yes` is set in the shell for that run. Set it only after approval.

Local credential values can be placed in the ignored `environmentConfig/.env.local` file or supplied as shell/GitHub environment variables. Never commit real credentials.

`load-environment.ts` loads `.env.local` after the selected environment file with `override: false`. Because dotenv does not overwrite existing variables, `.env.local` supplements missing values rather than replacing values already loaded from `.env.<environment>` or the shell environment.

`loadEnvironment()` returns the selected environment to `playwright.config.ts` and stores it in `process.env.test_env`, so `auth-helpers.ts` uses the same environment for the credential prefix.

### Minimum credentials by flow

- Flow: `env:*` scripts / `01Loginpage.spec.ts`
  - Required credential variables: Admin username and password for the selected environment.
- Flow: `02LoginpageJsonData.spec.ts`
  - Required credential variables: Currently only Admin credentials because `login-credentials.json` has one Admin case.
- Flow: `03LoginpageCsv.spec.ts`
  - Required credential variables: Currently only Admin credentials because `login-credentials.csv` has one Admin case.
- Flow: `04LoginpageAuthStorage.spec.ts`
  - Required credential variables: Admin credentials for global setup/storage-state creation or refresh.
- Flow: `05AdminUserSearch.storageState.spec.ts`
  - Required credential variables: Admin credentials for global setup/storage-state creation or refresh.
- Flow: `MultiUserLogin.spec.ts` / SCE1
  - Required credential variables: Variables for every user record selected by the run.
- Flow: `MultiUserWorkflow.spec.ts` / SCE2
  - Required credential variables: Variables for the selected user records only.

`admin2` in `multi-user-credentials.json` is a separate test ID but reuses the Admin credential variables; it is not a separate application account.

## 4. Test list

`npx playwright test --list` shows 31 tests in 8 files. The count changes when data files add records.

| Spec | Project | Data | Covers | Runs in CI |
|---|---|---|---|---|
| `01Loginpage` | `chromium` | Fixtures | 12 login scenarios, `PTR-6` to `PTR-17` | Yes |
| `02LoginpageJsonData` | `chromium` | `login-credentials.json` | One login per record, now `TC001` | No, sample |
| `03LoginpageCsv` | `chromium` | `login-credentials.csv` | One login per row, now `TC001` | No, sample |
| `04LoginpageAuthStorage` | `chromium-authenticated` | Saved session | Dashboard opens and stays logged in after reload | No, sample |
| `05AdminUserSearch.storageState` | `chromium-authenticated` | `admin-user-search.csv` | Admin user search, now `TC002` | No, sample |
| `PTR-30-my-leave` | `chromium-authenticated` | Existing leave data, read only | 7 My Leave scenarios, `PTR-47` to `PTR-53` (story `PTR-30`) | Yes, on `qaGe2` |
| `MultiUserLogin` | `chromium` | `multi-user-credentials.json` | SCE1: login for all 6 users | No, sample |
| `MultiUserWorkflow` | `chromium` | `WORKFLOW_USERS` + JSON | SCE2: login for chosen users; skipped when none are chosen | No, sample |

### `01Loginpage.spec.ts` Jira mapping

All 12 are linked to story `PTR-1`. The spec titles are the source; correct this table if they change.

| Xray Test | Scenario | Tag |
|---|---|---|
| `PTR-6` | Displays the login form and expected fields | `@smoke` |
| `PTR-7` | Logs in successfully with valid credentials | `@smoke` |
| `PTR-8` | Submits valid credentials when Enter is pressed | `@smoke` |
| `PTR-9` | Rejects an invalid password | `@regression` |
| `PTR-10` | Rejects an invalid username | `@regression` |
| `PTR-11` | Rejects both invalid credentials | `@regression` |
| `PTR-12` | Shows required errors when both fields are empty | `@regression` |
| `PTR-13` | Shows a required error when username is empty | `@regression` |
| `PTR-14` | Shows a required error when password is empty | `@regression` |
| `PTR-15` | Keeps the password masked by default | `@smoke` |
| `PTR-16` | Opens the forgot password page and returns with Cancel | `@smoke` |
| `PTR-17` | Treats whitespace-only credentials as required fields | `@regression` |

## 5. Reports and CI

### Local reports

After a run, check:

```text
test-results/report.json       # JSON reporter output
test-results/junit-results.xml # JUnit reporter output for Xray
playwright-report/             # HTML report
```

Useful commands:

```bash
npx playwright show-report
npx playwright test --list
```

### GitHub Actions workflow

`.github/workflows/playwright.yml`:

- Runs on manual dispatch, nightly (9:00 PM IST, which is 15:30 UTC, `env:qaGe2`), and on pull requests to `main` or `master` (smoke tests by default).
- Lets manual runs choose `qaGe1`, `qaGe2`, `staging`, or `prod`; default is `qaGe2`. `prod` also needs `confirm_prod` set to `yes` and cannot be run from a pull request.
- Uses the selected GitHub environment and sets `test_env`.
- Runs `npm ci`, installs Playwright browsers, then runs `npm run env:<selected environment>`.
- Each `env:*` script runs only the specs named in it (`01Loginpage`; `env:qaGe2` also runs `PTR-30-my-leave`), so a new spec runs in CI only after its file is added to the script.
- Gives the test step only the credentials of the selected environment.
- Runs the type check, lint and script unit tests in a separate `quality` job.
- `test-gate` fails if the code checks, the tests, the report or the Xray upload fail.
- Uploads `playwright-report/`, `test-results/report.json`, and `test-results/junit-results.xml` as an artifact with 7-day retention.
- Adds a Markdown summary through `CI-PipelineScripts/2-Report_summary.js`.
- Imports JUnit results into Xray through `CI-PipelineScripts/3-Upload_xray.js`.
- Adds a Jira comment to the Test Execution after a successful Xray import.
- Sends the email report through Gmail. The Outlook and Microsoft Graph options are commented out.

### Xray requirements

The flow has two title stages:

1. **Before Xray:** the generated title is `<STORY_KEY> [Scenario <ID>] - should <behaviour> when <condition>`, for example `<STORY_KEY> [Scenario 1.1] - should show the dashboard when a valid user logs in`.
2. **After Xray creates the test:** Xray returns a key, and the title is renamed (after approval) to `<XRAY_KEY> - should <behaviour> when <condition>`, for example `PTR-45 - should show the dashboard when a valid user logs in`. The `// scenario: <ID>` comment stays in the spec.

`3-Upload_xray.js` reads the Xray key from the start of each title. It stops without uploading if a title still has `[Scenario …]`, if a title key equals the story key, or if two tests share a key. The story key is optional: pass it as the `story_key` input when you run the workflow, or set `XRAY_STORY_KEY`. Without it, the story-key guard is skipped and a warning is printed.

A test that has no Xray Test yet can be left out on purpose with `annotation: { type: "xray", description: "none" }`. CI lists those tests in a warning. Any other test without a key still stops the upload.

Use only real Xray Test keys returned by Xray. Never write keys into titles by hand or guess them. The Xray report `.ai-agents/workflow/reports/<STORY_KEY>-xray.md` records the keys for each story.

The workflow imports into the Test Execution set by `XRAY_TEST_EXECUTION_KEY`, which defaults to `PTR-5`.

## 6. How to extend the framework

### Add a new environment

1. Add `environmentConfig/.env.<newEnvironment>` with `BASE_URL`, `LOGIN_URL`, and `DASHBOARD_URL`.
2. Add the environment name to `supportedEnvironments` in `Utlity-Helpers/load-environment.ts`.
3. Add the credential prefix mapping in `Utlity-Helpers/auth-helpers.ts`.
4. Add npm scripts in `package.json` if the environment needs a standard entry point.
5. Add the environment to the GitHub Actions workflow options and required secrets if CI should support it.

### Add a new page object

1. Create `pages/<name>Page.ts`.
2. Extend `BasePage`.
3. Keep locators private and expose high-level methods/assertions.
4. Add the page object to `PageObjectsManager`.
5. Use it in specs through `pageObjects.<name>Page`.

### Add a new test spec

1. Create `tests/<number><Name>.spec.ts`.
2. Import `test` from `../pages/customFixtures/fixtures` when fixtures are needed.
3. Keep selectors inside page objects, not specs.
4. For planned scenarios, title tests as `<STORY_KEY> [Scenario <ID>] - should <behaviour> when <condition>`. After Xray creates the test, rename the title to `<XRAY_KEY> - should <behaviour> when <condition>` (approved step) and keep the `// scenario: <ID>` comment.
5. Use data files or fixtures for credentials and test inputs.
6. If the spec needs a logged-in user, add its file name to both lists in `playwright.config.ts`: `testMatch` in `chromium-authenticated` and `testIgnore` in `chromium`. If you miss one, it runs logged out.
7. To run the spec in CI, add its file to the `env:*` scripts in `package.json`.

### Add CSV-backed data

1. Add or update a CSV file under `TestData/`.
2. Add a typed interface and a loader function in `Utlity-Helpers/csv-data-loader.ts` that uses the existing internal `loadCsvData()` validation flow.
3. Validate required columns and non-empty values.
4. Register one test per row in the spec.

### Add a new user to multi-user tests

1. Add a record to `TestData/multi-user-credentials.json`.
2. Provide `usernameEnvironmentVariable` and `passwordEnvironmentVariable` logical names.
3. Set the corresponding prefixed secrets/variables for each environment.
4. Set `expectedLogin` to `true` for successful-login cases or `false` for expected rejection cases.

### Add another browser project

1. Add a project in `playwright.config.ts`.
2. Install the browser locally and in CI.
3. Decide whether the project should use fresh contexts or storage state.
4. Remember that global setup currently launches Chromium directly.

## 7. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `Set test_env to one of: prod, qaGe1, qaGe2, staging` | `test_env` is misspelled, for example `qage2`. | Use one of the exact names, or an `npm run env:*` / `multiuser:*` script. |
| `Set "QA_GE2_LOGIN_ADMIN_USERNAME" ...` | Missing prefixed credential variable. | Add the variable to `environmentConfig/.env.local` or the environment/secrets store. |
| `Missing BASE_URL/LOGIN_URL/DASHBOARD_URL` | Environment file is incomplete. | Add all three URL variables to `environmentConfig/.env.<test_env>`. |
| Global setup fails before tests | Admin credentials are missing/invalid, Dashboard is unreachable, or storage state cannot be refreshed. | Verify Admin credentials, URLs, network access, and the saved state file. |
| Authenticated specs fail but login specs pass | Saved storage state is stale or the authenticated project is not selected. | Confirm `chromium-authenticated` project selection and let global setup refresh state. |
| Xray import cancelled | One or more JUnit testcases lack a `PTR-<number>` key. | Create the Xray Test and rename the title, or mark the test `xray: none` on purpose. |
| `Production runs are blocked` | `ALLOW_PROD` is not set. | Get approval, then set `ALLOW_PROD=yes` for that run only. |
| `npx playwright test --list` works but execution fails | Listing does not run global setup or fixtures. | Provide the Admin credentials for the environment. |

## 8. Known limitations

- All checked-in environment URL files currently point to the same OrangeHRM demo application.
- Only Chromium-based projects are active; Firefox, WebKit, and mobile projects are commented out.
- Specs `02` to `05` have no Xray Tests yet, so their results are not uploaded.
- JSON and CSV login specs currently contain only one Admin credential case each.
- Multi-user specs cover six configured user records, but expected-rejection cases depend on the configured environment credentials.
- Global setup runs even for test files that do not need authentication.
- `auth-hooks.ts` and `ensureAuthenticated()` are present but not used by the active specs.
- `Certificates/` and the SSL/proxy snippets in `playwright.config.ts` are optional/disabled; the SSL example path does not match the current `Certificates/` folder name, so correct it before enabling.
