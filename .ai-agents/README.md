# AI QA Agents Setup

This directory contains the complete AI QA workflow system for automated E2E test generation. All components are consolidated under `.ai-agents/` for a clean, organized structure.

## Directory Structure

```
.ai-agents/
├── agents/              # Agent definitions (works with GitHub Copilot in VS Code)
│   ├── jira-story-analyzer.agent.md
│   ├── playwright-test-planner.agent.md
│   ├── app-explorer.agent.md
│   ├── playwright-test-generator.agent.md
│   ├── xray-integration.agent.md
│   └── playwright-test-healer.agent.md
├── framework/           # Framework and safety rules
│   ├── copilot-instructions.md
│   └── safety-rules.md
├── workflow/            # Workflow orchestration and outputs
│   ├── orchestrator.js  # Main workflow script
│   ├── prompts/         # Devin Desktop prompts
│   │   ├── jira-story-analyzer.md
│   │   ├── test-planner.md
│   │   ├── app-explorer.md
│   │   ├── test-generator.md
│   │   └── xray-integration.md
│   ├── plans/           # Generated test plans
│   └── reports/         # Agent outputs and workflow state
└── README.md            # This file
```

## Dual IDE Support

### VS Code with GitHub Copilot
- **Location**: `.ai-agents/agents/`
- **Usage**: Select agent from dropdown in Copilot chat
- **Format**: YAML frontmatter with tool definitions
- **Agents**: jira-story-analyzer, playwright-test-planner, app-explorer, playwright-test-generator, xray-integration, playwright-test-healer

### Devin Desktop
- **Location**: `.ai-agents/workflow/prompts/`
- **Usage**: Use orchestrator script or prompts with Devin's subagent
- **Format**: Markdown prompts for subagent_general profile
- **Orchestrator**: `npm run qa:workflow`

## Agent Workflow

1. **Jira Story Analyzer** (`jira-story-analyzer.agent.md`)
   - Fetches Jira story via API
   - Analyzes acceptance criteria
   - Identifies gaps, ambiguities, and questions

2. **Test Planner** (`playwright-test-planner.agent.md`)
   - Creates comprehensive test plan
   - Identifies happy path (smoke) vs regression scenarios
   - Tags scenarios appropriately (@smoke, @regression)

3. **App Explorer** (`app-explorer.agent.md`)
   - Uses Playwright MCP to explore the application
   - Identifies page elements and navigation flows
   - Documents interaction patterns

4. **Test Generator** (`playwright-test-generator.agent.md`)
   - Generates Playwright test code
   - Uses existing page objects
   - Applies @smoke and @regression tags

5. **Xray Integration** (`xray-integration.agent.md`)
   - Creates test cases in Xray via API
   - Links test cases to Jira stories
   - Applies smoke/regression labels

## Running the Workflow

### Option 1: Orchestrator Script (Recommended for Devin)

```bash
npm run qa:workflow
```

This will:
1. Prompt for Jira story key and environment
2. Guide you through each agent step with approval gates
3. Save outputs to `.devin/workflow/reports/` and `.devin/workflow/plans/`
4. Provide final instructions for commit and push

### Option 2: VS Code with GitHub Copilot

1. Open VS Code with GitHub Copilot enabled
2. Open the Copilot chat panel
3. Select the agent from the dropdown (e.g., "jira-story-analyzer")
4. Provide the input (Jira story key, environment, etc.)
5. Review the output and proceed to the next agent

### Option 3: Devin Desktop with Prompts

1. Use the prompts in `.ai-agents/workflow/prompts/`
2. Invoke Devin's subagent with the appropriate prompt
3. Review outputs and proceed step by step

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

- Agents run locally (Copilot in VS Code, Devin Desktop), not in CI pipeline
- Pipeline handles test execution and result reporting
- Human approval gates at each critical step
- Generated tests follow existing framework patterns
- Both IDE systems share the same framework rules and safety rules
