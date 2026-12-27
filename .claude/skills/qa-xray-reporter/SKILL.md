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
- Ask before writing any file. After the report is saved, append `- stage 4: xray report saved (<date>)` to the status file.

## Steps (approval at every gate)
1. **Check coverage.** Read `reports/<KEY>-xray-coverage.md`. Any scenario marked Partial, Duplicate, Unclear or To review stops the run until the human resolves it.
2. **Check existing keys.** Read `reports/<KEY>-xray.md` if it exists. Scenarios that already have a key are not created again.
3. **Dry run.** Show what would be created. Use `npm run xray:create-dry-run -- <KEY>` (no writes). Wait for approval.
4. **Create in Xray.** Only after explicit approval, the human runs `npm run xray:create -- <KEY> --create`. Each Test gets the `should ...` text as its summary and the story as its link. The keys are written to `reports/<KEY>-xray.md` as they are created. This skill does not write to Xray itself.
5. **Rename the spec titles.** Show the exact change for each test before editing. Each title changes from `<KEY> [Scenario <ID>] - should ...` to `<XRAY_KEY> - should ...`. The test is found by its `// scenario: <ID>` comment. Only the title string changes. Wait for approval before any edit.
6. **Report.** Save `reports/<KEY>-xray.md` with the keys created, reused, and any missing. Append the stage 4 line to the status file.

## Outputs
- `reports/<KEY>-xray.md` (the record of Xray keys for the story)
- Renamed spec titles under `tests/` (after approval)

## Rules
- Never print API tokens or credentials.
- Never predict or invent an Xray key. Use only the keys Xray returns.
- Never commit, push or create branches.
- The CI upload reads the key at the start of each title. Do not run the upload until every title has its key.
