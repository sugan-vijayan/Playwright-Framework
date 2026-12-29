---
name: qa-3-xray
description: QA step 3 of 3. After all tests pass, creates them in Jira Xray, reads the real keys back, puts them in the spec titles and adds a coverage comment to the story. Use as /qa-3-xray <STORY_KEY> <ENV>.
disable-model-invocation: true
argument-hint: "<STORY_KEY> <qaGe1|qaGe2|staging|prod>"
---

# Step 3: Publish to Xray

Read `.claude/qa-guide.md` first. All Jira work goes through one script. Never call Jira or Xray directly, and never type or guess a key.

1. **Dry run.** Run `npm run xray:publish-dry-run -- <KEY>`. It writes nothing. It stops if a test is missing from the latest run, did not pass, or changed after it. If it stops, show its message and the command or step that fixes it.
2. **Check for new repeats.** Someone may have added a Test since step 1. If the coverage report is not from today, tell the human and recommend running the comparison in `/qa-1-plan` again before publishing.
3. **Ask for approval, once.** Show the Tests to create, the scenarios already covered by existing Tests, the spec files whose titles will change, and that a comment will be added to `<KEY>`. Wait for a clear yes.
4. **Publish.** Run `npm run xray:publish -- <KEY>`. For each test the script creates it, links it to the story, reads it back from Jira, and only then puts the returned key in the spec title. Last, it comments on the story. If it stops part way, show the message; running it again continues without creating duplicates.
5. **Verify.** Run `npm run typecheck`. Confirm that each key in `.ai-agents/workflow/reports/<KEY>-xray.md` appears in exactly one spec title, and that no `[Scenario` title is left for this story.
6. **Report** a table: criterion, scenario, tag, Xray key, spec file. Include the scenarios covered by existing Tests.

Finish by telling the human to review the diff, commit and push. CI (`.github/workflows/playwright.yml`) then updates pass or fail in Xray for the tests it runs.
