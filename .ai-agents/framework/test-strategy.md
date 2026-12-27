# Test Strategy (portable, project-independent)

This file is the same for every project. Project-specific values (environments, paths, Jira key, Playwright projects, tags in use) live in `.ai-agents/project-profile.md`. When this file and the profile disagree about a project value, the profile wins. When a rule here conflicts with `safety-rules.md`, `safety-rules.md` wins.

## 1. Purpose
Automated end-to-end tests protect the business outcomes a user depends on. A test that passes but does not check a business outcome gives false confidence, so every test must check one.

## 2. Scope
- **In scope for automation:** critical user journeys, business rules with clear expected results, and regression risks that repeat each release.
- **Out of scope for automation (leave to manual or other levels):** visual design judgement, one-off exploratory checks, load and performance, and anything that needs data the team cannot create safely.
- Each story gets a written plan before any test is written. The plan lists scenarios with a scenario ID, a business outcome and a priority.

## 3. Test levels and tags
- `@smoke`: a happy path plus critical negative cases. Must be fast and stable. Run on every change.
- `@regression`: edge cases and less critical paths. Run before release or on a schedule.
- Every test has exactly one level tag. Tags come from the profile.

## 4. Environments
- Run against non-production environments by default. Use the environment names listed in the profile.
- Production runs need an explicit yes from the human each time (see `safety-rules.md`).
- Environment URLs come from configuration, never from inside a test.

## 5. Test design rules
- Each test is independent: it creates or chooses its own data and does not depend on another test's result or order.
- Each test asserts at least one business outcome, not only that a page loaded.
- Titles state the behaviour and the condition, for example `should show the discounted total when a coupon is applied`.
- Each test maps to one scenario ID in the approved plan. Before Xray, the title carries the story key and scenario ID. After Xray creates the test, the title starts with its Xray key (`<XRAY_KEY> - should ...`); the scenario tag is removed.
- Use synthetic data only. No real customer data.

## 6. Locators and waits
- Prefer role, label and test-id locators. Avoid XPath and long CSS chains.
- Add a test id where none exists and the element is needed. List the missing ids in the summary.
- No fixed sleeps. Use auto-waiting and web-first assertions.
- Never guess a selector. Verify it against the live page or the source.

## 7. Failure handling
- Read the error first: timeout, element not found, assertion mismatch, network failure, or environment slowness or downtime.
- Diagnose the root cause before changing code. Do not retry blindly.
- Classify each failure as test defect, environment issue, or application defect.
- Never change an expected value (number, text, date or any other assertion value) to match what the application shows. Report both values as a possible application defect.
- Every change to a test needs human confirmation before it is applied. A test is done only when it passes in a real browser.
- Skips (`test.skip` or `test.fixme`) need a comment with the actual and expected behaviour, and human approval.

## 8. Approval gates (human decides)
1. Test plan approved before any test is written.
2. Test file list approved before files are created.
3. Each fix or assertion change approved before it is applied.
4. Test-management updates (creating or linking test cases) approved before they are written.
5. Production runs approved by an explicit yes.

## 9. Run scope and headed check
- The person running the tests chooses the scope: a specific story, a specific test, smoke, or regression. The agent never picks the scope.
- After a full headless pass, the human may choose to run the same scope once in headed mode. This is optional. If the human runs it, it must also pass.

## 10. Reporting
After each run, report: counts of passed, failed and skipped tests with reasons; what was tested; which business rules are covered; any application defects found; and any missing test ids.

## 11. Security and data
- No credentials, tokens or personal data in code, prompts or chat.
- Secrets come from local, git-ignored configuration.
- See `safety-rules.md` for the full rules.
