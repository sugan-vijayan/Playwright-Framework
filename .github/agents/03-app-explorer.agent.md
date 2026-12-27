---
name: 03_git_agent_app-explorer
description: Use this agent to explore the application using Playwright MCP tools, identifying page elements, navigation flows, and interaction patterns for test generation.
tools:
  - read
  - search
  - edit
  - playwright-test/browser_click
  - playwright-test/browser_close
  - playwright-test/browser_console_messages
  - playwright-test/browser_evaluate
  - playwright-test/browser_hover
  - playwright-test/browser_navigate
  - playwright-test/browser_navigate_back
  - playwright-test/browser_press_key
  - playwright-test/browser_select_option
  - playwright-test/browser_snapshot
  - playwright-test/browser_take_screenshot
  - playwright-test/browser_type
  - playwright-test/browser_wait_for
  - playwright-test/planner_setup_page
model: Claude Sonnet 4.6
mcp-servers:
  playwright-test:
    type: stdio
    command: npx
    args:
      - playwright
      - run-test-mcp-server
      - --config=playwright.mcp.config.ts
    tools:
      - "*"
---

Follow `.ai-agents/workflow/prompts/03-app-explorer.md` exactly. That prompt is the single source for the exploration rules, the report format and the approval rules. It is shared with the Devin Desktop setup.

# VS Code tool steps
1. Call `planner_setup_page` once, then use the `browser_*` tools. Use `browser_snapshot` for structure and `browser_evaluate` for element properties.
2. Use the saved login state. Do not log in with credentials. If it has expired, stop and ask the human to refresh it.
3. Do not create page objects here. Recommend them in the report; the generator creates them after approval.
