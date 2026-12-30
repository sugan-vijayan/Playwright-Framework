---
name: qa-1-plan
description: QA step 1 of 3. Checks that the Jira story is ready, writes the test plan and removes tests that are already in Xray. Use as /qa-1-plan <STORY_KEY> <ENV>.
argument-hint: "<STORY_KEY> <qaGe1|qaGe2|staging|prod>"
disable-model-invocation: true
---

# Step 1: Plan

The human gives `<STORY_KEY> <ENV>`. If one is missing, ask for it. Never take it from an earlier run.

Read `.github/qa-guide.md` first. Output: a readiness report, and an approved plan with no repeated tests. No test code in this step.

## 1. Fetch the story
If `.ai-agents/workflow/reports/<KEY>-jira-story.md` already exists, read it first, because the next command replaces it. Then run `npm run jira:story -- <KEY>`. If it fails, report the error and ask for the story text. If the story changed since the last copy, tell the human what was added, changed or removed, and what that does to the plan. Plan only from the current story.

If a plan for `<KEY>` already exists, this is an update: compare it with the current story, keep every scenario ID, give new scenarios new IDs, and list what changed when you ask for approval.

## 2. Analyse the story
Map the user roles and the main journeys. Then check every acceptance criterion for:
- **Clarity:** measurable, testable, exact messages and values given, no conflict with another criterion.
- **Behaviour:** error paths, boundaries (empty, min, max, too long), validation, special characters, no-data and first-use state.
- **Roles:** who can do this, and who must not.
- **Repeated actions:** double click or double submit, refresh, back and forward, two users at once, expired session.
- **Dependencies:** what the user sees when another service or request is slow or fails.
- **Non-functional needs:** performance, security, accessibility, browser and device support, data retention.
- **Testability:** test data, environment access, third-party services, timing.

Keep only points that matter for this story.

A product owner rarely writes edge cases such as refresh, back and forward. Finding them is our job. Decide each one:

| Edge case | Action |
|---|---|
| Useful, testable, and the right result is clear | Add a scenario: `@regression`, criterion "Not in a criterion". Use `@smoke` only when its failure is P1 |
| Cannot be tested now (no login, no data), or has almost no value | List it under "Edge cases left out" with the reason |
| The right result is not known | Ask the product owner. Never guess |

Add the 1 to 3 most useful ones for a story, by risk. More only when the risk is high, with the reason. Never leave one out silently.

## 3. Give the readiness verdict
Write `.ai-agents/workflow/reports/<KEY>-readiness.md` with `readiness-template.md` from this folder, whatever the verdict is.

- `READY`: nothing important is missing. Continue.
- `READY WITH ASSUMPTIONS`: small gaps with a safe, usual answer. Continue, and carry each assumption into the plan.
- `NOT READY`: there are no acceptance criteria, criteria conflict, or the expected result of a criterion cannot be known without guessing. Stop and write no plan. Show the verdict and the questions for the product owner, each with your recommended answer. If the human answers them here, record the answers and judge again. Otherwise ask them to update the story and run this step again.

Never lower the verdict for wording or style, and never guess to raise it.

## 4. Write the plan
Write `.ai-agents/workflow/plans/<KEY>-plan.md` with `plan-template.md` from this folder. Fill every section. If one does not apply, write "Not applicable" and why.

- **Choose scenarios with test design techniques**, not by listing ideas: equivalence classes, boundary values, decision tables for combined rules, state transitions, and error guessing from the risks. Name the technique used.
- **Set the priority by risk** (likelihood x impact), using the guide's definitions.
- **Choose the lowest level that proves the result:** API when the rule is not about the screen, UI when it is.
- **Security and misuse cases** follow the limits in the guide.
- **Performance** is a scenario only when the story gives a number. Otherwise record it as a gap.
- List what stays manual, with the reason.

## 5. Compare with Xray
Run `npm run jira:coverage -- <KEY>` after the plan is written; it resets all verdicts. Compare every scenario with both lists in the report: Tests linked to the story, and other Tests in the project. Compare the steps and expected result, not only the title. Where only a title is listed, look for its key in `tests/` and read that test.

## 6. Remove repeats
Set each verdict in the report table to exactly one of:
- `Missing`: no existing Test checks this. It stays in the plan.
- `Covered by <XRAY_KEY>`: an existing Test already checks this. Delete its `####` section from the plan and add a row to "Removed as already covered", with the evidence. Do not renumber the rest.

If a Test covers only part of a scenario, reduce the scenario to the uncovered part and mark it `Missing`. If you cannot tell, take it to section 8.

## 7. Review
Run the `qa-copilot-reviewer` agent on the `plan` gate. Fix valid findings yourself and review once more if there was a blocker or major finding. Record the result under "Review and approval" in the plan.

## 8. Ask for approval, once
Show: the readiness verdict and assumptions; the strategy in a few lines (scope, environment, browser, top risks, exit criteria); the scenarios with criterion, priority, tag and reason; the removed repeats with their Xray keys; the edge cases left out, with the reason; the reviewer's verdict; open questions with your recommended answers. Apply the answers, then set `Status: Approved` with the date.

Finish with: `Next: /qa-2-automate <KEY> <ENV>`.
