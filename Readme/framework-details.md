# Framework Details

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off.

How the framework works, file by file. To set up and run the tests, start with [Readme.md](../Readme.md).

| Section | Read it when |
|---|---|
| [1. The five layers](#1-the-five-layers) | You want the big picture |
| [2. Files and their purpose](#2-files-and-their-purpose) | You need to know what a file does |
| [3. How a run starts](#3-how-a-run-starts) | You want each step of a run |
| [4. Login and saved session](#4-login-and-saved-session) | A logged-in test fails, or you add one |
| [5. Design patterns](#5-design-patterns) | You add a page object, fixture or data file |
| [6. Playwright configuration](#6-playwright-configuration) | You change a setting |

## 1. The five layers

A new engineer should understand the framework as five layers:

1. **Execution entry points** — npm scripts, the interactive multi-user runner, or direct Playwright commands.
2. **Configuration and environment loading** — `playwright.config.ts`, `load-environment.ts`, `env.ts`, and `environmentConfig/`.
3. **Authentication bootstrap** — `global-setup.ts`, `auth-helpers.ts`, `auth-storage-state.ts`, and Playwright storage state.
4. **Test architecture** — specs in `tests/`, custom fixtures, the page-object manager, page objects, and `BasePage`.
5. **Data, reporting, and CI/CD** — `TestData/`, `CI-PipelineScripts/`, GitHub Actions, Xray, and report artifacts.

```text
Developer or CI
  │
  ├─ npm run env:<environment>          # the specs named in the script (CI path)
  ├─ npm run multiuser:<environment>    # interactive multi-user path
  └─ npx playwright test <spec>         # direct/local path; test_env defaults to qaGe2
        │
        ▼
cross-env / shell sets test_env
        │
        ▼
playwright.config.ts
  ├─ loadEnvironment()
  │    ├─ selects environmentConfig/.env.<test_env>
  │    ├─ optionally loads environmentConfig/.env.local
  │    └─ validates BASE_URL, LOGIN_URL, DASHBOARD_URL
  ├─ getAuthStorageStatePath()
  └─ globalSetup
       ├─ resolves Admin credentials
       ├─ reuses or creates Admin storage state
       └─ launches its own Chromium browser once
        │
        ▼
Playwright test discovery in tests/
  ├─ chromium project
  │    └─ normal specs, fresh browser context per test
  └─ chromium-authenticated project
       └─ 04/05 specs start from saved Admin storage state
        │
        ▼
Custom fixtures inject pageObjects and test data
        │
        ▼
Specs call page-object methods
        │
        ▼
Page objects use BasePage wrappers around Playwright Page/Locator
        │
        ▼
Assertions and user-flow validation
        │
        ▼
Reporters write console, HTML, JSON, and JUnit output
        │
        ▼
CI uploads artifacts, imports JUnit to Xray, and comments on Jira
```

## 2. Files and their purpose

### Root files

- `package.json` — Defines npm scripts, dependencies, and the CommonJS package mode. The `env:*` scripts run `01Loginpage.spec.ts`, and `env:qaGe2` also runs `PTR-30-my-leave.spec.ts`; `test:login` runs the same file on the environment in `test_env`; `multiuser:*` scripts launch the interactive scenario runner.
  - Why: it is the single entry point for installing dependencies, running environment-specific tests, and launching multi-user scenarios.
  - Used by: developers, npm/npx commands, and the GitHub Actions workflow.
- `package-lock.json` — Locks dependency versions for reproducible `npm ci` installs.
  - Why: keeps local and CI installs consistent across machines and runners.
  - Used by: `npm ci` in local setup and GitHub Actions.
- `playwright.config.ts` — Central Playwright configuration: environment loading, global setup, test directory, projects, browser options, retries, workers, and reporters.
  - Why: centralizes execution behavior so specs do not need to configure browsers, auth, retries, or reports individually.
  - Used by: the Playwright CLI/test runner for every local and CI execution.
- `tsconfig.json` — Enables strict TypeScript checking, Node types, JSON module imports, and consistent file casing.
  - Why: gives TypeScript/IDE tooling the rules needed to check the framework safely.
  - Used by: TypeScript-aware editors and Playwright's TypeScript test files.
- `.gitignore` — Excludes dependencies, reports, generated storage-state files, and local credential files.
  - Why: prevents secrets, sessions, and generated artifacts from being committed.
  - Used by: Git when staging and committing files.
- `Readme.md` — Setup, commands, test list and troubleshooting. This file holds the deeper details.
  - Why: gives new engineers what they need to run the tests first, and the design second.
  - Used by: QA engineers, developers, and reviewers onboarding to the framework.

### Environment configuration

- `environmentConfig/.env.qaGe1` — URL configuration for `qaGe1`: `BASE_URL`, `LOGIN_URL`, and `DASHBOARD_URL`.
  - Why: keeps environment-specific application URLs out of test code.
  - Used by: `load-environment.ts` through dotenv, then exposed by `env.ts`.
- `environmentConfig/.env.qaGe2` — URL configuration for `qaGe2`; also the default when `test_env` is not set during config loading. A startup notice is printed when that happens.
  - Why: provides the standard QA GE2 endpoints and a safe discovery default.
  - Used by: `load-environment.ts`, `env.ts`, page objects, and specs.
- `environmentConfig/.env.staging` — URL configuration for `staging`.
  - Why: allows staging runs without changing code or test logic.
  - Used by: `load-environment.ts` when `test_env=staging`.
- `environmentConfig/.env.prod` — URL configuration for `prod`.
  - Why: separates production endpoints from lower environments.
  - Used by: `load-environment.ts` when `test_env=prod`.
- `environmentConfig/.env.local` — Optional local secrets/credential variables. It is ignored by Git and loaded after the selected environment file.
  - Why: lets engineers keep real credentials locally without committing them.
  - Used by: `load-environment.ts`; values are later read by `auth-helpers.ts` through `process.env`.

Important: the checked-in `.env.<environment>` files currently contain only URLs. Credentials are intentionally kept out of them.

### Helpers and framework utilities

The folder name is `Utlity-Helpers` in the repository. Keep the existing spelling unless all imports are updated together.

- `Utlity-Helpers/load-environment.ts` — Selects the environment, loads dotenv files, validates required URL variables, and fails fast before tests run.
  - Why: prevents tests from starting with missing or invalid environment configuration.
  - Used by: `playwright.config.ts` during config load.
- `Utlity-Helpers/env.ts` — Exposes `BASE_URL`, `LOGIN_URL`, and `DASHBOARD_URL` as static readonly values for specs and page objects.
  - Why: gives tests one typed place to read environment URLs after validation.
  - Used by: specs, `homePage.ts`, `global-setup.ts`, and `auth-helpers.ts`.
- `Utlity-Helpers/auth-helpers.ts` — Resolves credential environment variables by environment prefix, finds users in `multi-user-credentials.json`, performs `loginAs()`, and provides `ensureAuthenticated()` for the inactive `auth-hooks.ts` path.
  - Why: centralizes credential lookup, user resolution, and reusable login logic.
  - Used by: `global-setup.ts`, `fixtures.ts`, JSON/CSV login specs, multi-user specs, and inactive `auth-hooks.ts`.
- `Utlity-Helpers/auth-storage-state.ts` — Builds the environment-specific Playwright storage-state path, for example `orangehrm-auth-qaGe2.json`.
  - Why: keeps saved sessions separated by environment.
  - Used by: `playwright.config.ts`, `global-setup.ts`, and `auth-helpers.ts`.
- `Utlity-Helpers/global-setup.ts` — Runs once before test execution. Reuses a valid saved Admin session or logs in and saves a fresh storage state.
  - Why: avoids repeated Admin login for authenticated specs and fails early if the environment/session is unusable.
  - Used by: Playwright through `globalSetup` in `playwright.config.ts`.
- `Utlity-Helpers/auth-hooks.ts` — Optional Playwright hook that would call `ensureAuthenticated()` for the authenticated project. It is not imported by current specs.
  - Why: provides an alternative per-test authentication hook if the project later needs it.
  - Used by: no current spec; kept as optional/inactive helper code.
- `Utlity-Helpers/csv-data-loader.ts` — Generic CSV loader: reads files, validates required columns and non-empty values, maps rows to typed records, and supplies login/Admin-search data.
  - Why: turns CSV files into validated TypeScript records without duplicating parsing logic.
  - Used by: `03LoginpageCsv.spec.ts` and `05AdminUserSearch.storageState.spec.ts`.
- `Utlity-Helpers/StorageStateAuth/` — Generated environment-specific session files. This folder is ignored by Git and should not be edited manually.
  - Why: stores reusable authenticated browser state locally without committing session secrets.
  - Used by: `global-setup.ts` and the `chromium-authenticated` Playwright project.

### Page Object Model layer

- `pages/00-basePage.ts` — Shared browser actions and assertions used by all page objects: navigation, fill, click, select, visibility, URL/title checks, attributes, and counts.
  - Why: keeps Playwright actions/assertions consistent and reduces duplicated code across page objects.
  - Used by: `LoginPage`, `HomePage`, and `AdminPage`.
- `pages/loginPage.ts` — Login-page locators and high-level methods for login, Enter submission, validation errors, password masking, and forgot-password navigation.
  - Why: encapsulates the login UI so specs can describe scenarios instead of locators.
  - Used by: `PageObjectsManager` (the `pageObjects` fixture in specs), and by `auth-helpers.ts` and `global-setup.ts`, so the login steps exist only here.
- `pages/homePage.ts` — Dashboard navigation, reload, Admin menu access, and dashboard assertions.
  - Why: centralizes post-login navigation and authenticated landing-page checks.
  - Used by: `PageObjectsManager`, then exposed to login/authenticated specs through `pageObjects.homePage`.
- `pages/adminPage.ts` — Admin user-search locators and methods for filtering by role/employee and verifying one matching result row.
  - Why: encapsulates OrangeHRM Admin table filters and result validation.
  - Used by: `PageObjectsManager`, then `05AdminUserSearch.storageState.spec.ts`.
- `pages/leavePage.ts` — Leave menu, My Leave page, date search, and checks of the results header and rows.
  - Why: waits for the leave service's answer, because the page can show "No Records Found" before it arrives.
  - Used by: `PageObjectsManager`, then `PTR-30-my-leave.spec.ts`.
- `pages/pageObjectsManager.ts` — Composition point that creates the Login, Home, and Admin page objects for the current Playwright `Page`.
  - Why: gives specs one manager object instead of manually constructing page objects.
  - Used by: the `pageObjects` fixture in `pages/customFixtures/fixtures.ts`.
- `pages/customFixtures/fixtures.ts` — Extends Playwright `test` with `pageObjects`, `validCredentials`, and `negativeLoginCases` fixtures.
  - Why: injects page objects and reusable test data into specs through Playwright's fixture system.
  - Used by: `01Loginpage`, `02LoginpageJsonData`, `03LoginpageCsv`, `04LoginpageAuthStorage`, `05AdminUserSearch`, and `PTR-30-my-leave` specs.

### Test specifications

- `tests/01Loginpage.spec.ts` — Main login-page suite. Contains the Jira-mapped `PTR-6` through `PTR-17` scenarios.
  - Why: provides the primary login regression suite mapped to Jira/Xray.
  - Used by: `env:*` npm scripts, GitHub Actions, and Xray reporting.
- `tests/02LoginpageJsonData.spec.ts` — Data-driven login spec that reads `login-credentials.json` and registers one test per record.
  - Why: proves login can be driven from JSON test data and environment-variable names.
  - Used by: direct/local Playwright runs with `test_env` set; not part of the `env:*` CI path. Marked `xray: none`.
- `tests/03LoginpageCsv.spec.ts` — Data-driven login spec that reads `login-credentials.csv` through `csv-data-loader.ts`.
  - Why: proves login can be driven from validated CSV test data.
  - Used by: direct/local Playwright runs with `test_env` set; not part of the `env:*` CI path. Marked `xray: none`.
- `tests/04LoginpageAuthStorage.spec.ts` — Authenticated-project spec that verifies the saved Admin session can open and reload the Dashboard.
  - Why: validates that storage-state authentication is reusable across page loads.
  - Used by: the `chromium-authenticated` Playwright project.
- `tests/05AdminUserSearch.storageState.spec.ts` — Authenticated-project spec that reads `admin-user-search.csv` and verifies Admin user search.
  - Why: validates an authenticated Admin workflow without logging in for every test.
  - Used by: the `chromium-authenticated` Playwright project.
- `tests/PTR-30-my-leave.spec.ts` — My Leave navigation and records, `PTR-47` to `PTR-53`.
  - Why: covers story `PTR-30`.
  - Used by: `env:qaGe2`, GitHub Actions, and Xray reporting.
- `tests/MultiUserLogin.spec.ts` — Runs every record in `multi-user-credentials.json` as an individual login test for SCE1.
  - Why: validates expected accept/reject behavior for every configured user in one run.
  - Used by: SCE1 through `run-multiuser-scenario.js` or direct Playwright runs.
- `tests/MultiUserWorkflow.spec.ts` — Runs selected multi-user records for SCE2 using the `WORKFLOW_USERS` environment variable.
  - Why: lets engineers run only selected user scenarios instead of the full matrix.
  - Used by: SCE2 through `run-multiuser-scenario.js` or direct Playwright runs with `WORKFLOW_USERS`.

### Test data

- `TestData/login-credentials.json` — Login case IDs plus environment-variable names for credentials. Currently contains one Admin case, `TC001`.
  - Why: keeps login test cases data-driven without storing secret values.
  - Used by: `02LoginpageJsonData.spec.ts`.
- `TestData/login-credentials.csv` — CSV equivalent of the JSON login credential mapping. Currently contains one Admin case, `TC001`.
  - Why: provides the same credential-mapping concept in CSV format for loader coverage.
  - Used by: `03LoginpageCsv.spec.ts` through `csv-data-loader.ts`.
- `TestData/login-negative-test-data.json` — Negative login inputs for invalid username, invalid password, both invalid, and whitespace-only cases. Blank credential halves are filled from Admin environment credentials by the fixture.
  - Why: centralizes reusable negative test inputs.
  - Used by: `negativeLoginCases` fixture in `fixtures.ts`, then `01Loginpage.spec.ts`.
- `TestData/multi-user-credentials.json` — Multi-user definitions: user ID, role, expected login result, and credential environment-variable names. It does not store secret values.
  - Why: defines the multi-user accept/reject matrix without committing credentials.
  - Used by: `auth-helpers.ts`, `MultiUserLogin.spec.ts`, `MultiUserWorkflow.spec.ts`, and `run-multiuser-scenario.js`.
- `TestData/admin-user-search.csv` — Admin user-search cases. Currently contains `TC002` for ESS user `John David Doe` / option `John Doe`.
  - Why: keeps Admin search scenarios data-driven.
  - Used by: `05AdminUserSearch.storageState.spec.ts` through `csv-data-loader.ts`.

### Scripts and CI/CD

- `Utlity-Helpers/run-multiuser-scenario.js` — Interactive terminal runner for SCE1/SCE2. Resolves user IDs or row numbers, sets `WORKFLOW_USERS` for SCE2, and launches Playwright.
  - Why: gives engineers a guided way to run all or selected multi-user scenarios.
  - Used by: `multiuser:*` npm scripts and manual terminal runs.
- `CI-PipelineScripts/2-Report_summary.js` — Reads `test-results/report.json` and appends a Markdown test summary to the GitHub Actions step summary.
  - Why: makes CI results visible directly on the GitHub Actions run page.
  - Used by: the `Add test cases to workflow summary` step in `playwright.yml`.
- `CI-PipelineScripts/3-Upload_xray.js` — Reads the JUnit report, takes the Xray Test key from the start of each renamed title (`<XRAY_KEY> - should ...`), and imports results into Xray Cloud.
  - Why: maps Playwright results back to Jira/Xray test cases.
  - Used by: the `Import Playwright results into Xray` step in `playwright.yml`.
- `CI-PipelineScripts/1-Report_mail.js` — Builds the HTML email from `test-results/report.json`. The next workflow step sends it through Gmail.
  - Why: tells stakeholders the result without opening GitHub.
  - Used by: the `Build email report` step in `playwright.yml`; also exports helpers used by `2-Report_summary.js`.
- `CI-PipelineScripts/4-Xray_comment.js` — Writes the run summary that is added as a Jira comment on the Test Execution.
- `CI-PipelineScripts/4-create-xray-tests.js` — Creates Xray Tests for an approved plan, links them to the story and renames the spec titles.
- `CI-PipelineScripts/5-Send_graph.js` — Sends the email through Microsoft 365 instead of Gmail. Not in use; its workflow step is commented out.
- `.github/workflows/playwright.yml` — Main CI workflow for manual, nightly and PR runs, environment selection, test execution, Xray import, Jira comment, artifact upload, and summary.
  - Why: automates the standard `env:*` test path and reporting integrations.
  - Used by: GitHub Actions on pull request, nightly schedule, and manual workflow dispatch.
- `.github/workflows/copilot-setup-steps.yml` — Bootstrap workflow that installs dependencies and Playwright browsers for Copilot/agent setup.
  - Why: prepares the repository environment for AI/Copilot-assisted work.
  - Used by: GitHub Actions/Copilot setup steps.
- `.github/agents/` and `.github/skills/` — The GitHub Copilot agents and slash commands. `qa-1-plan`, `qa-2-automate`, `qa-3-xray` and `qa-copilot-reviewer` are the new three-step flow, with their rules in `.github/qa-guide.md` (see [copilot-workflow.md](../copilot-workflow.md)). They are not part of the normal test runtime.
  - Why: supports AI-assisted test planning, generation, and failure healing.
  - Used by: GitHub Copilot/agent tooling when enabled.
- `.vscode/mcp.json` — Configures the Playwright test MCP server for IDE/AI-assisted test work.
  - Why: exposes Playwright test tools to the IDE/AI workflow.
  - Used by: VS Code/IDE MCP clients that read this configuration.
- `Certificates/` — Dummy certificate files for optional SSL/root-CA scenarios. The SSL injection code in `playwright.config.ts` is commented out.
  - Why: reserves space for corporate SSL/custom-root-certificate testing.
  - Used by: the commented SSL injection snippet in `playwright.config.ts` if enabled later.

## 3. How a run starts

### Normal environment run

Example:

```bash
npm run env:qaGe2
```

Step-by-step flow:

1. npm runs the `env:qaGe2` script from `package.json`.
2. `cross-env` sets `test_env=qaGe2` for the child process.
3. `npx playwright test 01Loginpage.spec.ts PTR-30-my-leave.spec.ts` starts the Playwright CLI with a file filter.
4. Playwright loads `playwright.config.ts`.
5. The config imports and calls `loadEnvironment()`.
6. `loadEnvironment()`:
   - Uses `process.env.test_env`, defaulting to `qaGe2` only for config loading, with a printed notice.
   - Validates that the environment is one of `prod`, `qaGe1`, `qaGe2`, or `staging`.
   - Loads `environmentConfig/.env.qaGe2`.
   - Loads `environmentConfig/.env.local` if it exists.
   - Validates that `BASE_URL`, `LOGIN_URL`, and `DASHBOARD_URL` are present and valid URLs.
7. The config computes the Admin storage-state path for the selected environment.
8. Playwright runs `global-setup.ts` once before tests.
9. Global setup resolves Admin credentials, checks the saved storage state, and either reuses it or performs a fresh Admin login and saves state.
10. Playwright discovers matching specs under `tests/`.
11. Specs `01` to `03` run in the `chromium` project; `04`, `05` and `PTR-30-my-leave` run in `chromium-authenticated`.
12. Playwright creates an isolated browser context and page for each test.
13. Each test navigates to `ENVs.LOGIN_URL`, receives fixtures, calls page-object methods, and performs assertions.
14. Reporters write console output, `playwright-report/`, `test-results/report.json`, and `test-results/junit-results.xml`.

### Direct Playwright run

`npx playwright test --list` lists tests without running global setup.

Without `test_env`, a direct run uses `qaGe2` and prints a notice. To choose the environment, use one of these:

```bash
# Bash / Git Bash
npm run env:qaGe2

# Bash / Git Bash direct command
test_env=qaGe2 npx playwright test tests/01Loginpage.spec.ts

# PowerShell
$env:test_env = "qaGe2"
npx playwright test tests/01Loginpage.spec.ts

# Windows cmd
set test_env=qaGe2
npx playwright test tests/01Loginpage.spec.ts
```

The environment variable name is case-sensitive: use lowercase `test_env`.
The environment value is also case-sensitive: use `qaGe1`, `qaGe2`, `staging`, or `prod`.

### Multi-user run

Example:

```bash
npm run multiuser:qaGe2
```

Flow:

1. `cross-env` sets `test_env`.
2. `Utlity-Helpers/run-multiuser-scenario.js` starts and prompts for SCE1 or SCE2.
3. SCE1 runs `tests/MultiUserLogin.spec.ts` for every JSON record.
4. SCE2 asks for user IDs or row numbers, validates duplicates/range, sets `WORKFLOW_USERS`, and runs `tests/MultiUserWorkflow.spec.ts`.
5. The script launches Playwright with `--project=chromium`.
6. The normal config/global-setup/test/report flow then applies.

### Summary of a CI-style run

```text
npm run env:qaGe2
  -> cross-env sets test_env=qaGe2
  -> Playwright loads playwright.config.ts
  -> loadEnvironment() loads environmentConfig/.env.qaGe2 and optional .env.local
  -> loadEnvironment() validates URLs
  -> config selects chromium-authenticated storage-state path
  -> globalSetup validates or creates Admin storage state
  -> Playwright filters tests to 01Loginpage.spec.ts and PTR-30-my-leave.spec.ts
  -> chromium project runs 12 PTR login scenarios
  -> chromium-authenticated project runs 7 My Leave scenarios
  -> each test gets a fresh page/context, navigates to LOGIN_URL, uses fixtures and page objects
  -> assertions validate login, validation, masking, and forgot-password behavior
  -> reporters write HTML/JSON/JUnit output
  -> CI uploads artifacts, imports JUnit to Xray, and comments on Jira
```

## 4. Login and saved session

Playwright storage state stores cookies/local storage so authenticated tests do not need to log in repeatedly.

Flow:

1. `playwright.config.ts` computes `authStatePath` using `getAuthStorageStatePath(selectedEnvironment)`.
2. `global-setup.ts` runs once before tests.
3. If `Utlity-Helpers/StorageStateAuth/orangehrm-auth-<environment>.json` exists, global setup opens the Dashboard with that state.
4. If the Dashboard loads and the `Dashboard` heading is visible, the saved session is reused.
5. If the session is missing, redirected to login, or the Dashboard does not load in time, global setup performs a fresh Admin login through `LoginPage.loginApplication()` and writes a new storage-state file.
6. The `chromium-authenticated` project applies that storage state to `04LoginpageAuthStorage.spec.ts` and `05AdminUserSearch.storageState.spec.ts`.
7. The normal `chromium` project does not use storage state; its tests start with fresh contexts.

Important behaviors:

- Global setup runs for every Playwright execution, including login-only specs.
- Global setup launches its own Chromium browser independent of the configured test projects.
- `auth-hooks.ts` exists as an optional hook, but no current spec imports it.
- `ensureAuthenticated()` in `auth-helpers.ts` is only used by `auth-hooks.ts`; it is not part of the active project-level storage-state flow.
- Storage-state files contain session data and must remain ignored by Git.

## 5. Design patterns

### Page Object Model (POM)

The `pages/` folder implements the Page Object Model.

- Each page class owns the locators and high-level actions for one application page or area.
- Specs describe user scenarios and should not contain raw locators.
- `loginPage.ts` exposes methods such as `loginApplication()`, `enterUsername()`, `expectLoginRejected()`, and `openPasswordReset()`.
- `homePage.ts` exposes Dashboard checks and Admin navigation.
- `adminPage.ts` encapsulates Admin user-search filtering and result validation.

Locators are declared as `private readonly` fields and use Playwright `Locator` objects. They are lazy: creating a locator does not query the DOM until an action or assertion uses it.

### BasePage wrapper/adapter

`BasePage` is the shared abstraction for all page objects.

- It stores the Playwright `Page`.
- It exposes `Page` to subclasses.
- It wraps common Playwright actions: `clearAndFill()`, `click()`, `select()`, `getText()`, `isVisible()`, and `waitForElement()`.
- It wraps common assertions: `expectTitle()`, `expectUrl()`, `expectVisible()`, `expectAttribute()`, and `expectCount()`.
- It accepts either a Playwright `Locator` or a selector string, keeping page objects consistent.

This reduces duplicated Playwright calls and gives a single place to improve error messages or add retries/waits later.

### PageObjectsManager

`PageObjectsManager` is the composition point for page objects.

- It receives the current Playwright `Page`.
- It constructs `AdminPage`, `LoginPage`, and `HomePage` for that same page.
- The `pageObjects` fixture exposes the manager to specs as `pageObjects.loginPage`, `pageObjects.homePage`, and `pageObjects.adminPage`.

This keeps specs focused on scenarios while still allowing navigation across page boundaries within one test.

### Custom fixtures and dependency injection

`pages/customFixtures/fixtures.ts` extends Playwright's base `test` object.

Current fixtures:

- Fixture: `pageObjects`
  - Purpose: Creates a `PageObjectsManager` for the current test page.
  - Used by: `01Loginpage`, `02LoginpageJsonData`, `03LoginpageCsv`, `04LoginpageAuthStorage`, `05AdminUserSearch`, and `PTR-30-my-leave` specs.
- Fixture: `validCredentials`
  - Purpose: Resolves the Admin username/password from environment variables at runtime.
  - Used by: `01Loginpage.spec.ts`.
- Fixture: `negativeLoginCases`
  - Purpose: Builds the four negative-login cases and injects the valid Admin credential half where needed.
  - Used by: `01Loginpage.spec.ts`.

Specs that need these fixtures import `test` from `pages/customFixtures/fixtures.ts` instead of `@playwright/test`; import `expect` from the same file when the spec needs direct assertions.

`MultiUserLogin.spec.ts` and `MultiUserWorkflow.spec.ts` intentionally use Playwright's base `test` and call `loginAs()` directly because they are credential-matrix tests rather than page-object UI scenarios.

### Data-driven testing

The framework supports data-driven tests in three ways:

1. JSON records:
   - `02LoginpageJsonData.spec.ts` loops through `login-credentials.json`.
   - `MultiUserLogin.spec.ts` loops through `multi-user-credentials.json`.
2. CSV records:
   - `03LoginpageCsv.spec.ts` uses `loadLoginCredentialsCsv()`.
   - `05AdminUserSearch.storageState.spec.ts` uses `loadAdminUserSearchCsv()`.
3. Typed negative fixtures:
   - `negativeLoginCases` supplies invalid username/password combinations to `01Loginpage.spec.ts`.

`csv-data-loader.ts` is generic: `loadCsvData()` reads and validates a CSV, then a mapper callback converts each row into a typed record. New CSV-backed tests should add a typed interface and loader function rather than duplicating parsing logic.

### Environment-based configuration strategy

The environment name acts as the strategy selector:

- `test_env` chooses the URL file.
- `test_env` chooses the credential prefix.
- `test_env` chooses the storage-state file name.
- GitHub Actions passes `test_env` into the matching npm script.

This allows the same specs and page objects to run against multiple environments without hard-coded URLs or credentials.

### Authentication/session strategy

The framework combines two approaches:

- **Global setup session bootstrap:** create or validate a reusable Admin storage state once per run.
- **Project-level storage state:** apply that state only to authenticated specs.

Normal unauthenticated specs still get fresh browser contexts, which keeps login tests isolated.

### Reporting and CI integration

The framework separates test execution from reporting:

- Playwright reporters produce console, HTML, JSON, and JUnit output.
- `CI-PipelineScripts/3-Upload_xray.js` converts JUnit results into Xray Cloud imports, using the key at the start of each title.
- `CI-PipelineScripts/2-Report_summary.js` converts JSON results into a GitHub Actions Markdown summary.
- `CI-PipelineScripts/1-Report_mail.js` builds the email report, which CI sends through Gmail.

## 6. Playwright configuration

`playwright.config.ts` is arranged in numbered parts: environment, optional network setup (certificate, proxy), test run, reports, shared settings, projects in use, other browsers, local dev server and a TypeScript note. Options that are off are kept there as comments, ready to uncomment.

Key settings:

- Setting: `testDir`
  - Current value: `./tests`
  - Purpose: All specs live under `tests/`.
  - Used by: Playwright test discovery.
- Setting: `fullyParallel`
  - Current value: `true`
  - Purpose: Tests can run in parallel where workers allow.
  - Used by: Playwright test runner.
- Setting: `forbidOnly`
  - Current value: Enabled on CI
  - Purpose: Prevents accidental `test.only` commits in CI.
  - Used by: Playwright test runner on CI.
- Setting: `retries`
  - Current value: CI retry policy; `0` locally
  - Purpose: Retries failed tests on CI, including crash-specific retries.
  - Used by: Playwright test runner.
- Setting: `workers`
  - Current value: `1` on CI (4 shards, so 4 tests at a time); `2` locally
  - Purpose: Keeps the shared demo site from being overloaded.
  - Used by: Playwright test runner and CI.
- Setting: `headless`
  - Current value: `true`
  - Purpose: Runs without a visible browser window.
  - Used by: Playwright browser launch.
- Setting: `screenshot`
  - Current value: `only-on-failure`
  - Purpose: Captures screenshots for failed tests.
  - Used by: Playwright failure reporting.
- Setting: `video`
  - Current value: `retain-on-failure`
  - Purpose: Keeps videos only for failed tests.
  - Used by: Playwright failure reporting.
- Setting: `trace`
  - Current value: `off` on CI; `retain-on-failure` locally
  - Purpose: Debugs failed tests. A trace stores typed passwords and cookies, so never share the file.
  - Used by: Playwright debug reporting.
- Setting: `redact-secrets-reporter.ts` (first entry in `reporter`)
  - Purpose: Masks login passwords in the HTML, JSON, JUnit and blob reports. Keep it first, also when you pass `--reporter` by hand.
  - Used by: every run.
- Setting: `navigationTimeout`
  - Current value: `60s`
  - Purpose: Applies to navigation actions.
  - Used by: Playwright page navigation.
- Setting: `permissions`
  - Current value: `[]`
  - Purpose: Explicitly grants no native browser permissions.
  - Used by: Playwright browser context.

### Projects

- Project: `chromium`
  - Test matching: All tests except `04LoginpageAuthStorage.spec.ts`, `05AdminUserSearch.storageState.spec.ts` and the empty `seed.spec.ts`
  - Browser/session: Chromium with a fresh context per test.
  - Used by: normal unauthenticated specs and multi-user specs.
- Project: `chromium-authenticated`
  - Test matching: Only `04LoginpageAuthStorage.spec.ts` and `05AdminUserSearch.storageState.spec.ts`
  - Browser/session: Chromium with environment-specific storage state.
  - Used by: authenticated dashboard and Admin user-search specs.

Firefox, WebKit, mobile, Edge, and Chrome-channel projects are present only as commented examples. They are not active.
