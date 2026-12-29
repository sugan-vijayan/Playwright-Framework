---
name: qa-1-plan
description: QA step 1 of 3. Reads the Jira story, plans the tests, compares them with the Tests already in Xray and removes repeats with a note. Use as /qa-1-plan <STORY_KEY> <ENV>.
disable-model-invocation: true
argument-hint: "<STORY_KEY> <qaGe1|qaGe2|staging|prod>"
---

# Step 1: Plan

Read `.claude/qa-guide.md` first. Output: an approved plan with no repeated tests. No test code in this step.

1. **Fetch the story.** Run `npm run jira:story -- <KEY>`. If it fails, report the error and ask for the story text.
2. **Analyse.** For each acceptance criterion consider: error paths, boundaries (empty, min, max, too long), roles, no-data state, validation messages, special characters, double submit, refresh and back, expired session, and slow or failed requests. Keep only cases that make sense for this story. If there are no acceptance criteria, ask for them and stop.
3. **Write the plan** to `.ai-agents/workflow/plans/<KEY>-plan.md` in the format below.
4. **Compare with Xray.** Run `npm run jira:coverage -- <KEY>` after the plan is written; it resets all verdicts. Compare every scenario with both lists in the report: Tests linked to the story, and other Tests in the project. Compare the steps and expected result, not only the title. Where only a title is listed, look for its key in `tests/` and read that test.
5. **Remove repeats.** Set each verdict in the report table to exactly one of:
   - `Missing`: no existing Test checks this. It stays in the plan.
   - `Covered by <XRAY_KEY>`: an existing Test already checks this. Delete its `####` section from the plan and add a row to "Removed as already covered". Do not renumber the rest.

   If a Test covers only part of a scenario, reduce the scenario to the uncovered part and mark it `Missing`. If you cannot tell, take it to step 7.
6. **Review.** Run the `qa-reviewer` agent on the `plan` gate. Fix valid findings yourself and review once more if there was a blocker.
7. **Ask for approval, once.** Show: the scenarios with criterion, tag and reason; the removed repeats with their Xray keys; assumptions; open questions with your recommended answers. Apply the answers and set `Status: Approved` in the plan.

Finish with: `Next: /qa-2-automate <KEY> <ENV>`.

## Plan format

The scripts read the `####` headings and the bold fields, so keep them exactly.

```md
# Test Plan: <KEY> - <story summary>
Status: Draft

## Strategy
In scope, out of scope, test data, risks, assumptions. A few lines.

## Scenarios
### 1. <group>
#### 1.1 <scenario name>
- **Acceptance criterion:** AC1
- **Tag:** @smoke
- **Why this tag:** <one line>
- **Preconditions:** <state, role>
- **Steps:**
  1. <step>
- **Expected outcome:** <business result>

## Removed as already covered
| Scenario | Name | Existing Xray Test | Note |
|---|---|---|---|

## Acceptance criteria coverage
| Criterion | Scenarios or existing Xray Tests |
|---|---|
```
