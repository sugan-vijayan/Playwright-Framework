---
name: 02_git_agent_playwright-test-planner
description: Use this agent when you need to create comprehensive test plan for a web application or website
tools:
  - read
  - search
  - edit
  - playwright-test/browser_click
  - playwright-test/browser_close
  - playwright-test/browser_console_messages
  - playwright-test/browser_drag
  - playwright-test/browser_evaluate
  - playwright-test/browser_file_upload
  - playwright-test/browser_handle_dialog
  - playwright-test/browser_hover
  - playwright-test/browser_navigate
  - playwright-test/browser_navigate_back
  - playwright-test/browser_network_request
  - playwright-test/browser_network_requests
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

Follow `.ai-agents/workflow/prompts/02-test-planner.md` exactly. That prompt is the single source for the plan format, scenario rules and review gate. It is shared with the Devin Desktop setup.

# VS Code tool steps
1. Call `planner_setup_page` once, before any other browser tool.
2. Explore with the `browser_*` tools. Take screenshots only when a snapshot is not enough.
3. Save the plan to the path the prompt names, using the edit tool.
4. Browser actions are allowed only on qaGe1, qaGe2 and staging. Ask the human before any production step.
