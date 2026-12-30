---
name: qa-3-xray
description: QA step 3 of 3. Creates the approved tests in Jira Xray, puts the real keys in the test titles and checks the full trace. Use as /qa-3-xray <STORY_KEY> <ENV>.
argument-hint: "<STORY_KEY> <qaGe1|qaGe2|staging|prod>"
disable-model-invocation: true
---

# Step 3: Publish to Xray

The human gives `<STORY_KEY> <ENV>`. If one is missing, ask for it. Never take it from an earlier run.

Read `.github/qa-guide.md` first. All Jira work goes through one script. Never call Jira or Xray directly, and never type or guess a key.

1. **Check the exit criteria** in the plan against `.ai-agents/workflow/reports/<KEY>-test-report.md` and the latest run. If one is not met, stop, say which, and name the step that fixes it. Only the human can accept an open defect or a scenario that is not automated; record who accepted it, and why, in the test report. Move an accepted, not automated scenario from the plan's "Scenarios" to "Stays manual", or the publish script will expect a test for it.
2. **Dry run.** Run `npm run xray:publish-dry-run -- <KEY>`. It writes nothing. It stops if a test is missing from the latest run, did not pass, or changed after it. If it stops, show its message and the command or step that fixes it.
3. **Check for changes.** Read the saved story, fetch it again with `npm run jira:story -- <KEY>` and compare. If a criterion changed since the plan was approved, stop and tell the human. Someone may have added a Test since step 1. If the coverage report is not from today, tell the human and recommend running the comparison in `/qa-1-plan` again before publishing.
4. **Ask for approval, once.** Show the exit criteria result, the Tests to create, the scenarios already covered by existing Tests, the spec files whose titles will change, open defects, and that a comment will be added to `<KEY>`. In the same message ask whether to add the spec file to the `env:*` scripts in `package.json`: CI runs only the files named there, so without this the new tests get no result in Xray. Wait for a clear yes.
5. **Publish.** Run `npm run xray:publish -- <KEY>`. For each test the script creates it, links it to the story, reads it back from Jira, and only then puts the returned key in the spec title. Last, it comments on the story. If it stops part way, show the message; running it again continues without creating duplicates.
6. **Verify.** Run `npm run typecheck` and `npm run lint`. Fill in the Xray column of the traceability table in the test report. Then run the `qa-copilot-reviewer` agent on the `trace` gate. If it finds a wrong or missing key, stop and report it; do not correct a key by hand.
7. **Report** the traceability table: criterion, scenario, priority, tag, spec file, result, Xray key, defect. Include the scenarios covered by existing Tests, and list any remaining risk.

Finish by telling the human to review the diff, commit and push, and then to start the GitHub run with these values:

| Field | Value |
|---|---|
| Branch | the working branch |
| Environment | `<ENV>` |
| Tag | `all` (a smoke run leaves the regression tests without a result) |
| `story_key` | `<KEY>` |
| `confirm_prod` | empty; `yes` only for an approved `prod` run |

When it is green, every new key must show a result in the Test Execution (`PTR-5` unless the GitHub variable `XRAY_TEST_EXECUTION_KEY` is set). The run links the Tests to it, so nobody links them by hand. The story is finished only then.
