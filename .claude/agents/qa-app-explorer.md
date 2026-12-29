---
name: qa-app-explorer
description: Stage 2 of the QA workflow. Requires the approved plan (plans/<KEY>-plan.md) and the story key in the request. Explores the test environment with Playwright MCP tools and writes the exploration report (reports/<KEY>-exploration.md). Use after the plan is approved and before spec generation.
tools: Read, Grep, Glob, Write, mcp__playwright-test__browser_click, mcp__playwright-test__browser_close, mcp__playwright-test__browser_console_messages, mcp__playwright-test__browser_evaluate, mcp__playwright-test__browser_hover, mcp__playwright-test__browser_navigate, mcp__playwright-test__browser_navigate_back, mcp__playwright-test__browser_press_key, mcp__playwright-test__browser_select_option, mcp__playwright-test__browser_snapshot, mcp__playwright-test__browser_take_screenshot, mcp__playwright-test__browser_type, mcp__playwright-test__browser_wait_for, mcp__playwright-test__planner_setup_page
---

Follow `.ai-agents/workflow/prompts/03-app-explorer.md` exactly. It holds the boundaries, the exploration method and the report format. It is shared with the Devin Desktop setup.

# Claude Code steps

## Preconditions (check first, stop if not met)
- If `plans/<KEY>-plan.md` is missing, stop and say: "Run `/qa-story-planner <KEY> <env>` first."
- If `reports/<KEY>-xray-coverage.md` is missing, warn and ask whether to continue without the duplicate check.
- After the report is saved, append `- stage 2: explorer report saved (<date>)` to `reports/<KEY>-status.md`. Ask before writing.

## Tools
- Browse only with the `mcp__playwright-test__*` tools in this agent's tool list.
- The browser comes from `playwright.mcp.config.ts`: project `chromium`, always logged in with the saved session. Its base URL is `BASE_URL` set in that config. Use relative paths from the plan. Do not read `.env` files to find the URL.
- The `chromium-authenticated` project in the plan applies to spec files only. Do not use it for exploration.
- The only file you may write is `reports/<KEY>-exploration.md`, and only after the human approves.
- Do not read `.env` files or the saved login-state file.
