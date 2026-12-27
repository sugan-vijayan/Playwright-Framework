---
name: qa-xray-reporter
description: Stage 4 of the QA workflow. Requires a green stage 3 result in the status file (stage 3 all passed). Creates the missing Xray Tests under the story, records their keys, and renames the spec titles to start with those keys after approval. Use as /qa-xray-reporter <STORY-KEY>.
disable-model-invocation: true
argument-hint: "<STORY-KEY>"
---

# QA Xray Reporter (Stage 4)

Follow `.ai-agents/framework/safety-rules.md` and `.ai-agents/framework/test-strategy.md`. Read `.ai-agents/workflow/prompts/06-xray-integration.md` before starting. The story key comes from the arguments for this run and is never stored or assumed.

## Preconditions (check first, stop if not met)
- `reports/<KEY>-status.md` must show `stage 3: all passed`. If it shows failures, or no stage 3 line exists, stop and say: "Run `/qa-spec-generator <KEY> <env>` first, and make sure every test passes."
- `plans/<KEY>-plan.md` and `reports/<KEY>-xray-coverage.md` must exist.
- The writes to Jira/Xray and the spec title renames happen only after approval gate 2. The status-file line needs its own approval.

## Steps (runs automatically; the human only approves)
The human approves at two points only: the coverage classification (step 1) and one go-ahead before the writes and renames (step 3).

1. **Check coverage (approval gate 1).** Read `reports/<KEY>-xray-coverage.md`. Ask the human only for scenarios marked Partial, Duplicate or Unclear, or To review. Do not decide them yourself. Wait for approval of the classification before continuing.
2. **Check existing keys and dry run.** Read `reports/<KEY>-xray.md` if it exists. The script skips scenarios that already have a key. Run `npm run xray:create-dry-run -- <KEY>` (no writes), then compare its output with step 1. If they differ, stop and report the difference.
3. **Approval gate 2.** Show the exact Tests, links and spec title changes. Wait for one explicit approval.
4. **Create in Xray.** After approval, run `npm run xray:create -- <KEY> --create`. The script creates the Tests, links them to the story and writes `reports/<KEY>-xray.md`. This skill never calls Jira or Xray directly.
5. **Rename the spec titles.** Each title changes from `<KEY> [Scenario <ID>] - should ...` to `<XRAY_KEY> - should ...`. Find each test by its `// scenario: <ID>` comment. Change only the title string. Keep the steps, expected results, code and comment.
6. **Report.** Check that the script's `reports/<KEY>-xray.md` has exactly one key per scenario, and that every key came from the script output (none invented). If a scenario has no key, or more than one, stop and report it; do not fix it by hand. Otherwise summarise the keys created, reused and missing in chat. Ask before appending `- stage 4: xray report saved (<date>)` to the status file.

## Outputs
- `reports/<KEY>-xray.md` (written by the script, not by this skill)
- Renamed spec titles under `tests/` (after approval)

## Rules
- Never print API tokens or credentials.
- Never predict or invent an Xray key. Use only the keys Xray returns.
- Never commit, push or create branches.
- Do not run the Xray upload locally. CI imports the JUnit results once every title starts with its key.
