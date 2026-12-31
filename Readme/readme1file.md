# Interview Notes: Playwright Framework

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off.

How to use: say the short answer first. Give the layers only if they ask for more. Words in **bold** are the ones to remember.

## Short answer (30 seconds)

"I built a UI automation framework with **Playwright and TypeScript**. It uses the **Page Object Model**, reuses the login session, and runs on **GitHub Actions**. Each result goes to its own test case in **Jira Xray**. I wanted three things: quick feedback, tests that don't break randomly, and code that stays easy to maintain as the team grows."

## Full answer, in five layers

### Layer 1: Configuration and environment

"One variable decides where the tests run, like QA or staging. Based on that, the framework picks the right settings file and checks that every URL is there before it starts. I added this because I'd seen a run fail after an hour just because one URL was missing. Now if something is wrong, it **stops in a few seconds**.

Production is **blocked by default**. Someone has to confirm it before a production run can start."

### Layer 2: Login

"Logging in through the UI for every test is slow, and it's a common reason for flaky tests. So I log in **once at the start, save the session, and reuse it** for the tests that need a logged-in user. If the saved session has expired, it logs in again. The login tests themselves still start fresh."

### Layer 3: Test design

"I use the **Page Object Model**, so the element details stay inside page classes, and the tests read like normal steps. A small base class holds the common actions and checks. **Fixtures** give each test its page objects and data.

Each test gets its own fresh browser context, so they can run in parallel. For finding elements, I go with roles and labels first, test IDs next, and XPath only when there's no other way.

I never use fixed waits. I rely on Playwright's built-in waiting. Retries are on only in the pipeline, and if a test needs a retry, I look into why instead of ignoring it."

### Layer 4: Test data

"Test data sits in separate **JSON and CSV files**. Passwords are never written there. The files hold only the names of the environment variables, so nothing sensitive goes into the repository. CSV data is checked when it loads, so a missing value is caught early."

### Layer 5: Pipeline and reporting

"The pipeline has two parts. First, **code checks**: types, lint rules and unit tests for my scripts. They catch things like a missing `await`. Second, the tests, split across **four machines**, and the results are merged into one report.

Each test name starts with its **Xray test case number**, so the result goes to the right test case in Jira. The team also gets an email. Tests are tagged smoke and regression, and a pull request **cannot be merged** if the checks, the tests or the Xray upload fail.

When something fails in the pipeline, we get a **screenshot and a video**. On my own machine I also get a trace."

### Closing

"Overall, it gives fast feedback and clear tracking from requirement to test result. I also reviewed team PRs and helped new people get started with the framework."

## Strong examples to tell

**A flaky test problem I solved**
"With six tests at once, 7 out of 24 failed. One at a time, all passed. So the tests were fine, and the shared test site was slow under load. I limited the parallel tests, raised the wait limit, and fixed one check that didn't wait for the page. After that the suite passed five times in a row."

**A security problem I found**
"Playwright writes typed values into its reports, so **the password was readable** in the report file. Turning the trace off was not enough, because the step names had it too. I added a small reporter that masks passwords before any report is written, and I tested it with a fake password."

**How I use AI**
"I set up a **three-step flow**: plan the tests from the Jira story, write the tests, and create them in Xray. A separate reviewer checks the work, and a person approves before anything is written to Jira. The AI is never allowed to read the password files."
(Tip: the flow has not been run on a real story yet. Say "I set it up", not "we use it every day", until that is done.)

## Questions they may ask

| Question | Short answer |
|---|---|
| Why Playwright? | It waits by itself, runs in parallel, and has tracing and API support built in |
| How do you handle flaky tests? | Find the cause first. No fixed waits, independent tests, retries only in the pipeline |
| How do you protect passwords? | Environment variables only, masked in reports, and each run gets only its own environment's login |
| How do you choose smoke tests? | The main happy path and the critical failures. Everything else is regression |
| How do results reach Jira? | The test name starts with the Xray number, and the pipeline uploads the results |
| What if a test has no Xray number? | The upload stops, unless I marked that test on purpose as not in Xray |
| What would you improve? | API tests and API data setup, more browsers, a dedicated test site, and more business flows |

## Be honest about these

- The framework has **UI tests only** today. Say API testing is the next step.
- Tests run on **Chromium only**.
- Real coverage is **12 login tests** linked to Jira. The other files are samples.
- The pipeline runs the login file. The scheduled night run is set up but not active until it is merged to `main`.
- The new pipeline passed its first run on GitHub (5 smoke tests on qaGe2, run #75). It has not run the full set there yet.

---

# Setup notes

The Jira client package was removed from the dependencies. Use MCP if you need to work with Jira from an AI tool.

**Playwright CLI and its skills** (creates the `.claude` folder):

```powershell
npm install -g @playwright/cli@latest
playwright-cli install --skills
```

**Claude Code:**

```powershell
irm https://claude.ai/install.ps1 | iex
```

If Windows cannot find Claude after that, run this, then close and reopen PowerShell:

```powershell
[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User") + ";$env:USERPROFILE\.local\bin", "User")
```

Then start it in the project folder:

```powershell
cd "D:\Playwright Framework\PlawrightFramewWork1"
claude
```
