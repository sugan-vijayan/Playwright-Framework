# Notes: skill and agent file structure

Skills live in `.claude/skills/<name>/SKILL.md`. Agents live in `.claude/agents/<name>.md`. Both are Markdown files with two parts: frontmatter and a body.

## Frontmatter

- A YAML block between two `---` lines at the top of the file.
- Metadata that Claude Code reads before running anything. It is not instructions.
- `name`: the identifier, e.g. `qa-reviewer`.
- `description`: a one-line summary. Claude uses it to decide when to use the skill or agent, so it should say what it does and when to use it.
- `tools` (agents only): the tools it may use. `qa-reviewer` has `Read, Grep, Glob`, so it can read and search but cannot edit.
- `disable-model-invocation` (skills only): `true` means Claude cannot start the skill on its own. The user must type the `/name` command. `qa-xray-reporter` uses this.
- `argument-hint` (skills only): shows what to type after the command, e.g. `<STORY-KEY>`.

## Body

- Normal Markdown with the actual instructions: rules, steps, checklists, output format.
- Loaded as the prompt when the skill or agent runs.

## Skill vs agent

- **Skill**: a playbook that runs in the main conversation, started with `/name`.
- **Agent**: a helper that runs in its own context with a restricted toolset. The main session hands it a task and gets a result back.

## Markdown symbols

- `` `text` `` (backticks): inline code. Marks file names, commands and literal values, e.g. `reports/<KEY>-status.md`.
- ` ``` ` (triple backticks): a code block for multi-line commands or examples.
- `#` and `##`: headings. `#` is the top level and `##` a sub-section. Headings split the file into sections the model and readers can find.
- `**text**`: bold, for key words or step names such as `**Check coverage.**`.
- `- item`: a bullet point, used for rules and checklist items.
- `1.`, `2.`: numbered steps, when order matters.
- `---`: marks the start and end of the frontmatter block.
