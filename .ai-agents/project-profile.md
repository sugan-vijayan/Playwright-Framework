# Project Profile: PlawrightFramewWork1 (OrangeHRM demo)

Only this file changes when the project changes. The strategy, agents, skills and safety rules read project values from here.

## Application
- Name: OrangeHRM demo
- Test framework: TypeScript + Playwright Test

## Environments
- Names: `qaGe1`, `qaGe2`, `staging`, `prod`
- Default environment: `qaGe2`. Never use it silently: agents ask first, and a direct run prints a notice.
- Environment URLs: `environmentConfig/.env.<name>`
- Secrets: `environmentConfig/.env.local` (git-ignored, never read by agents)

## Paths
- Specs: `tests/`
- Page objects: `pages/` (base class `pages/00-basePage.ts`, registry `pages/pageObjectsManager.ts`)
- Fixtures: `pages/customFixtures/fixtures.ts`
- Test data: `TestData/`
- Utilities: `Utlity-Helpers/` (`env.ts`, `auth-helpers.ts`)
- Playwright config: `playwright.config.ts`
- Plans: `.ai-agents/workflow/plans/<KEY>-plan.md`
- Reports: `.ai-agents/workflow/reports/<KEY>-exploration.md`
- Xray report (keys per story): `.ai-agents/workflow/reports/<KEY>-xray.md`

## Playwright projects
- `chromium`: fresh browser context, logged out (for specs that must start logged out)
- `chromium-authenticated`: uses the saved admin session
- A new authenticated spec must be added to both `chromium-authenticated.testMatch` and `chromium.testIgnore` in `playwright.config.ts`. Other new specs, including `tests/api-*.spec.ts`, run in `chromium` with no registration.

## Tags
- `@smoke`, `@regression`

## Commands
- Typecheck: `npm run typecheck`
- Run scopes (headless, set `test_env` first, e.g. `$env:test_env='qaGe2'` in PowerShell):
  - Specific story: `npx playwright test -g "<STORY_KEY>"`
  - Specific test: `npx playwright test -g "<STORY_KEY> \[Scenario <ID>\]"`
  - Smoke: `npx playwright test --grep @smoke`
  - Regression: `npx playwright test --grep @regression`
- Headed round (same scope, add `--headed`): `npx playwright test <scope args> --headed`
- Run one spec file: `npx playwright test tests/<file>.spec.ts --project=chromium-authenticated`
- Note: `chromium-authenticated` only matches the two authenticated specs. Do not add `--project` to story, specific-test, smoke or regression scopes, because those must include the logged-out and API specs too.

## Tracking
- Jira project key: `PTR` (story keys look like `PTR-<number>`)
- Story key: given per run (the `<STORY_KEY>` placeholder; each run uses the key of the story being tested). Never stored in this file.
- Xray create: `npm run xray:create-dry-run -- <STORY_KEY>`, then `npm run xray:create -- <STORY_KEY> --create`. Human-approved. The Claude steps use `npm run xray:publish-dry-run -- <STORY_KEY>` and `npm run xray:publish -- <STORY_KEY>`, which also rename the titles and comment on the story.
- Xray keys go into the spec titles after creation (`<XRAY_KEY> - should ...`). The CI upload reads them. The workflow input `story_key` is optional: it stops the upload when a title starts with the story key by mistake (see `CI-CD-PIPELINE.md`).

## Known exceptions
- Some existing page objects still use XPath. Do not copy that pattern into new code.
- Authentication runs in global setup before every run, so admin credentials are always needed.
