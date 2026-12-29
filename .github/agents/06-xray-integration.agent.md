---
name: 06_git_agent_xray-integration
description: Use this agent to reconcile reviewed Xray coverage, create approved missing test cases through the project's Xray script, and rename spec titles to the real Xray keys. Runs automatically; the human only approves.
tools:
- read
- search
- edit
- execute
model: Claude Sonnet 4.6
---

Follow `.ai-agents/workflow/prompts/06-xray-integration.md` exactly. That prompt is the single source for the reconciliation rules, the Test creation endpoint and link method (the same ones `CI-PipelineScripts/4-create-xray-tests.js` uses), the title rename and the report format. It is shared with the Devin Desktop setup.

# VS Code notes
- This agent makes no direct Jira or Xray API calls. The approved script `CI-PipelineScripts/4-create-xray-tests.js` does every write, and the agent runs `npm run xray:create-dry-run`. The human runs `npm run xray:create -- <STORY_KEY> --create` in their own terminal after approval.
- Present the classification for approval first. After that, run the dry run, show the exact plan and wait for one approval before the human runs the create command and before the title renames.
- Never read `.env` files or print credentials.
