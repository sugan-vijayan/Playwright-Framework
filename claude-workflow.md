# QA Workflow in Claude Code

Three commands and one independent reviewer take a Jira story to traced, automated tests. You approve at every point that matters.

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables and pictures. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off. If a picture shows only code, install the extension "Markdown Preview Mermaid Support". GitHub needs no setup.

**Colours:** purple = Claude, green = the reviewer, gray = you or another system.

```mermaid
flowchart TB
    S([Jira story]) --> P1

    subgraph P1[Step 1: is it ready, and what do we test?]
        direction LR
        A1["/qa-1-plan<br/>Story ready? Test plan.<br/>Remove repeats in Xray"] --> R1["Review the plan<br/>Any case missing?<br/>Every criterion covered?"] --> H1["You approve<br/>the plan"]
    end

    P1 --> P2
    subgraph P2[Step 2: write tests we can trust]
        direction LR
        A2["/qa-2-automate<br/>Explore, write, fix,<br/>run 3 times"] --> R2["Review the tests<br/>Do they match the plan?<br/>Can they really fail?"] --> H2["You run once,<br/>then approve the upload"]
    end

    P2 --> P3
    subgraph P3[Step 3: link everything in Jira]
        direction LR
        A3["/qa-3-xray<br/>Create tests in Xray.<br/>Real keys in titles"] --> R3["Review the keys<br/>Right key, right test?<br/>Nothing missing?"] --> H3["You push and<br/>start the GitHub run"]
    end

    P3 --> G["GitHub pipeline<br/>Code checks, tests"] --> X["Results in the<br/>Test Execution"] --> E([Email report])

    classDef claude fill:#EEEDFE,stroke:#534AB7,color:#26215C
    classDef review fill:#E1F5EE,stroke:#0F6E56,color:#04342C
    classDef you fill:#EFEFEF,stroke:#5E5E5E,color:#2C2C2C
    classDef step fill:none,stroke:#878787
    class A1,A2,A3 claude
    class R1,R2,R3 review
    class S,H1,H2,H3,G,X,E you
    class P1,P2,P3 step
```

### Who does what

| Step | Claude does | Reviewer checks | You do |
|---|---|---|---|
| **1. Plan** | Reads the story, says if it is ready, writes the test plan, removes repeats found in Xray | Is every criterion covered? Is an important case missing? | Approve the plan |
| **2. Automate** | Explores the page, writes and fixes the tests, runs them 3 times | Do the tests match the plan? Can they really fail? | Run them once, then approve the upload |
| **3. Xray** | Creates the tests in Jira, puts the real keys in the titles | Does every test have the right key? | Push, and start the GitHub run |
| **GitHub** | Not involved: the pipeline runs the code checks and tests, updates the Test Execution and sends the email | `test-gate` blocks a merge when something fails | Read the result |

The reviewer only reads and never changes a file. If it finds a real problem, Claude fixes it and the reviewer checks again before the work reaches you.

### Example: story PTR-30 (30 December 2026)

| Step | Result |
|---|---|
| Plan | Ready with assumptions, 7 scenarios, no repeats. Review passed |
| Automate | The first review **failed**: one test could pass even when the search failed. Fixed; then 21 of 21 runs passed |
| Xray | `PTR-47` to `PTR-53` created and linked. Review passed |
| GitHub | Smoke run green, results in the Test Execution, email received |

## How to run

Give the story key and the environment every time. Nothing is remembered between stories.

| Step | Type in Claude Code | You do | You get |
|---|---|---|---|
| 1 | `/qa-1-plan <STORY_KEY> <ENV>` | Approve the plan and the removed repeats | Readiness report, test plan |
| 2 | `/qa-2-automate <STORY_KEY> <ENV>` | Choose the spec file, then run the tests once yourself | Tests, exploration report, test report |
| 3 | `/qa-3-xray <STORY_KEY> <ENV>` | Approve the upload, then commit and push | Xray Tests, final traceability table |

`<ENV>` is `qaGe1`, `qaGe2`, `staging` or `prod`. If you leave it out, Claude asks where to run before it starts; it never uses the default silently. `prod` always asks for a yes, and a run there is blocked unless you also set `ALLOW_PROD=yes`.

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

It is read-only, starts by itself, and works at three gates.

| Gate | When | Checks |
|---|---|---|
| `plan` | Step 1, before you approve | Story against readiness, strategy, risks, scenarios and Xray coverage |
| `specs` | Step 2, before the tests run | Tests against the story, the plan, the page object rules and test data rules |
| `trace` | Step 3, after publishing | Criterion to scenario to test to Xray key, with nothing missing or doubled |

A blocker or major finding is fixed and reviewed again before the work reaches you. In step 3, a wrong key is reported to you and never corrected by hand.

## If something goes wrong

Run the **same step** again. Do not skip to the next one.

| Step | Problem | What you do |
|---|---|---|
| 1 | The story cannot be read | Check the key and your Jira login in `.env.local`, or paste the story text |
| 1 | `NOT READY` | Answer the questions, or update the story |
| 2 | "Run /qa-1-plan first" | Finish and approve the plan |
| 2 | Wrong environment | Set it as Claude shows, then restart Claude |
| 2 | A test fails in your run | Run step 2 again; it finds the existing tests and fixes them |
| 2 | Application defect | Raise the bug, or correct the story |
| 2 | Site down or login failed | Wait, check the site and login, then run again |
| 3 | An exit criterion is not met | Fix it, or accept it with a reason |
| 3 | It stopped part way | Run step 3 again; it continues without creating duplicates |
| CI | A red job | Open the job, and paste the error in Claude |

If the story changes later, run step 1 again. It keeps the scenario numbers and shows what changed.

## What is traced in Jira

- Each new test is a Jira Xray Test linked to the story, labelled `smoke` or `regression`.
- The story gets one comment that lists each scenario, its acceptance criterion, its Xray key, and which scenarios were already covered by older Tests.
- The Xray key is in the spec title, so CI can update the right Test.

Keys always come from Jira. If your story is 200 and a colleague creates 201 to 206, your test simply gets the next key, and the title is changed only after that key is read back and confirmed.

## Safety

- Rules for every step: `.claude/qa-guide.md`.
- `.claude/settings.json` blocks Claude from reading `.env` files and saved logins, and makes it ask before any Xray upload.
  - **Why we need it:** `qa-guide.md` tells Claude the rules, and `settings.json` enforces the most important ones, like a sign and a lock on the same door. It holds no passwords, so it is safe in Git. It works only for Claude, not for Copilot. Do not delete it.
- Claude never commits, pushes or deletes files in this workflow.
- Plans and reports stay on your machine, because they hold Jira content and Git ignores them.

## Scripts behind the steps

| Command | Writes to Jira? |
|---|---|
| `npm run jira:story -- <KEY>` | No |
| `npm run jira:coverage -- <KEY>` | No |
| `npm run xray:publish-dry-run -- <KEY>` | No |
| `npm run xray:publish -- <KEY>` | Yes, after approval |

## Known limits

- CI calls `npm run env:<name>`, and each of those runs only the spec files named in it. Step 3 asks whether to add the new file; until then, a new spec does not run in CI.
- Exploring in another environment needs `test_env` set before Claude starts; step 2 checks this and tells you what to do.
- CI uses the Jira project key `PTR`. For another project, add the GitHub variable `XRAY_PROJECT_KEY`.
- Tests run on Chromium only. API tests need an API address in the environment files first. A full accessibility scan needs an extra package.

GitHub Copilot has its own separate files and guide: [copilot-workflow.md](copilot-workflow.md).
