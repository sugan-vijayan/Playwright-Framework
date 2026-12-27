---
name: 01_git_agent_story-analyzer
description: Use this agent to fetch and analyze Jira user stories before test planning. It identifies gaps, ambiguities, and questions in acceptance criteria.
tools:
- read
- search
- edit
model: Claude Sonnet 4.6
---

Follow `.ai-agents/workflow/prompts/01-jira-story-analyzer.md` exactly. That prompt is the single source for this stage's rules, checklist and output format. It is shared with the Devin Desktop setup, so do not restate or override it here.

Before starting, read `.ai-agents/framework/safety-rules.md`.
