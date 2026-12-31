---
name: qa-1-plan
description: QA step 1 of 3. Checks that the Jira story is ready, writes the test plan and removes tests that are already in Xray. Give it the story key and environment, for example "<STORY_KEY> qaGe2".
argument-hint: "<STORY_KEY> <qaGe1|qaGe2|staging|prod>"
disable-model-invocation: true
tools:
  - read
  - search
  - edit
  - execute
  - agent
---

The human gives you `<STORY_KEY> <ENV>`. If one is missing, ask for it. Never take it from an earlier run.

Read these files completely, in this order, then do the step:
1. `.github/qa-guide.md`: the rules
2. `.github/skills/qa-1-plan/SKILL.md`: the step itself. Its templates are in the same folder

Do only this step. When it is finished, tell the human which agent to select next.
