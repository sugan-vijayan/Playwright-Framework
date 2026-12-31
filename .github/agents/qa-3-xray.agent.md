---
name: qa-3-xray
description: QA step 3 of 3. Creates the approved tests in Jira Xray, puts the real keys in the test titles and checks the full trace. Give it the story key and environment, for example "<STORY_KEY> qaGe2".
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
2. `.github/skills/qa-3-xray/SKILL.md`: the step itself. Its templates are in the same folder

Do only this step. When it is finished, tell the human which agent to select next.
