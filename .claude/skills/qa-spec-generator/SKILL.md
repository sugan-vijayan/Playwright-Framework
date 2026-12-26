---
name: qa-spec-generator
description: Stage 3 of the QA workflow. Requires the approved plan and the explorer report (stage 2 done in the status file). Writes Playwright specs, runs them, records the result in the status file, and calls the healer only if a spec fails. Use for example /qa-spec-generator PTR-30 qaGe2.
disable-model-invocation: true
argument-hint: "<STORY-KEY> [qaGe1|qaGe2|staging]"
---

# QA Spec Generator (Stage 3)

Follow `.ai-agents/framework/safety-rules.md` and `.ai-agents/framework/copilot-instructions.md`. Read `.ai-agents/workflow/prompts/04-test-generator.md` before starting.

## Preconditions (check first, stop if not met)
- `plans/<KEY>-plan.md` must exist. If not: "Run `/qa-story-planner <KEY> <env>` first."
- `reports/<KEY>-explorer.md` must exist. If not: "Ask Claude to use the `qa-app-explorer` subagent on the plan first."
- `reports/<KEY>-status.md` should show stage 2 done. If it does not, ask the human before continuing.

## Inputs
- `.ai-agents/workflow/plans/<KEY>-plan.md` (approved)
- `.ai-agents/workflow/reports/<KEY>-explorer.md` (from `qa-app-explorer`)

## Status file
- After the run, append to `reports/<KEY>-status.md`: `- stage 3: <passed> passed, <failed> failed, <skipped> skipped (<date>)`. Ask before writing.
- A line `stage 3: all passed` is what `/qa-xray-reporter` looks for.
- Environment: default `qaGe2`. If `prod`, ask "Do you want to run in PROD?" and continue only on an explicit yes.

## Steps (approval at every gate)
1. **Pick the spec layout.** Ask the human: one file for the whole story (default), or one file per scenario group. Do not choose for them.
2. **Check the framework rules.** Use `pages/`, `pages/customFixtures/fixtures.ts` and `Utlity-Helpers/env.ts`. Use `getByRole`, `getByLabel` or `getByTestId` locators. No `waitForTimeout`, no `networkidle`, no hardcoded URLs or credentials.
3. **Propose the files.** List every spec file to create or change, with a one-line summary each. Wait for approval.
4. **Write the specs.** Titles follow `<KEY> [Scenario <ID>] - should <behaviour> when <condition>`. Xray keys go in `.ai-agents/workflow/xray-test-mappings.json`, not in titles.
5. **Register authenticated specs.** Add each new authenticated spec to `chromium-authenticated.testMatch` and `chromium.testIgnore` in `playwright.config.ts`. Show the diff and wait for approval.
6. **Run.** Show the command first, then run it after approval:
   `test_env=<env> npx playwright test tests/<file>.spec.ts --project=chromium-authenticated`
7. **Result.**
   - All pass: report the counts and go to stage 4.
   - Any fail: stop and call `qa-test-healer` for the failing tests only.

## Outputs
- New or changed spec files under `tests/`
- Updated `playwright.config.ts` and `xray-test-mappings.json` (after approval)
- Test run summary (passed, failed, skipped, with reasons)

## Rules
- Do not weaken an assertion to make a test pass. A `test.skip` or `test.fixme` needs a comment with actual and expected behaviour.
- Tests must be independent. Use synthetic data only.
- Never commit, push or create branches.
- Never read or print `.env` files or the saved login state.
