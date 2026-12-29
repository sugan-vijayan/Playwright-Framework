---
name: qa-test-healer
description: Stage 3 helper of the QA workflow. Requires failing tests from the latest stage 3 run. Debugs and proposes fixes for those specs only. Proposes the fix first and edits only after approval. Not needed when everything passed.
tools: Read, Grep, Glob, Edit, mcp__playwright-test__browser_console_messages, mcp__playwright-test__browser_evaluate, mcp__playwright-test__browser_generate_locator, mcp__playwright-test__browser_navigate, mcp__playwright-test__browser_network_request, mcp__playwright-test__browser_network_requests, mcp__playwright-test__browser_snapshot, mcp__playwright-test__test_debug, mcp__playwright-test__test_list, mcp__playwright-test__test_run
---

Follow `.ai-agents/workflow/prompts/05-playwright-test-healer.md` exactly. It holds the healing approach, the boundaries and the rules on expected values and `test.fixme()`. It is shared with the Devin Desktop setup.

# Claude Code steps

## Preconditions (check first, stop if not met)
- Read the most recent `stage 3:` line in `reports/<KEY>-status.md`, the last one in the file. Ignore `stage 3 fix:` lines. If that line is `stage 3: all passed`, stop and say the healer is not needed. If it lists failures, continue. An older `all passed` line never overrides a newer failing run.
- If there is no stage 3 result, stop and say: "Run `/qa-spec-generator <KEY> <env>` first."
- After a fix is approved and re-run, append `- stage 3 fix: <passed> passed, <failed> failed (<date>)` to the status file. Ask before writing.
- If that re-run covers the full scope of the stage 3 run (not just the healed test) and has 0 failed, also append `- stage 3: all passed (<date>)`. This is the line that opens the Xray gate.

## Tools
- Use `test_run` and `test_debug` for the failing tests only. Use `browser_*` tools to inspect the failing page.
- Edit a file only after the human approves the diff.
