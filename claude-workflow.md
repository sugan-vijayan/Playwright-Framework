# QA Workflow in Claude Code

Three steps, run in number order. An independent reviewer checks steps 1 and 2 automatically.

```
Jira story
   |
/qa-1-plan       read story > plan > compare with Xray > remove repeats > REVIEW > you approve
   |
/qa-2-automate   explore app > write tests > REVIEW > run and fix > you run once
   |
/qa-3-xray       you approve > create in Xray > read real key back > update spec title > comment on story
   |
You commit and push > CI runs > Xray shows pass or fail
```

## How to run

Give the story key and the environment every time. Nothing is remembered between stories.

| Step | Type in Claude Code | You do |
|---|---|---|
| 1 | `/qa-1-plan <STORY_KEY> <ENV>` | Approve the plan and the removed repeats |
| 2 | `/qa-2-automate <STORY_KEY> <ENV>` | Choose the spec file, then run the tests once yourself |
| 3 | `/qa-3-xray <STORY_KEY> <ENV>` | Approve the upload, then commit and push |

`<ENV>` is `qaGe1`, `qaGe2`, `staging` or `prod`. If you leave it out, Claude asks where to run before it starts; it never uses the default silently. `prod` always asks for a yes.

If a test fails in your run, run step 2 again: it finds the existing tests and fixes them.

## What is traced in Jira

- Each new test is a Jira Xray Test linked to the story, labelled `smoke` or `regression`.
- The story gets one comment that lists each scenario, its acceptance criterion, its Xray key, and which scenarios were already covered by older Tests.
- The Xray key is in the spec title, so CI can update the right Test.

Keys always come from Jira. If your story is 200 and a colleague creates 201 to 206, your test simply gets the next key, and the title is changed only after that key is read back and confirmed.

## Safety

- Rules for every step: `.claude/qa-guide.md`.
- `.claude/settings.json` blocks Claude from reading `.env` files and saved logins, and makes it ask before any Xray upload.
- Claude never commits, pushes or deletes files in this workflow.

## Scripts behind the steps

| Command | Writes to Jira? |
|---|---|
| `npm run jira:story -- <KEY>` | No |
| `npm run jira:coverage -- <KEY>` | No |
| `npm run xray:publish-dry-run -- <KEY>` | No |
| `npm run xray:publish -- <KEY>` | Yes, after approval |

## Known limits

- CI calls `npm run env:<name>`, and each of those runs one fixed spec file. A new spec does not run in CI until its file is added there.
- Exploring in another environment needs `test_env` set before Claude starts; step 2 checks this and tells you what to do.
- The CI project key is fixed as `PTR` in `.github/workflows/playwright.yml`.

The Copilot agents in `.github/agents/` are a separate, older workflow.
