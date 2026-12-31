---
name: qa-2-automate
description: QA step 2 of 3. Explores the app, writes the Playwright tests for the approved plan, fixes test problems and writes the test report. Use as /qa-2-automate <STORY_KEY> <ENV>.
argument-hint: "<STORY_KEY> <qaGe1|qaGe2|staging|prod>"
disable-model-invocation: true
---

# Step 2: Automate

The human gives `<STORY_KEY> <ENV>`. If one is missing, ask for it. Never take it from an earlier run.

Read `.github/qa-guide.md` first. Output: one stable, passing test for every scenario in the plan, and a test report.

Start only if `.ai-agents/workflow/plans/<KEY>-plan.md` says `Status: Approved`. Otherwise stop with: `Run /qa-1-plan <KEY> <ENV> first`. Check the plan's entry criteria; if one is not met, stop and say which.

If this story's tests already exist, compare them with the plan. Write any scenario that has no test, then go to section 5.

## 1. Ask where the tests go, once
Search `tests/` for specs of the same feature, then offer, with your recommendation:
- add to an existing spec (name it)
- one new spec, `tests/<KEY>-<feature>.spec.ts`
- two new specs, `.smoke.spec.ts` and `.regression.spec.ts`

API scenarios go to `tests/api-<feature>.spec.ts`, never into a UI spec. In the same message ask about any change the guide says needs approval.

## 2. Explore the app
Walk **every** planned scenario, not only the first, with the `playwright-test/browser_*` tools. Call `playwright-test/planner_setup_page` once first.
- This browser uses the `test_env` that VS Code was started with (`qaGe2` if unset). Check it with `echo $env:test_env`. If it is not `<ENV>`, stop and tell the human to close every VS Code window and run `$env:test_env='<ENV>'; code .` in PowerShell in the project folder.
- It is logged in as admin. Do not submit anything that changes shared data unless a scenario needs it.
- The tests run headless in a small window, because the config sets no fixed size. So look at each screen once in a small and once in a large window (`browser_resize`). A page can show cards instead of a table, or start with a panel closed.
- For every screen that loads data, look once with a slow service: delay its request by a few seconds with `browser_route` or `page.route`. Record what shows before the answer arrives. If the page looks finished too early, the test must wait for the answer, not only for the spinner.
- A new browser context copies the saved login. To explore logged out, open it with an empty session: `storageState: { cookies: [], origins: [] }`.
- Confirm each locator, message and state on the page. Never guess one. Note loading states, console errors and failed requests.
- If the app contradicts the plan, do not adapt the plan. Collect the differences and ask.

Record it in `.ai-agents/workflow/reports/<KEY>-exploration.md` with the template in `report-templates.md` in this folder. Then close the exploration browser. An open one locks `test-results/`, and the next test run waits without a message; if a run does not start, check this first, and stop only the browser you opened.

## 3. Write the tests
Follow the guide's Framework, Test format and Test data rules, page objects first. Study `tests/01Loginpage.spec.ts`, `pages/loginPage.ts` and `pages/customFixtures/fixtures.ts` for the pattern. The login spec is older and uses `test.describe`; new specs are flat (see the guide).
- Cover every scenario in the plan and nothing outside it. If one cannot be automated, list it in the test report with the reason; never leave it out silently.
- Put one `/* */` block above each test with the precondition (if any), the numbered steps and the expected result from the plan. Put no comments on the step lines inside the test. The `// scenario` line stays between the block and `test(`. Example: `tests/PTR-30-my-leave.spec.ts`.
- Add a new spec that uses the saved session to both `chromium-authenticated.testMatch` and `chromium.testIgnore` in `playwright.config.ts`. An existing spec keeps its project, so do not put logged-in tests in a logged-out spec.

## 4. Check and review
Run `npm run typecheck` and `npm run lint`. Run `npx playwright test <spec files> --list --reporter=list` (without `--reporter=list` it replaces the real results in `test-results/`) and confirm that every scenario appears exactly once, in the right project. Then run the `qa-copilot-reviewer` agent on the `specs` gate, fix valid findings, and review once more if there was a blocker or major finding.

## 5. Run and find the cause
Run only this story's spec files with `test_env` set to `<ENV>`. For each failure, read the error first, then look at the live page, console and network. Classify it before changing anything:

| Cause | Action |
|---|---|
| **Test problem** (locator, timing, data) | Fix the cause, one failure at a time. At most 3 attempts per test, then report it |
| **Environment problem** (site down, login failed) | Stop and report it. Change no test |
| **Application defect** (expected and actual differ) | Never change the expected result. Write a defect draft in the report and ask |

- Never delete, skip or loosen a test to get a pass. `test.fixme` needs the human's yes and a comment with actual and expected behaviour.
- If you changed a shared page object, fixture or helper, also run the other specs that use it.

## 6. Prove the tests can be trusted
When all pass, run them 3 times. This does not replace the human run:

```powershell
$env:test_env='<ENV>'; npx playwright test <spec files> --repeat-each=3 --reporter=./Utlity-Helpers/redact-secrets-reporter.ts,list
```

If a scenario cannot be repeated safely, say so in the report. A test that fails once here is flaky: find the cause, do not only run it again.

For each P1 test, also prove that it can fail: change its expected value for a moment, run it, confirm that it fails for that reason, and put the value back. Check the diff afterwards. A test that still passes checks nothing; fix it.

## 7. Report and hand over for the human run
Write `.ai-agents/workflow/reports/<KEY>-test-report.md` with the template in `report-templates.md`. Show the results, the exit criteria and anything unresolved. Then give this for the final run, which must include every test of the story:

```powershell
$env:test_env='<ENV>'; npx playwright test <spec files>
```

To watch it in a browser, they can add `--headed`; this is optional.

Finish with: `If all tests pass: /qa-3-xray <KEY> <ENV>. If any fail: /qa-2-automate <KEY> <ENV> again.`
