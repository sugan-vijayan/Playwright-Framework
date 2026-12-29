# Playwright Framework KT Guide

This repository contains a TypeScript Playwright Test framework for OrangeHRM end-to-end automation. It is designed to keep test code readable while centralizing environment configuration, credentials, browser session setup, page locators, test data, reporting, and CI/CD integration.

The framework currently targets the OrangeHRM demo application. All environment URL files point to the same demo URLs today, but the structure supports separate QA, staging, and production endpoints.

## At a Glance

- **TypeScript + Playwright Test** end-to-end automation framework.
- **Page Object Model** — specs call page-object methods, not raw locators; shared actions live in `BasePage`.
- **Environment-driven** — `test_env` selects `qaGe1`, `qaGe2`, `staging`, or `prod` via `environmentConfig/.env.*` files.
- **Credential-based auth** — secrets stay out of the repo; resolved from environment variables / `.env.local`.
- **Reused Admin sessions** — `global-setup.ts` saves Playwright storage state so authenticated specs skip repeated logins.
- **Two test projects** — `chromium` for fresh-context specs, `chromium-authenticated` for storage-state specs (`04`/`05`).
- **Data-driven tests** — JSON/CSV test data in `TestData/`, loaded through fixtures and `csv-data-loader.ts`.
- **CI/CD ready** — GitHub Actions workflow with HTML/JSON/JUnit reports, Xray import, and Jira comments.
- **Multi-user scenarios** — interactive runner (`run-multiuser-scenario.js`) validates accept/reject login matrices.

## 1. Framework Mental Model

A new engineer should understand the framework as five layers:

1. **Execution entry points** — npm scripts, the interactive multi-user runner, or direct Playwright commands.
2. **Configuration and environment loading** — `playwright.config.ts`, `load-environment.ts`, `env.ts`, and `environmentConfig/`.
3. **Authentication bootstrap** — `global-setup.ts`, `auth-helpers.ts`, `auth-storage-state.ts`, and Playwright storage state.
4. **Test architecture** — specs in `tests/`, custom fixtures, the page-object manager, page objects, and `BasePage`.
5. **Data, reporting, and CI/CD** — `TestData/`, `CI-PipelineScripts/`, GitHub Actions, Xray, and report artifacts.

```text
Developer or CI
  │
  ├─ npm run env:<environment>          # one fixed spec per environment (CI path)
  ├─ npm run multiuser:<environment>    # interactive multi-user path
  └─ npx playwright test <spec>         # direct/local path; test_env must be set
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

## 2. Repository Map and File Purposes

### Root files

- `package.json` — Defines npm scripts, dependencies, and the CommonJS package mode. The `env:*` scripts run `01Loginpage.spec.ts`; `test:login` runs the same file on the environment in `test_env`; `multiuser:*` scripts launch the interactive scenario runner.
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
- `Readme.md` — This onboarding and architecture document.
  - Why: gives new engineers the execution flow, file purposes, patterns, commands, and troubleshooting context.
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
  - Used by: `PageObjectsManager`, then exposed to login specs through the `pageObjects` fixture.
- `pages/homePage.ts` — Dashboard navigation, reload, Admin menu access, and dashboard assertions.
  - Why: centralizes post-login navigation and authenticated landing-page checks.
  - Used by: `PageObjectsManager`, then exposed to login/authenticated specs through `pageObjects.homePage`.
- `pages/adminPage.ts` — Admin user-search locators and methods for filtering by role/employee and verifying one matching result row.
  - Why: encapsulates OrangeHRM Admin table filters and result validation.
  - Used by: `PageObjectsManager`, then `05AdminUserSearch.storageState.spec.ts`.
- `pages/pageObjectsManager.ts` — Composition point that creates the Login, Home, and Admin page objects for the current Playwright `Page`.
  - Why: gives specs one manager object instead of manually constructing page objects.
  - Used by: the `pageObjects` fixture in `pages/customFixtures/fixtures.ts`.
- `pages/customFixtures/fixtures.ts` — Extends Playwright `test` with `pageObjects`, `validCredentials`, and `negativeLoginCases` fixtures.
  - Why: injects page objects and reusable test data into specs through Playwright's fixture system.
  - Used by: `01Loginpage`, `02LoginpageJsonData`, `03LoginpageCsv`, `04LoginpageAuthStorage`, and `05AdminUserSearch` specs.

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
- `CI-PipelineScripts/1-Report_mail.js` — Optional Microsoft Graph email reporter. The workflow step is currently commented out, so no email is sent.
  - Why: can notify stakeholders by email if the workflow step is enabled later.
  - Used by: the commented email step in `playwright.yml`; also exports helpers used by `2-Report_summary.js`.
- `.github/workflows/playwright.yml` — Main CI workflow for manual, nightly and PR runs, environment selection, test execution, Xray import, Jira comment, artifact upload, and summary.
  - Why: automates the standard `env:*` test path and reporting integrations.
  - Used by: GitHub Actions on pull request, nightly schedule, and manual workflow dispatch.
- `.github/workflows/copilot-setup-steps.yml` — Bootstrap workflow that installs dependencies and Playwright browsers for Copilot/agent setup.
  - Why: prepares the repository environment for AI/Copilot-assisted work.
  - Used by: GitHub Actions/Copilot setup steps.
- `.github/agents/` — Optional GitHub Copilot Playwright planner/generator/healer agent definitions. They are not part of the normal test runtime.
  - Why: supports AI-assisted test planning, generation, and failure healing.
  - Used by: GitHub Copilot/agent tooling when enabled.
- `.vscode/mcp.json` — Configures the Playwright test MCP server for IDE/AI-assisted test work.
  - Why: exposes Playwright test tools to the IDE/AI workflow.
  - Used by: VS Code/IDE MCP clients that read this configuration.
- `Certificates/` — Dummy certificate files for optional SSL/root-CA scenarios. The SSL injection code in `playwright.config.ts` is commented out.
  - Why: reserves space for corporate SSL/custom-root-certificate testing.
  - Used by: the commented SSL injection snippet in `playwright.config.ts` if enabled later.
- `plannerFileForMCP/` — Historical planning/reference notes, including an unrelated Leaftaps example. These files are not executed by the framework.
  - Why: preserves earlier planning prompts/examples for reference.
  - Used by: humans or AI tools reviewing prior planning material; not used by Playwright runtime.

## 3. How Execution Starts

### Normal environment run

Example:

```bash
npm run env:qaGe2
```

Step-by-step flow:

1. npm runs the `env:qaGe2` script from `package.json`.
2. `cross-env` sets `test_env=qaGe2` for the child process.
3. `npx playwright test 01Loginpage.spec.ts` starts the Playwright CLI with a file filter.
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
11. Specs `01` to `03` run in the `chromium` project; `04` and `05` run in `chromium-authenticated`.
12. Playwright creates an isolated browser context and page for each test.
13. Each test navigates to `ENVs.LOGIN_URL`, receives fixtures, calls page-object methods, and performs assertions.
14. Reporters write console output, `playwright-report/`, `test-results/report.json`, and `test-results/junit-results.xml`.

### Direct Playwright run

`npx playwright test --list` can list tests without running global setup. However, executing tests directly requires `test_env` to be set.

This fails because credential resolution requires `test_env`:

```bash
npx playwright test tests/01Loginpage.spec.ts
```

Use one of these patterns instead:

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

## 4. Environment and Credential Model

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

`loadEnvironment()` returns the selected environment to `playwright.config.ts`, but it does not assign `process.env.test_env`. The npm scripts, multi-user runner, or a manual shell/CI environment variable must set `test_env` so `auth-helpers.ts` can resolve credential prefixes.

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

## 5. Authentication and Storage State

Playwright storage state stores cookies/local storage so authenticated tests do not need to log in repeatedly.

Flow:

1. `playwright.config.ts` computes `authStatePath` using `getAuthStorageStatePath(selectedEnvironment)`.
2. `global-setup.ts` runs once before tests.
3. If `Utlity-Helpers/StorageStateAuth/orangehrm-auth-<environment>.json` exists, global setup opens the Dashboard with that state.
4. If the Dashboard loads and the `Dashboard` heading is visible, the saved session is reused.
5. If the session is missing or redirected to login, global setup performs a fresh Admin login and writes a new storage-state file.
6. The `chromium-authenticated` project applies that storage state to `04LoginpageAuthStorage.spec.ts` and `05AdminUserSearch.storageState.spec.ts`.
7. The normal `chromium` project does not use storage state; its tests start with fresh contexts.

Important behaviors:

- Global setup runs for every Playwright execution, including login-only specs.
- Global setup launches its own Chromium browser independent of the configured test projects.
- `auth-hooks.ts` exists as an optional hook, but no current spec imports it.
- `ensureAuthenticated()` in `auth-helpers.ts` is only used by `auth-hooks.ts`; it is not part of the active project-level storage-state flow.
- Storage-state files contain session data and must remain ignored by Git.

## 6. Design Patterns and Architecture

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
  - Used by: `01Loginpage`, `02LoginpageJsonData`, `03LoginpageCsv`, `04LoginpageAuthStorage`, and `05AdminUserSearch` specs.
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
- `CI-PipelineScripts/1-Report_mail.js` is an optional Microsoft Graph email reporter, currently disabled.

## 7. Test Inventory

At the time of writing, `npx playwright test --list` reports 24 discovered tests across 7 files. The count changes when data files add records.

- Spec: `01Loginpage.spec.ts`
  - Project: `chromium`
  - Data source: `validCredentials`, `negativeLoginCases`
  - Coverage: 12 login-page scenarios mapped to `PTR-6` through `PTR-17`.
  - Used by: `env:*` npm scripts, GitHub Actions, and Xray reporting.
- Spec: `02LoginpageJsonData.spec.ts`
  - Project: `chromium`
  - Data source: `login-credentials.json`
  - Coverage: One JSON-driven login test per record; currently `TC001`.
  - Used by: direct/local Playwright runs with `test_env` set; not part of the `env:*` CI path. Marked `xray: none`.
- Spec: `03LoginpageCsv.spec.ts`
  - Project: `chromium`
  - Data source: `login-credentials.csv`
  - Coverage: One CSV-driven login test per row; currently `TC001`.
  - Used by: direct/local Playwright runs with `test_env` set; not part of the `env:*` CI path. Marked `xray: none`.
- Spec: `04LoginpageAuthStorage.spec.ts`
  - Project: `chromium-authenticated`
  - Data source: Saved storage state
  - Coverage: Dashboard opens and remains authenticated after reload.
  - Used by: the `chromium-authenticated` Playwright project.
- Spec: `05AdminUserSearch.storageState.spec.ts`
  - Project: `chromium-authenticated`
  - Data source: `admin-user-search.csv`
  - Coverage: Admin user search by role and employee; currently `TC002`.
  - Used by: the `chromium-authenticated` Playwright project.
- Spec: `MultiUserLogin.spec.ts`
  - Project: `chromium`
  - Data source: `multi-user-credentials.json`
  - Coverage: Six individual login tests for all configured user records.
  - Used by: SCE1 through `run-multiuser-scenario.js` or direct Playwright runs.
- Spec: `MultiUserWorkflow.spec.ts`
  - Project: `chromium`
  - Data source: `WORKFLOW_USERS` + JSON
  - Coverage: One test per selected user for SCE2; placeholder skipped test when no users are selected.
  - Used by: SCE2 through `run-multiuser-scenario.js` or direct Playwright runs with `WORKFLOW_USERS`.

### `01Loginpage.spec.ts` Jira mapping

- Test key: `PTR-17`
  - Scenario covered: Displays the login form and expected fields.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-16`
  - Scenario covered: Logs in successfully with valid credentials.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-15`
  - Scenario covered: Submits valid credentials when Enter is pressed.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-14`
  - Scenario covered: Rejects an invalid password.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-13`
  - Scenario covered: Rejects an invalid username.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-12`
  - Scenario covered: Rejects both invalid credentials.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-11`
  - Scenario covered: Shows required errors when both fields are empty.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-10`
  - Scenario covered: Shows a required error when username is empty.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-9`
  - Scenario covered: Shows a required error when password is empty.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-8`
  - Scenario covered: Keeps the password masked by default.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-7`
  - Scenario covered: Opens the forgot-password page and returns with Cancel.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.
- Test key: `PTR-6`
  - Scenario covered: Treats whitespace-only credentials as required fields.
  - Used by: `01Loginpage.spec.ts` title and Xray `test_key` mapping.

## 8. Playwright Configuration Details

Key settings in `playwright.config.ts`:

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
  - Test matching: All tests except `04LoginpageAuthStorage.spec.ts` and `05AdminUserSearch.storageState.spec.ts`
  - Browser/session: Chromium with a fresh context per test.
  - Used by: normal unauthenticated specs and multi-user specs.
- Project: `chromium-authenticated`
  - Test matching: Only `04LoginpageAuthStorage.spec.ts` and `05AdminUserSearch.storageState.spec.ts`
  - Browser/session: Chromium with environment-specific storage state.
  - Used by: authenticated dashboard and Admin user-search specs.

Firefox, WebKit, mobile, Edge, and Chrome-channel projects are present only as commented examples. They are not active.

## 9. Reporting and CI/CD Flow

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

- Runs on manual dispatch, nightly (20:30 UTC, `env:qaGe2`), and on pull requests to `main` or `master` (smoke tests by default).
- Lets manual runs choose `qaGe1`, `qaGe2`, `staging`, or `prod`; default is `qaGe2`. `prod` also needs `confirm_prod` set to `yes` and cannot be run from a pull request.
- Uses the selected GitHub environment and sets `test_env`.
- Runs `npm ci`, installs Playwright browsers, then runs `npm run env:<selected environment>`.
- Each `env:*` script runs one fixed spec, so a new spec runs in CI only after its file is added to the script.
- Gives the test step only the credentials of the selected environment.
- Runs the type check, lint and script unit tests in a separate `quality` job.
- `test-gate` fails if the code checks, the tests, the report or the Xray upload fail.
- Uploads `playwright-report/`, `test-results/report.json`, and `test-results/junit-results.xml` as an artifact with 7-day retention.
- Adds a Markdown summary through `CI-PipelineScripts/2-Report_summary.js`.
- Imports JUnit results into Xray through `CI-PipelineScripts/3-Upload_xray.js`.
- Adds a Jira comment to the Test Execution after a successful Xray import.
- Keeps the Microsoft Graph email step commented out.

### Xray requirements

The flow has two title stages:

1. **Before Xray:** the generated title is `<STORY_KEY> [Scenario <ID>] - should <behaviour> when <condition>`, for example `<STORY_KEY> [Scenario 1.1] - should show the dashboard when a valid user logs in`.
2. **After Xray creates the test:** Xray returns a key, and the title is renamed (after approval) to `<XRAY_KEY> - should <behaviour> when <condition>`, for example `PTR-45 - should show the dashboard when a valid user logs in`. The `// scenario: <ID>` comment stays in the spec.

`3-Upload_xray.js` reads the Xray key from the start of each title. It stops without uploading if a title still has `[Scenario …]`, if a title key equals the story key, or if two tests share a key. The story key is optional: pass it as the `story_key` input when you run the workflow, or set `XRAY_STORY_KEY`. Without it, the story-key guard is skipped and a warning is printed.

A test that has no Xray Test yet can be left out on purpose with `annotation: { type: "xray", description: "none" }`. CI lists those tests in a warning. Any other test without a key still stops the upload.

Use only real Xray Test keys returned by Xray. Never write keys into titles by hand or guess them. The Xray report `.ai-agents/workflow/reports/<STORY_KEY>-xray.md` records the keys for each story.

The workflow imports into the Test Execution set by `XRAY_TEST_EXECUTION_KEY`, which defaults to `PTR-5`.

## 10. Common Commands

```bash
# Install dependencies
npm ci

# Install Playwright browsers
# Windows/local: npx playwright install chromium
# Linux/CI:     npx playwright install --with-deps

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

## 11. How to Extend the Framework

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

## 12. Troubleshooting Guide

- Symptom: `Set test_env to one of: prod, qaGe1, qaGe2, staging`
  - Likely cause: Direct Playwright command was run without `test_env`.
  - Fix: Use an `npm run env:*` / `multiuser:*` script or set `test_env` manually.
- Symptom: `Set "QA_GE2_LOGIN_ADMIN_USERNAME" ...`
  - Likely cause: Missing prefixed credential variable.
  - Fix: Add the variable to `environmentConfig/.env.local` or the environment/secrets store.
- Symptom: `Missing BASE_URL/LOGIN_URL/DASHBOARD_URL`
  - Likely cause: Environment file is incomplete.
  - Fix: Add all three URL variables to `environmentConfig/.env.<test_env>`.
- Symptom: Global setup fails before tests
  - Likely cause: Admin credentials are missing/invalid, Dashboard is unreachable, or storage state cannot be refreshed.
  - Fix: Verify Admin credentials, URLs, network access, and the saved state file.
- Symptom: Authenticated specs fail but login specs pass
  - Likely cause: Saved storage state is stale or the authenticated project is not selected.
  - Fix: Confirm `chromium-authenticated` project selection and let global setup refresh state.
- Symptom: Xray import cancelled
  - Likely cause: One or more JUnit testcases lack a `PTR-<number>` key.
  - Fix: Create the Xray Test and rename the title, or mark the test `xray: none` on purpose.
- Symptom: `Production runs are blocked`
  - Likely cause: `ALLOW_PROD` is not set.
  - Fix: Get approval, then set `ALLOW_PROD=yes` for that run only.
- Symptom: `npx playwright test --list` works but execution fails
  - Likely cause: Listing does not run global setup or fixtures.
  - Fix: Set `test_env` and provide required credentials before executing.

## 13. Current Scope and Known Limitations

- All checked-in environment URL files currently point to the same OrangeHRM demo application.
- Only Chromium-based projects are active; Firefox, WebKit, and mobile projects are commented out.
- Specs `02` to `05` have no Xray Tests yet, so their results are not uploaded.
- JSON and CSV login specs currently contain only one Admin credential case each.
- Multi-user specs cover six configured user records, but expected-rejection cases depend on the configured environment credentials.
- Global setup runs even for test files that do not need authentication.
- `auth-hooks.ts` and `ensureAuthenticated()` are present but not used by the active specs.
- `Certificates/` and the SSL/proxy snippets in `playwright.config.ts` are optional/disabled; the SSL example path does not match the current `Certificates/` folder name, so correct it before enabling.
- `plannerFileForMCP/` contains reference/planning material, including an unrelated Leaftaps example; it is not part of the OrangeHRM runtime.

## 14. One-Page Execution Summary

For a standard CI-style run:

```text
npm run env:qaGe2
  -> cross-env sets test_env=qaGe2
  -> Playwright loads playwright.config.ts
  -> loadEnvironment() loads environmentConfig/.env.qaGe2 and optional .env.local
  -> loadEnvironment() validates URLs
  -> config selects chromium-authenticated storage-state path
  -> globalSetup validates or creates Admin storage state
  -> Playwright filters tests to 01Loginpage.spec.ts
  -> chromium project runs 12 PTR login scenarios
  -> each test gets a fresh page/context, navigates to LOGIN_URL, uses fixtures and page objects
  -> assertions validate login, validation, masking, and forgot-password behavior
  -> reporters write HTML/JSON/JUnit output
  -> CI uploads artifacts, imports JUnit to Xray, and comments on Jira
```
