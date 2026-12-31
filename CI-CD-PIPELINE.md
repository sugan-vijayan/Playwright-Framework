# CI/CD Pipeline: Environment Selection Guide

How `.github/workflows/playwright.yml` decides where and what to test. If this page and the workflow disagree, the workflow wins.

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables and pictures. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off. If a picture shows only code, install the extension "Markdown Preview Mermaid Support". GitHub needs no setup.

**Colours:** purple = runs the tests and reports, green = a check that can stop you, gray = a start or a result.

```mermaid
flowchart TB
    subgraph START[Three ways to start, then the same steps]
        direction LR
        T1["Manual: Run workflow<br/>you choose environment, tag"]
        T2["Pull request to main<br/>one env label, smoke by default"]
        T3["Nightly, once on main<br/>fixed: qaGe2, all tests"]
        T1 ~~~ T2 ~~~ T3
    end

    START --> ENV["1. resolve-env<br/>Environment, tag?<br/>Is prod confirmed?"]
    START --> CODE["Code checks<br/>Types, lint,<br/>script unit tests"]

    ENV -- not allowed --> STOP["Stopped before any test"]
    ENV -- allowed --> TESTS["2. Tests on 4 machines<br/>for example npm run env:qaGe2,<br/>filtered by the tag"]

    TESTS --> REPORT
    subgraph REPORT[3. One report for everyone]
        direction LR
        M["Merge the<br/>4 reports"] --> X["Send results<br/>to Xray"] --> J["Comment on the<br/>Test Execution"] --> K["Save the report<br/>for 7 days"] --> E["Send<br/>the email"]
    end

    REPORT --> GATE{"4. test-gate<br/>All green?"}
    CODE --> GATE
    GATE -- yes --> OK(["Run passed<br/>Pull request: merge is allowed"])
    GATE -- no --> NO(["Run failed<br/>Pull request: merge is blocked"])

    classDef run fill:#EEEDFE,stroke:#534AB7,color:#26215C
    classDef check fill:#E1F5EE,stroke:#0F6E56,color:#04342C
    classDef plain fill:#EFEFEF,stroke:#5E5E5E,color:#2C2C2C
    classDef box fill:none,stroke:#878787
    class TESTS,M,X,J,K,E run
    class ENV,CODE,GATE check
    class T1,T2,T3,STOP,OK,NO plain
    class START,REPORT box
```

### What each job does

| Job | What it does | If it fails |
|---|---|---|
| **1. resolve-env** | Reads the environment and tag. Blocks a wrong choice, and `prod` without `confirm_prod = yes` | No test runs, and the merge is blocked |
| **Code checks** | Type check, lint and script unit tests. Starts at once and waits for no other job | The tests still run, but the merge is blocked |
| **2. Tests** | Runs `npm run env:<name>` in 4 parts at the same time. Each machine gets only that environment's login | The report is still made, and the merge is blocked |
| **3. Report** | Merges the 4 parts, updates Xray, comments on the Test Execution (`PTR-5` by default), saves the report and sends the email | The merge is blocked. A failed email alone does not block it |
| **4. test-gate** | Always runs last and looks at all the jobs above | This is the one check that branch protection needs |

### Example: run 77 (30 December 2026)

Manual run on the working branch, `qaGe2`, `@smoke`: all jobs green, 9 of 9 tests passed (5 login, 4 My Leave), results in the Test Execution, email received.

## What runs when

| Trigger | Environment | Tests |
|---|---|---|
| Pull request to `main` | From its one `env:*` label | `@smoke`, or the `tag:*` label |
| Nightly, 9:00 PM IST (15:30 UTC) | `qaGe2` | All |
| Manual (**Actions > Playwright Tests > Run workflow**) | Your choice | Your choice |

These choices apply only inside the files that `npm run env:<name>` runs: `01Loginpage.spec.ts`, and on `qaGe2` also `PTR-30-my-leave.spec.ts`. A new spec runs here only after its file is added to the script in `package.json`.

Pushes do not start a run. The nightly run starts only after the workflow is on the default branch.

## Labels for a pull request

- **Environment, exactly one:** `env:qaGe1`, `env:qaGe2` or `env:staging`. With none, or more than one, the run stops before any test.
- **Tests, optional:** `tag:@smoke`, `tag:@regression` or `tag:all`.

Adding a label starts a new run and stops the older run of the same pull request. If you remove a wrong label, add the right one after it.

Create the labels once under **Pull requests > Labels**, with these exact names.

## The `story_key` box in a manual run

Optional. It stops an Xray upload when a test title starts with the story number instead of its test case number. It does not choose which tests run, and it does not link tests to the story.

Example: `PTR-30` is the story, `PTR-45` is its test case (made-up number).

| Test title | `story_key` box | Result |
|---|---|---|
| `PTR-45 - should open My Leave page` | `PTR-30` or empty | Uploaded to test case PTR-45 |
| `PTR-30 - should open My Leave page` (mistake) | `PTR-30` | Stopped, nothing is uploaded |
| `PTR-30 - should open My Leave page` (mistake) | Empty | Mistake not noticed; the upload is tried against the story |

Use it on the first run after you add tests for a new story. If it is empty, the log says the check was skipped. That is not an error.

## Production

- A pull request cannot run on `prod`.
- Use a manual run, choose `prod`, and type `yes` in `confirm_prod`.
- The environment box alone decides where the tests run. `confirm_prod` is checked only when the environment is `prod`:

  | Environment | `confirm_prod` | Result |
  |---|---|---|
  | `qaGe1`, `qaGe2` or `staging` | Empty | Runs on that environment |
  | `qaGe1`, `qaGe2` or `staging` | `yes` | Runs on that environment, "yes" is ignored |
  | `prod` | Empty | Stopped before any test |
  | `prod` | `yes` | Runs on production |

- Type exactly `yes` in small letters. Leave the box empty for every other environment.
- On your own machine, `prod` is blocked unless `ALLOW_PROD=yes` is set for that run.
- **To do once in GitHub:** under **Settings > Environments > prod**, add required reviewers. This makes a second person approve each production run.

## Merge check

`test-gate` is the check to require in branch protection. It fails if the code checks, the tests, the merged report or the Xray upload fail. A failed email does not block a merge.

## Code checks

The **Code checks** job runs the type check, the lint rules and the unit tests of the Jira and Xray scripts. It needs no browser or login. Run the same checks before you push: `npm run check`.

## Secrets

- The test step receives only the login details of the selected environment.
- Passwords are masked in reports, and trace recording is off in CI. Reports are kept for 7 days.
- **To do once in GitHub:** store each login under its own environment (**Settings > Environments**) and delete the repository-wide copy.

## One-time setup

The environments `qaGe1`, `qaGe2`, `staging` and `prod` must exist under **Settings > Environments**.
