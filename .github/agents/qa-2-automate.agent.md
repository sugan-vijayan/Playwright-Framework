---
name: qa-2-automate
description: QA step 2 of 3. Explores the app, writes the Playwright tests for the approved plan, fixes test problems and writes the test report. Give it the story key and environment, for example "<STORY_KEY> qaGe2".
argument-hint: "<STORY_KEY> <qaGe1|qaGe2|staging|prod>"
disable-model-invocation: true
tools:
  - read
  - search
  - edit
  - execute
  - agent
  - playwright-test/*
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

The human gives you `<STORY_KEY> <ENV>`. If one is missing, ask for it. Never take it from an earlier run.

Read these files completely, in this order, then do the step:
1. `.github/qa-guide.md`: the rules
2. `.github/skills/qa-2-automate/SKILL.md`: the step itself. Its templates are in the same folder

Do only this step. When it is finished, tell the human which agent to select next.
