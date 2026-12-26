---
name: qa-xray-reporter
description: Stage 4 of the QA workflow. Requires a green stage 3 result in the status file (stage 3 all passed). Checks that every test has an Xray key and that the mapping is complete, then prepares the Xray step. Use as /qa-xray-reporter PTR-30.
disable-model-invocation: true
argument-hint: "<STORY-KEY>"
---

# QA Xray Reporter (Stage 4)

Follow `.ai-agents/framework/safety-rules.md`. Read `.ai-agents/workflow/prompts/06-xray-integration.md` before starting.

## Preconditions (check first, stop if not met)
- `reports/<KEY>-status.md` must show `stage 3: all passed`. If it shows failures, or no stage 3 line exists, stop and say: "Run `/qa-spec-generator <KEY> <env>` first, and make sure every test passes."
- `plans/<KEY>-plan.md` and `reports/<KEY>-xray-coverage.md` must exist.
- After the report is saved, append `- stage 4: xray report saved (<date>)` to the status file. Ask before writing.

## Steps (approval at every gate)
1. **Check the mapping.** Every scenario in `plans/<KEY>-plan.md` must have a key in `.ai-agents/workflow/xray-test-mappings.json`. Every JUnit testcase must resolve to a key, or nothing uploads. Report any missing key and stop.
2. **Check duplicates.** Compare the mapped keys with `reports/<KEY>-xray-coverage.md`. Reuse existing Xray tests. Create new ones only when the human approves each one.
3. **Dry run.** Show what would be created or linked. Use `npm run xray:create-dry-run` (no writes). Wait for approval.
4. **Write.** Only after explicit approval, the human runs the create or upload step (`npm run xray:create`, or the CI upload). This skill does not write to Xray itself.
5. **Report.** Save `.ai-agents/workflow/reports/<KEY>-xray.md` with the keys created, reused and missing.

## Outputs
- `reports/<KEY>-xray.md`
- Updated `xray-test-mappings.json` (after approval)

## Rules
- The Xray write scripts are hardcoded to PTR-30. Before running them for another story, stop and ask the human to change the key in the script.
- Never print API tokens or credentials.
- Never commit, push or create branches.
