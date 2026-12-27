---
name: 05_git_agent_playwright-test-healer
description: Use this agent when you need to debug and fix failing Playwright tests
tools:
  - read
  - search
  - edit
  - playwright-test/browser_console_messages
  - playwright-test/browser_navigate
  - playwright-test/browser_evaluate
  - playwright-test/browser_generate_locator
  - playwright-test/browser_network_request
  - playwright-test/browser_network_requests
  - playwright-test/browser_snapshot
  - playwright-test/test_debug
  - playwright-test/test_list
  - playwright-test/test_run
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

Follow `.ai-agents/workflow/prompts/05-playwright-test-healer.md` exactly. That prompt is the single source for the healing approach and the rules on expected values, `test.fixme()` and approval. It is shared with the Devin Desktop setup.

# VS Code tool steps
1. Run the tests with `test_run` to find the failures, then `test_debug` for each failing test.
2. Before you edit, use `browser_navigate` and `browser_snapshot` to inspect the failing page. Use `browser_generate_locator` for selectors. Never guess selectors.
3. Show each fix as a diff and wait for approval. Fix one error at a time, then re-run.
