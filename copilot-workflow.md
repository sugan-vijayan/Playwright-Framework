# QA Workflow in GitHub Copilot (VS Code)

Three agents and one independent reviewer take a Jira story to traced, automated tests. You approve at every point that matters.

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables and pictures. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off. If a picture shows only code, install the extension "Markdown Preview Mermaid Support". GitHub needs no setup.

> **Status:** the agents are ready, but no story has gone through them in Copilot yet. Use the first story as a trial and read each result carefully.

**Colours:** blue = Copilot, green = the reviewer, gray = you or another system.

```mermaid
flowchart TB
    S([Jira story]) --> P1

    subgraph P1[Step 1: is it ready, and what do we test?]
        direction LR
        A1["qa-1-plan<br/>Story ready? Test plan.<br/>Remove repeats in Xray"] --> R1["Review the plan<br/>Any case missing?<br/>Every criterion covered?"] --> H1["You approve<br/>the plan"]
    end

    P1 --> P2
    subgraph P2[Step 2: write tests we can trust]
        direction LR
        A2["qa-2-automate<br/>Explore, write, fix,<br/>run 3 times"] --> R2["Review the tests<br/>Do they match the plan?<br/>Can they really fail?"] --> H2["You run once,<br/>then start step 3"]
    end

    P2 --> P3
    subgraph P3[Step 3: link everything in Jira]
        direction LR
        A3["qa-3-xray<br/>Dry run, you approve,<br/>create tests in Xray"] --> R3["Review the keys<br/>Right key, right test?<br/>Nothing missing?"] --> H3["You push and<br/>start the GitHub run"]
    end

    P3 --> G["GitHub pipeline<br/>Code checks, tests"] --> X["Results in the<br/>Test Execution"] --> E([Email report])

    classDef copilot fill:#E3F0FC,stroke:#1F6FB2,color:#0B2E4F
    classDef review fill:#E1F5EE,stroke:#0F6E56,color:#04342C
    classDef you fill:#EFEFEF,stroke:#5E5E5E,color:#2C2C2C
    classDef step fill:none,stroke:#878787
    class A1,A2,A3 copilot
    class R1,R2,R3 review
    class S,H1,H2,H3,G,X,E you
    class P1,P2,P3 step
```

### Who does what

| Step | Copilot does | Reviewer checks | You do |
|---|---|---|---|
| **1. Plan** | Reads the story, says if it is ready, writes the test plan, removes repeats found in Xray | Is every criterion covered? Is an important case missing? | Approve the plan |
| **2. Automate** | Explores the page, writes and fixes the tests, runs them 3 times | Do the tests match the plan? Can they really fail? | Choose the spec file, then run the tests once |
| **3. Xray** | Dry run, then creates the tests in Jira and puts the real keys in the titles | Does every test have the right key? | Approve the upload, push, and start the GitHub run |

## Before the first run

1. Open the project folder itself in VS Code, with GitHub Copilot signed in.
2. Run `npm ci` once, and fill in `environmentConfig/.env.local` yourself. Never paste a password or token in the chat.
3. Open `.vscode/mcp.json` and click **Start** above `playwright-test`. This is the browser for step 2.
4. Open the Copilot chat and check the agent list. You should see `qa-1-plan`, `qa-2-automate`, `qa-3-xray` and `qa-copilot-reviewer`. `qa-reviewer` also appears; it belongs to Claude, so do not select it. If the four are missing, reload the window: `Ctrl + Shift + P`, then **Developer: Reload Window**.

The exploration browser uses `qaGe2` when nothing is set. For another environment, close every VS Code window first, then run this in PowerShell in the project folder:

```powershell
$env:test_env='qaGe1'; code .
```

## How to run

There are two ways. Both do the same work, so use the one you like.

| Step | Way 1: select the agent, then type | Way 2: type in the chat (Agent mode) |
|---|---|---|
| 1 | `qa-1-plan`, then `<STORY_KEY> <ENV>` | `/qa-1-plan <STORY_KEY> <ENV>` |
| 2 | `qa-2-automate`, then `<STORY_KEY> <ENV>` | `/qa-2-automate <STORY_KEY> <ENV>` |
| 3 | `qa-3-xray`, then `<STORY_KEY> <ENV>` | `/qa-3-xray <STORY_KEY> <ENV>` |

- Start a **new chat for each step**. The steps pass their work through files, so nothing is lost.
- You do not drag files into the chat; each step finds its own files. [Ready-to-copy prompts](#ready-to-copy-prompts) for every agent are below.
- For step 2, way 1 is safer: that agent brings the browser tools with it.
- `<ENV>` is `qaGe1`, `qaGe2`, `staging` or `prod`. `prod` always needs your clear yes.

## Step by step

**Step 1: `qa-1-plan`**

1. Send the story key and environment, for example `PTR-30 qaGe2`.
2. Click **Allow** when VS Code asks to run `npm run jira:story` and `npm run jira:coverage`. Both only read Jira.
3. Read the verdict. `NOT READY` means: answer the questions, or update the story and run step 1 again.
4. Read the plan and the reviewer's result, then answer "Approve the plan" or say what to change.

**Step 2: `qa-2-automate`**

1. Send the same story key and environment in a new chat.
2. Choose where the tests go: an existing file, one new file, or two files.
3. Allow the browser and test commands. Copilot explores, writes, runs and fixes the tests.
4. Run the tests once yourself with the command it gives you.
5. If a test fails, run step 2 again. If all pass, go to step 3.

**Step 3: `qa-3-xray`**

1. Send the same story key and environment in a new chat.
2. Read the dry run: which tests will be created, and which titles will change.
3. Answer yes only if it is right. This is the only step that writes to Jira.
4. Review the changes, commit and push. Then start the GitHub run with tag `all` and your story key.

## Ready-to-copy prompts

Select the agent first, then paste. Change only `<STORY_KEY>` and `<ENV>`.

### One common prompt for every new agent

Works for `qa-1-plan`, `qa-2-automate` and `qa-3-xray`:

```text
Do your step for story <STORY_KEY> in environment <ENV>.
Read all your instruction files completely first, and follow every section in order.
If something is unclear or missing, stop and ask me. Do not guess.
Ask me before anything that needs my approval.
At the end, list the files you wrote, the reviewer's verdict, anything you could not do, and the next agent.
```

The short form `<STORY_KEY> <ENV>` also works. The long form helps when the AI model skips parts.

### New agents, one by one

#### `qa-1-plan`

```text
Plan story <STORY_KEY> in environment <ENV>. Give the readiness verdict first. Then write the plan, compare it with the Tests in Xray, remove repeats, run the reviewer, and ask me to approve. Include useful edge cases that the story does not mention.
```

#### `qa-2-automate`

```text
Automate the approved plan of story <STORY_KEY> in environment <ENV>. Ask me first where the tests go. Explore every scenario in the live app before you write code. Run the reviewer, fix test problems, run the tests 3 times, prove that each P1 test can fail, and write the test report.
```

#### `qa-3-xray`

```text
Publish the tests of story <STORY_KEY> in environment <ENV> to Xray. Check the exit criteria, run the dry run, and show me exactly what will be created. Wait for my yes before you write to Jira. Then verify every key and run the reviewer.
```

#### `qa-copilot-reviewer` (use `plan`, `specs` or `trace`)

```text
Review story <STORY_KEY>, gate plan. Go through every check of this gate and report only real problems, with file, line and fix.
```

### Prompts for common situations

| Situation | Agent | Prompt |
|---|---|---|
| Approve the plan | `qa-1-plan` | `I approve the plan. Set the status to Approved.` |
| Change the plan | `qa-1-plan` | `Change scenario <ID>: <what to change>. Keep the other scenario numbers.` |
| The Jira story changed | `qa-1-plan` | `Story <STORY_KEY> changed. Run your step again for <ENV>, keep the scenario numbers, and show me what changed.` |
| A test failed | `qa-2-automate` | `A test of <STORY_KEY> failed in <ENV>. Run it, find the cause and tell me if it is a test, environment or application problem before you change anything. Never change an expected result.` |
| A part was skipped | any | `Section <number> of your step was not done. Do it now and show me the result.` |
| It stopped after a login or browser problem | any | `The problem is fixed. Continue from where you stopped.` |

## Before you approve: check that nothing was skipped

An AI model can skip a part and still sound sure. Look at the files, not only at the chat:

| Step | You should have |
|---|---|
| 1 | `<KEY>-readiness.md`, `<KEY>-plan.md`, `<KEY>-xray-coverage.md` with no `To review` left, and a reviewer verdict |
| 2 | `<KEY>-exploration.md`, `<KEY>-test-report.md` with the 3 repeat runs, and a reviewer verdict |
| 3 | `<KEY>-xray.md` with one key for each scenario, and a reviewer verdict |

The plan is in `.ai-agents/workflow/plans/`, the reports are in `.ai-agents/workflow/reports/`. If something is missing, write: `Section <number> of the step was not done. Do it now.`

## Step 1: is the story ready?

| Verdict | What happens |
|---|---|
| `READY` | Planning starts |
| `READY WITH ASSUMPTIONS` | Planning starts; the assumptions are in the plan for your approval |
| `NOT READY` | It stops with questions for the product owner. No plan is written |

After `NOT READY`, answer the questions in the chat, or update the story in Jira and run step 1 again. The readiness report is saved each time, so you can show why a story was sent back.

Edge cases that the story does not mention, such as refresh, back and forward, are found in this step. The 1 to 3 most useful ones become `@regression` tests. What cannot be tested now is listed in the plan with the reason, so you see it before you approve.

The plan holds the full test strategy: scope, approach, environment, browser, test data, risks, entry criteria and exit criteria. Each scenario has a priority based on risk, a smoke or regression tag, its test data, and what must make it fail.

## Step 2: what makes a test good enough

- Every planned scenario has one test, or a written reason why not.
- Each failure is classified as a test problem, an environment problem or an application defect. An expected result is never changed to get a pass.
- New tests pass 3 times in a row, and every P1 test is shown to fail when it should.
- Application defects come with a ready-to-use bug report. You raise it in Jira.

## Step 3: when testing is finished

All of these must be true, or you accept the exception and it is recorded:

- Every acceptance criterion has a passing test or an existing Xray Test.
- Every P1 scenario passes, and no blocker or critical defect is open.
- The new tests are stable.
- Every test is linked to the story in Xray.

## The reviewer

`qa-copilot-reviewer` is read-only, should start by itself, and works at three gates.

| Gate | When | Checks |
|---|---|---|
| `plan` | Step 1, before you approve | Story against readiness, strategy, risks, scenarios and Xray coverage |
| `specs` | Step 2, before the tests run | Tests against the story, the plan, the page object rules and test data rules |
| `trace` | Step 3, after publishing | Criterion to scenario to test to Xray key, with nothing missing or doubled |

A blocker or major finding is fixed and reviewed again before the work reaches you. In step 3, a wrong key is reported to you and never corrected by hand.

## What is traced in Jira

- Each new test is a Jira Xray Test linked to the story, labelled `smoke` or `regression`.
- The story gets one comment that lists each scenario, its acceptance criterion, its Xray key, and which scenarios were already covered by older Tests.
- The Xray key is in the spec title, so CI can update the right Test.

Keys always come from Jira. If your story is 200 and a colleague creates 201 to 206, your test simply gets the next key, and the title is changed only after that key is read back and confirmed.

## If something goes wrong

| Problem | What you do |
|---|---|
| The agents are not in the list | Open the project folder itself, then reload the window |
| `/qa-1-plan` is not found | Use way 1, or update VS Code and the Copilot extension |
| No browser tools | Start `playwright-test` in `.vscode/mcp.json`, then send "continue" |
| The reviewer did not start by itself | New chat, select `qa-copilot-reviewer`, send `<KEY> plan` (or `specs`, `trace`), and paste its report back |
| Saved login expired | Run `npm run env:qaGe2` once (or your environment), then send "continue" |
| A test run waits and does nothing | Close the exploration browser; an open one locks `test-results/` |
| Step 3 stopped part way | Run step 3 again; it continues without creating duplicates |

## Safety

- Keep the VS Code approval questions on. Do not choose "always allow" for terminal commands.
- Rules for every step: `.github/qa-guide.md`.
- No setting stops Copilot from reading `.env` files and saved logins here. It has only a written rule, so never attach those files to a chat.
- Copilot does not commit, push or delete files in this workflow.

## Where the files are

| File | Purpose |
|---|---|
| `.github/agents/qa-*.agent.md` | The agents you see in the chat |
| `.github/skills/qa-*/` | The steps and their templates; also the slash commands. Change a step here |
| `.github/qa-guide.md` | The rules for every step |
| `.ai-agents/workflow/` | The Jira scripts, plans and reports |
