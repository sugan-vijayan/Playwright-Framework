# QA Flow: Steps to Follow

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off.

From a Jira story to automated tests in Xray: 3 commands, with your approval in between.

The example uses story `PTR-30` and environment `qaGe2`. For another story, change the key and the environment in every command. The full guide is [claude-workflow.md](../claude-workflow.md).

## Before you start

- [ ] Open a **new session** in the Claude app, in this project folder.
- [ ] Check that you are on your working branch, not `main`.

## Step 1: Plan

```text
/qa-1-plan PTR-30 qaGe2
```

- [ ] Claude reads the story and tells you if it is ready.
- [ ] **READY** or **READY WITH ASSUMPTIONS:** it writes the plan, and the reviewer checks it. Read the scenarios and any assumptions, then **approve**.
- [ ] **NOT READY:** it asks questions. Answer them in the chat, or update the story in Jira and run step 1 again.

## Step 2: Write the tests

```text
/qa-2-automate PTR-30 qaGe2
```

- [ ] Claude asks **which spec file** to use. Choose a new file, for example `PTR-30-my-leave.spec.ts`.
- [ ] It explores the page, writes the tests, gets them reviewed, runs them and fixes test problems.
- [ ] At the end it gives you a command. **Run the tests once yourself.**
- [ ] If a test fails in your run, type the same step 2 command again.

## Step 3: Send to Xray

```text
/qa-3-xray PTR-30 qaGe2
```

- [ ] Claude first shows what it will create. Nothing is written yet.
- [ ] **Check it carefully, then approve.** This step writes to the real Jira.
- [ ] It creates the tests in Xray, links them to the story and puts the real keys in the test titles.
- [ ] It asks whether to add the new file to the pipeline script. Say **yes for `env:qaGe2`**; otherwise GitHub does not run it.

## Step 4: Push and run on GitHub

- [ ] Tell Claude: "commit and push to my working branch".
- [ ] On GitHub, open **Actions**, choose the Playwright workflow, then **Run workflow**:

| Field | Value |
|---|---|
| Branch | Your working branch |
| Environment | `qaGe2` |
| Tag | `all` |
| `story_key` | `PTR-30` |
| `confirm_prod` | Leave as it is |

- [ ] When the run is green, check the results in Xray, in the Test Execution (`PTR-5` by default).

## Remember

- Start the next step only after the current one is finished and approved.
- If something fails, run the **same step** again.
- Never write an Xray key in a test title by hand.
- If you get stuck, send Claude the message or a screenshot.
