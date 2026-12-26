# QA Workflow in Claude Code: Beginner KT

Before you start: the workflow has 4 stages, and each stage produces a file. You approve each step. Nothing goes to Xray or gets committed without you.

## Complete flow at a glance

Replace `PTR-30` with your story key, and `qaGe2` with your environment (`qaGe1` or `staging` are also allowed).

Work in two places, one at a time. Each step is labelled **[TERMINAL]** or **[CLAUDE]**. Use the same terminal you already use (VS Code terminal or Windows PowerShell) for both. Make sure you are in the project folder first.

**Phase A: Terminal (fetch the story)**
1. **[TERMINAL]** `npm run typecheck`
2. **[TERMINAL]** `npm run qa:workflow` → enter `PTR-30`, enter `qaGe2`, answer `yes`, `yes`, then `Ctrl+C` once the story is saved
3. **[TERMINAL]** Close the script. Confirm the prompt is back.

**Phase B: Claude (plan the tests)**
4. **[TERMINAL]** Type `claude` and press Enter to start Claude Code in this folder.
5. **[CLAUDE]** `/qa-story-planner PTR-30 qaGe2` → answer gap questions, approve analyzer report, approve plan
6. **[CLAUDE]** Type `/exit` (or press `Ctrl+C` twice) to close Claude.

**Phase C: Terminal (duplicate check)**
7. **[TERMINAL]** `npm run jira:coverage -- PTR-30` → review `.ai-agents/workflow/reports/PTR-30-xray-coverage.md`

**Phase D: Claude (explore, generate, run)**
8. **[TERMINAL]** Type `claude` and press Enter again.
9. **[CLAUDE]** Ask: "Use the qa-app-explorer subagent on `.ai-agents/workflow/plans/PTR-30-plan.md` for qaGe2"
10. **[CLAUDE]** `/qa-spec-generator PTR-30 qaGe2` → approve file list and config change, let it run the tests
11. **[CLAUDE]** Only if a test failed: ask it to use `qa-test-healer` on the failing tests, approve each fix

**Phase E: Claude (Xray prep) and you (commit)**
12. **[CLAUDE]** Only after a green run: `/qa-xray-reporter PTR-30` → review the dry run
13. **[TERMINAL]** Review the git diff, then commit and push yourself. Claude never commits.

Rule of thumb: if the line starts with `npm run` or `git`, it goes in the terminal. If it starts with `/qa-` or is a sentence to Claude, it goes in Claude Code. Type `claude` in the terminal to switch to Claude; close it with `/exit` to switch back.

**Story ID rule:** the story key is required. Pass it in every `/qa-` command. If you leave it out, Claude asks for it before doing anything.

## Step 0: One-time setup (do this once)

- Open a terminal in the project folder: `D:\Playwright Framework\PlawrightFramewWork1`.
- Check that `environmentConfig/.env.local` exists. Do not open it in the chat and do not paste its contents anywhere.
- Run `npm run typecheck`. It should finish with no errors.
- Start Claude Code in this folder. If the new `/qa-...` skills don't appear, close and reopen Claude Code.
- Output: nothing new. You are only checking that the setup works.

## Step 1: Know what the files and commands do

- `/qa-story-planner`: stage 1. Analyses the story, writes the test plan.
- `/qa-spec-generator`: stage 3. Writes the Playwright spec files and runs them.
- `/qa-xray-reporter`: stage 4. Checks Xray keys and prepares the Xray step.
- `qa-app-explorer` (subagent): stage 2. Browses the test site and records the selectors and states.
- `qa-test-healer` (subagent): only runs when a test fails.
- `npm run qa:workflow`: fetches the Jira story into a file. Run it in your own terminal.
- `npm run jira:coverage -- <KEY>`: compares the plan with the existing Xray tests. Read-only.

## Step 2: Fetch the Jira story

- In your terminal, run `npm run qa:workflow`.
- Enter the story key, for example `PTR-30`.
- Enter the environment: `qaGe2` (the default), `qaGe1` or `staging`.
- Answer `yes` to the first gate, then `yes` to "Auto-fetch story from Jira".
- When it says the story is saved, press `Ctrl+C` to stop the script. You don't need its other prompts.
- Output: `.ai-agents/workflow/reports/PTR-30-jira-story.md`.
- Check: open that file and confirm the acceptance criteria are there.

## Step 3: Analyse the story and write the plan (stage 1)

- In Claude Code, type `/qa-story-planner PTR-30 qaGe2`.
- Claude reads the story and lists gaps and questions. Answer each one.
- Claude asks before saving the analyzer report. Approve it.
- Output: `.ai-agents/workflow/reports/PTR-30-analyzer.md`.
- Claude writes the test plan and asks before saving. Review the scenarios, tags (`@smoke` or `@regression`) and IDs (`1.1`, `1.2`, and so on). Approve it.
- Output: `.ai-agents/workflow/plans/PTR-30-plan.md`. This is the approved plan.

## Step 4: Check for duplicates in Xray (still stage 1)

- Run `npm run jira:coverage -- PTR-30` in your terminal.
- Open `.ai-agents/workflow/reports/PTR-30-xray-coverage.md`.
- For each scenario, check the verdict. If a scenario duplicates an existing Xray test, decide with the team whether to remove it from the plan.
- Output: the coverage report. Nothing is written to Xray.

## Step 5: Explore the app (stage 2)

- In Claude Code, ask: "Use the qa-app-explorer subagent on `plans/PTR-30-plan.md` for qaGe2."
- It browses the test site and does not change any data.
- It may ask you to refresh your login session if it has expired. Do that yourself, outside the chat.
- Output: `.ai-agents/workflow/reports/PTR-30-explorer.md`. Check the locators and open questions in it.

## Step 6: Generate and run the tests (stage 3)

- Type `/qa-spec-generator PTR-30 qaGe2`.
- Choose the spec layout: one file for the story (the default), or one file per scenario group.
- Claude lists the files it will create or change. Approve the list.
- Claude shows the `playwright.config.ts` change for the new spec. Approve it.
- Claude runs the tests and reports the counts. Some tests may skip based on the data in qaGe2. That is expected.
- Output: spec files in `tests/`, plus the pass and fail summary.

## Step 7: Fix failures only if needed (healer)

- If everything passed, skip this step.
- If a test failed, Claude calls `qa-test-healer`. It proposes a fix for each failing test.
- Read the diff. Approve it only if the fix is in the test code and does not weaken an assertion.
- If the healer says the app has a bug, report it. Do not change the test to match the bug.
- Output: the fixed spec and a re-run result.

## Step 8: Prepare the Xray step (stage 4)

- Only run this after a fully green test run.
- Type `/qa-xray-reporter PTR-30`.
- Claude checks that every scenario has a key in `.ai-agents/workflow/xray-test-mappings.json`. If one is missing, stop and fix it.
- Claude shows a dry run first. Review it.
- Output: `.ai-agents/workflow/reports/PTR-30-xray.md`.
- The actual Xray upload is run by you, after approval. Claude does not write to Xray by itself.

## Step 9: Review and commit (you do this)

- Open the git diff and read every change.
- Commit and push yourself. Claude never commits, pushes or creates branches.

## Status file and stage checks (how the stages connect)

- Each story has one status file: `.ai-agents/workflow/reports/PTR-30-status.md`. Each stage adds one line to it after it finishes.
- Each stage checks its inputs first and stops with a message if one is missing. It never guesses.

|          Stage                    |       Needs before it runs           |     Adds to status file          |
|-----------------------------------|--------------------------------------|----------------------------------|
| Phase A: fetch story              | nothing                              | (story file only)                |
| Stage 1: `/qa-story-planner`      | story file | `stage 1: plan approved`|
| Coverage: `npm run jira:coverage` | `plans/PTR-30-plan.md`               | (coverage report only)           |
| Stage 2: `qa-app-explorer`        | `plans/PTR-30-plan.md`               | `stage 2: explorer report saved` |
| Stage 3: `/qa-spec-generator`     | plan + explorer report               | `stage 3: <n> passed, <n> failed`|
| Stage 3 fix: `qa-test-healer`     | failing tests from stage 3           | `stage 3 fix: ...` |
| Stage 4: `/qa-xray-reporter`      | `stage 3: all passed` in status file | `stage 4: xray report saved` |

- If a stage stops with "Run X first", run that step, then come back.
- Only `stage 3: all passed` unlocks Xray. A failed run does not.
- Every file change still needs your approval. The status file is no exception.

## Golden rules for a beginner

- Claude asks before every file change and every command. Read the question before you answer.
- If Claude asks "Do you want to run in PROD?", answer `no` unless you are sure.
- Never paste passwords, tokens or `.env` contents into the chat.
- If a step is unclear, stop and ask Claude to explain it. Do not guess.
- If a skill doesn't respond, check that you are in the project folder and that the file exists under `.claude/skills/`.

## Known limits

- The new `/qa-` skills are written but not yet tested end to end. Expect to fix small issues on the first real story.
- The Copilot agents in `.github/agents/` are the older six-stage version. They don't include the new skills.
- The Xray upload has failed before. Don't trust a green Xray step until you've checked the mapping and the report yourself.
