---
name: qa-spec-generator
description: Stage 3 of the QA workflow. Requires the approved plan and the explorer report (stage 2 done in the status file). Writes Playwright specs, runs them, records the result in the status file, and calls the healer only if a spec fails. Use for example /qa-spec-generator <STORY_KEY> qaGe2.
disable-model-invocation: true
argument-hint: "<STORY_KEY> [qaGe1|qaGe2|staging]"
---

# QA Spec Generator (Stage 3)

Follow `.ai-agents/framework/safety-rules.md`, `.ai-agents/framework/test-strategy.md`, `.ai-agents/framework/copilot-instructions.md` and `.ai-agents/framework/training-guide.md`. Read project values (environments, paths, Playwright projects, tags, Jira key) from `.ai-agents/project-profile.md`. Read `.ai-agents/workflow/prompts/04-test-generator.md` before starting.

## Preconditions (check first, stop if not met)
- `plans/<KEY>-plan.md` must exist. If not: "Run `/qa-story-planner <KEY> <env>` first."
- **Mandatory:** the `qa-app-explorer` subagent must run on the approved plan before any spec is written. Do not write specs from the plan alone, even if the human asks to skip it.
- `reports/<KEY>-exploration.md` must exist. If not, stop and say: "Ask Claude to use the `qa-app-explorer` subagent on the plan first."
- `reports/<KEY>-status.md` must contain the line `stage 2: explorer report saved`. If the exploration file exists but this line is missing, stop and ask the human before continuing.

## Inputs
- `.ai-agents/workflow/plans/<KEY>-plan.md` (approved)
- `.ai-agents/workflow/reports/<KEY>-exploration.md` (from `qa-app-explorer`)

## Status file
- After the run, append one line to `reports/<KEY>-status.md`, after approval:
  - if `failed` is 0: `- stage 3: all passed (<date>)`
  - otherwise: `- stage 3: <passed> passed, <failed> failed, <skipped> skipped (<date>)`
- Skipped scenarios do not block `all passed`, but each skip must be listed with its reason in the summary.
- The status file is append-only, so the last `stage 3:` line decides the gate. An older `all passed` never overrides a newer failing run. `stage 3: all passed` is the only pass line `/qa-xray-reporter` accepts. Never write it when any test failed, and never write it from a partial run (a single scenario or a single healed test). It must come from the full scope run in step 7.
- After the spec review (step 5a), add `- review specs: <verdict> (<n> blockers, <n> major, <n> minor)`. Ask before writing.
- Environment: default `qaGe2`. If `prod`, ask "Do you want to run in PROD?" and continue only on an explicit yes.

## Steps (approval at every gate)
1. **Pick the spec layout.** Ask the human to choose one of the layouts in `04-test-generator.md` (Spec Organization): a single file for the whole story, a split into `.smoke.spec.ts` and `.regression.spec.ts`, or an API split. For the API split, scenarios that test an API directly go to `tests/api-<feature>.spec.ts`: ask whether to add to an existing API spec for that feature or create a new one, and propose a new file only if none exists. Do not choose for them.
2. **Check the framework rules.** Use `pages/`, `pages/customFixtures/fixtures.ts` and `Utlity-Helpers/env.ts`. For UI tests, use `getByRole`, `getByLabel` or `getByTestId` locators. API tests use the `request` fixture (see the API Tests section in `04-test-generator.md`). No `waitForTimeout`, no `networkidle`, no hardcoded URLs or credentials. Cover every `@smoke` and `@regression` scenario in the plan. Skip a scenario only if its selectors are missing from the exploration report, and list it with the reason. Use the `validCredentials` and `negativeLoginCases` fixtures; ask before adding a new fixture.
3. **Propose the files.** List every spec file to create or change, with a one-line summary each. Wait for approval.
4. **Write the specs.** Titles follow `<KEY> [Scenario <ID>] - should <behaviour> when <condition>`. Xray keys are not added here; the Xray stage renames titles later. Put `// spec: <plan path>` and `// seed: <seed file>` comments at the top of each file, and a comment with the step text before each step.
5. **Register authenticated specs.** Add each new authenticated spec to `chromium-authenticated.testMatch` and `chromium.testIgnore` in `playwright.config.ts`. API and other logged-out specs need no registration. Show the diff and wait for approval. After approval, run `npx playwright test --list` and confirm every new spec file appears under a project.
5a. **Review the specs (automatic, read-only).** Once the specs and config are written, run the `qa-reviewer` subagent on the `specs` gate for `<KEY>`. Show its full report. Do not fix anything yet. Ask the human for permission before changing any file or running the tests. Fixes go back through step 3 or 5 for approval.
6. **Choose the run scope.** Ask the human to pick one, do not choose for them:
   - a specific story (all tests with the story key, e.g. `<STORY_KEY>`)
   - a specific test (one scenario ID or title)
   - smoke (`@smoke`)
   - regression (`@regression`)
   Build the command from `.ai-agents/project-profile.md` for the chosen scope and show it. Run it only after approval.
7. **Run.** Run the chosen scope in headless mode, after approval. Use the run command and project name from `.ai-agents/project-profile.md`.
8. **Result.**
   - Any fail: stop and call `qa-test-healer` for the failing tests only. Do not change expected values (number, text, date or any other value) to match the UI. Wait for human confirmation before each fix, and before any assertion change.
   - A test is done only when it passes in a real browser. Writing it is not enough.
9. **Headed round (optional, the human decides).** Once the headless run is all green, ask the human whether to run the same scope once more in headed mode (`--headed`). If they say no, skip it and go to step 10. If they say yes, show the command and run it after approval. If the headed round fails, go back to the failure steps in step 8.
10. **Summary.** When the run passes (and the headed round too, if the human ran it), summarise: what is tested, which business rules are covered, which scope was run, and any missing `data-testid` attributes. Then go to stage 4.

## Outputs
- New or changed spec files under `tests/`
- Updated `playwright.config.ts` (after approval)
- Test run summary (passed, failed, skipped, with reasons)

## Rules
- Do not weaken an assertion to make a test pass. A `test.skip` or `test.fixme` needs a comment with actual and expected behaviour.
- Tests must be independent. Use synthetic data only.
- Never commit, push or create branches.
- Never read or print `.env` files or the saved login state.
