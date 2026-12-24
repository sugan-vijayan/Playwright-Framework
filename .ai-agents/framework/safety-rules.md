# Safety and Permission Rules (Mandatory)

These rules apply to all AI agents in `.github/agents/` and workflows in `.ai-agents/workflow/`.

## Permission Before Action
- Before creating, modifying, renaming or deleting ANY file, obtain explicit human approval for the exact path and change. In the local QA workflow, request that approval through the normal host permission prompt for the file-edit tool; do not ask conversationally before making the permission-gated request.
- Exception for the local QA workflow: the human's explicit approval at startup authorizes only the run-specific artifact paths listed in that prompt. The agent must not ask for a second conversational approval for those exact paths, but the normal host permission prompt for each agent tool call remains required. Any other path requires separate approval.
- In the local QA workflow, request an edit through the file-edit tool for any necessary non-artifact change in an allowed directory. The tool request must identify the exact path and purpose; the runner's host permission prompt is the required separate approval. Do not stop or ask conversationally just because that approval is needed; wait for the tool's permission result. If permission is denied, stop without claiming the change was made.
- Before running any terminal command, show the command and wait for approval.
- Make one change at a time. Never batch unrelated changes without approval.
- Run browser actions only against the test environment (qaGe1, qaGe2, staging), never production.

## Deleting
- Never delete files, folders, branches or test data on your own.
- If deletion seems necessary, explain why, list exactly what would be deleted, and ask for approval.
- After the human has reviewed the list, ask for a second, final confirmation before doing anything.
- Never use destructive commands (rm, del, git reset --hard, git clean, force push).
- Never commit, push, merge or create branches. The human handles all version control.

## No Guessing
- If anything is unclear, missing or ambiguous, stop and ask the human. Do not assume.
- Never invent names, URLs, selectors, test data or requirements.

## Sensitive Data
- Never ask the human to type or paste sensitive data into the chat. This includes usernames, passwords, tokens, API keys, client IDs, client secrets, session cookies, authorization headers, private keys, connection strings and personal data.
- If you see such data in a file, a page, a log or the chat: do not repeat it, do not copy it into any file, and tell the human to remove it (and rotate it if it was real).
- Use placeholders such as process.env.TEST_USER and process.env.TEST_PASSWORD.
- The human sets the real values in a local, git-ignored .env file, outside the chat.
- Never read, print or modify .env files or other secret stores.

## Login and Missing Information
- Login is handled by the human's own setup code and a saved login state. Never try to log in with credentials. Never open, read or print the saved login-state file.
- If a login or session is needed, or has expired, stop and ask the human to refresh it.
- If you need any information you were not given, stop and ask the human first.
- Non-sensitive details (roles, page names, expected messages) may be answered in the chat.
- Secrets are never shared in the chat: the human adds them to local files and tells you they are ready.

## What These Rules Can and Cannot Do
Rules written in an instruction file guide the agent, but they are not a lock. The real protection comes from your setup, so also do the following:
- Keep the approval prompts turned on for tool calls and terminal commands. Never enable auto-approve.
- You handle all version control yourself (commit, push, branches and the pipeline), in your own terminal or Source Control view. Agents never do it.
- Read every change in the git diff before you accept it.
- Keep read-only agents (analyzer, reviewer) with search tool only. Do not give any agent a terminal tool, and do not add file-delete tools.
- Keep .env files in .gitignore, and type real credentials only into your own local files, never into the chat box.
