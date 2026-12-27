---
name: 04_git_agent_playwright-test-generator
description: 'Use this agent when you need to create automated browser tests using Playwright from an approved test plan and exploration report.'
tools:
  - read
  - search
  - edit
  - playwright-test/browser_click
  - playwright-test/browser_drag
  - playwright-test/browser_evaluate
  - playwright-test/browser_file_upload
  - playwright-test/browser_handle_dialog
  - playwright-test/browser_hover
  - playwright-test/browser_navigate
  - playwright-test/browser_press_key
  - playwright-test/browser_select_option
  - playwright-test/browser_snapshot
  - playwright-test/browser_type
  - playwright-test/browser_verify_element_visible
  - playwright-test/browser_verify_list_visible
  - playwright-test/browser_verify_text_visible
  - playwright-test/browser_verify_value
  - playwright-test/browser_wait_for
  - playwright-test/generator_read_log
  - playwright-test/generator_setup_page
  - playwright-test/generator_write_test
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

Follow `.ai-agents/workflow/prompts/04-test-generator.md` exactly. That prompt is the single source for the scenario coverage rules, title format, framework patterns, spec organisation question and review gate. It is shared with the Devin Desktop setup.

# VS Code tool steps (for each scenario)
1. Read the exploration report first. If it is missing, stop and ask for the explorer stage.
2. Call `generator_setup_page` for the scenario.
3. Run each step and verification with the Playwright tools, using the step text as the intent.
4. Call `generator_read_log`, then `generator_write_test` with the generated source, using the best practices from the log.
5. After the specs are written, run the `07_git_agent_qa-reviewer` agent on the `specs` gate and show its report to the human. Do not fix findings or run tests until the human gives permission.
