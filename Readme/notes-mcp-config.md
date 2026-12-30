# Notes: MCP config files

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off.

The repo has two MCP config files that define the same `playwright-test` server.

| File               | Read by                             | Top-level key | Notes |
|--------------------|-------------------------------------|---------------|-------|
| `.vscode/mcp.json` | VS Code (GitHub Copilot agent mode) | `servers`     | Includes `"inputs": []`, which VS Code expects. |
| `.mcp.json`        | Claude Code (project scope)         | `mcpServers`  | Untracked in git until it is committed. |


- .vscode/mcp.json is for VS Code (GitHub Copilot agent mode). It uses the servers key that VS Code expects.
- .mcp.json is for Claude Code. It uses the mcpServers key that Claude Code expects. Claude Code reads it from the project root.
- Both define the same server: `npx playwright run-test-mcp-server --config=playwright.mcp.config.ts`.
- The top-level keys differ because each client expects its own key, so the two files cannot be merged into one.
- The Playwright browser uses the `test_env` that was set when the editor or Claude Code started, or `qaGe2` if none was set. To change it for Claude Code, set `"env": { "test_env": "<ENV>" }` in `.claude/settings.local.json` and restart.
- Keep both if you use both VS Code Copilot and Claude Code. If you use only one, the other file is not needed.
- The only differences apart from the key are line endings and the trailing newline.

# Notes: `user-invocable` and `disable-model-invocation`

These two frontmatter fields apply to **skills** (`SKILL.md`) only. They are not valid in **agents** (`.claude/agents/*.md`), so the current agent files don't use them.

|          Field             | Default |             `true`                                             | `false` |
|----------------------------|---------|----------------------------------------------------------------|---------|
| `user-invocable`           | `true`  | Shown in the `/` menu.                                         | Hidden from the `/` menu. Only Claude can invoke it. |
| `disable-model-invocation` | `false` | Claude cannot load it automatically. Only `/name` triggers it. | Claude can load it automatically. |

- The two fields are independent. Neither set: you and Claude can invoke. `disable-model-invocation: true`: only you. `user-invocable: false`: only Claude.
- Agents support a different set of fields: `name`, `description`, `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `autoCompactWindow`, `skills`, `mcpServers`, `hooks`, `memory`, `background`, `omitClaudeMd`, `effort`, `isolation`, `color`, `initialPrompt`, `experimental`. Unknown fields are ignored without an error.
- Agents can't preload a skill that has `disable-model-invocation: true` through their `skills` field.
- Sources: [Skills docs](https://code.claude.com/docs/en/skills) and [Subagents docs](https://code.claude.com/docs/en/sub-agents). The field list was summarized from the fetched pages, so check them if you need exact wording.

