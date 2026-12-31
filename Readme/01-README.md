# AI QA Agents Setup (Copilot)

> **Old page:** the Copilot agents 01 to 07 and the `npm run qa:workflow` script described here were removed on 30 December 2026, so these steps no longer work. For Copilot, use [copilot-workflow.md](../copilot-workflow.md). For Claude Code, use [claude-workflow.md](../claude-workflow.md).

This directory contains the complete AI QA workflow system for automated E2E test generation. All components are consolidated under `.ai-agents/` for a clean, organized structure.

📚 **New to AI QA?** Start with the [Beginner's Guide](02-BEGINNER-GUIDE.md) for a step-by-step walkthrough.

⚡ **Daily Reference?** Use the [Daily Workflow](03-DAILY-WORKFLOW.md) for quick step-by-step instructions.

## 🎯 **Recent Improvements**

The following improvements have been implemented based on Principal QA review:

- ✅ **Test Generator Framework Training** - Agent now follows existing framework patterns
- ✅ **Page Object Creation** - Agent can create page objects with `edit` tool
- ✅ **Flexible File Communication** - Yes/no option for auto-load vs manual paste
- ✅ **Performance Testing** - Test planner includes performance scenarios
- ⏸️ **Test Data Generation** - Optional, can be added if needed

## Directory Structure

```
.github/
└── agents/              # Copilot agent definitions
    ├── 01-jira-story-analyzer.agent.md
    ├── 02-playwright-test-planner.agent.md
    ├── 03-app-explorer.agent.md
    ├── 04-playwright-test-generator.agent.md
    ├── 05-playwright-test-healer.agent.md
    └── 06-xray-integration.agent.md

.ai-agents/
├── framework/           # Framework and safety rules
│   ├── copilot-instructions.md
│   └── safety-rules.md
├── workflow/            # Workflow orchestration and outputs
│   ├── orchestrator.js  # Main workflow script
│   ├── plans/           # Generated test plans
│   └── reports/         # Agent outputs and workflow state
└── README.md            # This file
```

## IDE Support

### VS Code with GitHub Copilot
- **Location**: `.github/agents/`
- **Usage**: Select agent from dropdown in Copilot chat
- **Format**: YAML frontmatter with tool definitions
- **Agents**: 01-jira-story-analyzer, 02-playwright-test-planner, 03-app-explorer, 04-playwright-test-generator, 05-playwright-test-healer, 06-xray-integration


## Agent Workflow

1. **Jira Story Analyzer** (`01-jira-story-analyzer.agent.md`)
   - Fetches Jira story via API
   - Analyzes acceptance criteria
   - Identifies gaps, ambiguities, and questions

2. **Test Planner** (`02-playwright-test-planner.agent.md`)
   - Creates comprehensive test plan
   - Identifies happy path (smoke) vs regression scenarios
   - Tags scenarios appropriately (@smoke, @regression)

3. **App Explorer** (`03-app-explorer.agent.md`)
   - Uses Playwright MCP to explore the application
   - Identifies page elements and navigation flows
   - Documents interaction patterns

4. **Test Generator** (`04-playwright-test-generator.agent.md`)
   - Generates Playwright test code
   - Uses existing page objects
   - Applies @smoke and @regression tags

5. **Test Healer** (`05-playwright-test-healer.agent.md`) - Optional
   - Debugs and fixes failing Playwright tests
   - Updates selectors and assertions
   - Iterates until tests pass
   - Can be skipped if tests are already passing

6. **Xray Integration** (`06-xray-integration.agent.md`)
   - Creates test cases in Xray via API
   - Links test cases to Jira stories
   - Applies smoke/regression labels

## Running the Workflow

### Option 1: Orchestrator Script

```bash
npm run qa:workflow
```

This will:
1. Prompt for Jira story key and environment
2. Guide you through each agent step with approval gates
3. Save outputs to `.ai-agents/workflow/reports/` and `.ai-agents/workflow/plans/`
4. Provide final instructions for commit and push

### Option 2: VS Code with GitHub Copilot

1. Open VS Code with GitHub Copilot enabled
2. Open the Copilot chat panel
3. Select the agent from the dropdown (e.g., "jira-story-analyzer")
4. Provide the input (Jira story key, environment, etc.)
5. Review the output and proceed to the next agent


## Environment Variables Required

For Xray Integration:
- `XRAY_CLIENT_ID` - Xray Cloud client ID
- `XRAY_CLIENT_SECRET` - Xray Cloud client secret
- `JIRA_BASE_URL` - Jira base URL
- `JIRA_USER_EMAIL` - Jira user email
- `JIRA_API_TOKEN` - Jira API token

For Test Environment:
- `BASE_URL` - Application base URL (set via test_env)
- Environment-specific credentials in `environmentConfig/.env.*`

## Output Files

- Test plans: `.ai-agents/workflow/plans/<STORY_KEY>-plan.md`
- Analyzer reports: `.ai-agents/workflow/reports/<STORY_KEY>-analyzer.md`
- Exploration reports: `.ai-agents/workflow/reports/<STORY_KEY>-exploration.md`
- Workflow state: `.ai-agents/workflow/reports/workflow-<STORY_KEY>-<timestamp>.json`

## Integration with Existing Pipeline

After the workflow completes:
1. Review generated tests in `tests/` directory
2. Review test plan in `.ai-agents/workflow/plans/`
3. Commit changes: `git add . && git commit -m "Add tests for <STORY_KEY>"`
4. Push to trigger pipeline: `git push`
5. Pipeline runs tests and imports results to Xray (existing workflow)

## Safety Rules

All agents follow the safety rules in `.ai-agents/framework/safety-rules.md`:
- Approval required before file creation/modification
- No destructive operations without confirmation
- No guessing or inventing information
- No handling of sensitive data (credentials, tokens)
- Version control handled by humans only

## Notes

- Agents run locally (Copilot in VS Code), not in CI pipeline
- Pipeline handles test execution and result reporting
- Human approval gates at each critical step
- Generated tests follow existing framework patterns
- Both IDE systems share the same framework rules and safety rules
