---
name: qa-2-automate
description: QA step 2 of 3. Explores the app, writes the Playwright tests for the approved plan, and fixes failing ones. Run it again to fix failures. Use as /qa-2-automate <STORY_KEY> <ENV>.
disable-model-invocation: true
argument-hint: "<STORY_KEY> <qaGe1|qaGe2|staging|prod>"
---

# Step 2: Automate

Read `.claude/qa-guide.md` first. Output: one passing test for every scenario in the plan.

Start only if `.ai-agents/workflow/plans/<KEY>-plan.md` says `Status: Approved`. Otherwise stop with: `Run /qa-1-plan <KEY> <ENV> first`.

If this story's tests already exist, skip to 5.

1. **Ask where the tests go, once.** Search `tests/` for specs of the same feature, then offer, with your recommendation:
   - add to an existing spec (name it)
   - one new spec, `tests/<KEY>-<feature>.spec.ts`
   - two new specs, `.smoke.spec.ts` and `.regression.spec.ts`

   In the same message ask about any change the guide says needs approval.
2. **Explore.** Walk the planned scenarios with the `mcp__playwright-test__browser_*` tools, and confirm the locators, messages and states.
   - This browser uses the `test_env` that Claude was started with (`qaGe2` if unset). Check it with `echo $test_env`. If it is not `<ENV>`, stop and tell the human to set `"env": { "test_env": "<ENV>" }` in `.claude/settings.local.json` and restart Claude.
   - It is logged in as admin. Do not submit anything that changes shared data unless a scenario needs it.
   - If the app contradicts the plan, do not adapt the plan. Collect the differences and ask.
3. **Write the tests** in the guide's format, with page objects first. Add a new spec that uses the saved session to both `chromium-authenticated.testMatch` and `chromium.testIgnore` in `playwright.config.ts`. An existing spec keeps its project, so do not put logged-in tests in a logged-out spec.
4. **Check and review.** Run `npm run typecheck` and `npm run lint`. Run `npx playwright test <spec files> --list` and confirm that every scenario appears exactly once, in the right project. Then run the `qa-reviewer` agent on the `specs` gate and fix valid findings.
5. **Run and fix.** Run only this story's spec files with `test_env` set to `<ENV>`. For each failure find the cause first, from the error and the live page:
   - **Test problem** (locator, timing, data): fix it. At most 3 attempts per test, then report it.
   - **Environment problem** (site down, login failed): stop and report it.
   - **Expected and actual results differ:** possible application bug. Never change the expected result. Report both values and ask.
6. **Hand over for the human run.** Show the scenario, test and result table, and anything unresolved. Then give this for the final run, which must include every test of the story:

   ```powershell
   $env:test_env='<ENV>'; npx playwright test <spec files>
   ```

Finish with: `If all tests pass: /qa-3-xray <KEY> <ENV>. If any fail: /qa-2-automate <KEY> <ENV> again.`
