# GitLab Notes: From Account to Full Pipeline

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables and pictures.

**Goal:** run this Playwright framework on GitLab with almost the same flow as GitHub. GitHub stays as it is.

These notes grow as we finish each step.

## Progress

| Step | What we do | Status |
|---|---|---|
| 1 | Learn the basics | Done |
| 2 | Create the GitLab account | Done |
| 3 | Create the project | Done |
| 4 | Push the code | Done |
| 5 | First small `.gitlab-ci.yml` (code checks only) | Done |
| 6 | Tests, environments and passwords | Done for `qaGe2` |
| 7 | Report, Xray, Jira comment and email | Done |
| 8 | Rules: nightly, merge request, prod block, retry | Done |
| 9 | Interview questions | Added at each step |

---

## Step 1: Basics

### What is GitLab?

GitLab is a website that keeps your code, like GitHub. It also runs your tests with its built-in tool, **GitLab CI/CD**.

### Same idea, different names

| Job | GitHub | GitLab |
|---|---|---|
| Place for the code | Repository | Project |
| Folder for many projects | Organization | Group |
| Pipeline file | `.github/workflows/playwright.yml` | `.gitlab-ci.yml` (in the main folder) |
| Who runs the jobs | Runner | Runner |
| Request to merge code | Pull Request (PR) | Merge Request (MR) |
| Passwords | Secrets | CI/CD Variables |
| Start by hand | Run workflow | New pipeline |
| Nightly run | `schedule` in the file | Pipeline schedules (set on the website) |
| Run tests in parts | `matrix` with shards | `parallel: 4` |
| Order of jobs | `needs` | `stages` and `needs` |
| Saved reports | Artifacts | Artifacts |

### Words to know

| Word | Simple meaning |
|---|---|
| **Pipeline** | The full run, from start to end |
| **Stage** | One step of the run, for example `test` |
| **Job** | The actual work inside a stage |
| **Runner** | The machine that does the job |
| **Image** | The ready-made Docker box the job runs in |

### How our pipeline will work

```mermaid
flowchart TB
    A["Push code or start a run"] --> B["GitLab reads .gitlab-ci.yml"]
    B --> C["Stage 1: check<br/>typecheck, lint, script unit tests"]
    C --> D["Stage 2: test<br/>Playwright tests, 4 jobs together"]
    D --> E["Stage 3: report<br/>HTML report, Xray, Jira, email"]
```

If a job fails, GitLab skips the later stages by default. We still want a report when tests fail, so the report job will use `when: always`.

---

## Step 2: Create the GitLab account

The screens can look a little different, because GitLab changes them sometimes.

1. Open <https://gitlab.com> and choose **Register** (or **Sign in** if you already have an account).
2. Fill in your name, username, email and password. You can also choose Google or GitHub to sign in.
   - Choose the **username** carefully. It is part of your project links: `gitlab.com/<username>/...`
3. Open your email and enter the code from GitLab to confirm your address.
4. GitLab may also ask for a phone number or a card check. It depends on a risk check they do on new accounts. GitLab says it does not charge the card or store its details.
5. Fill in the **Welcome to GitLab** form (all fields are required):

   | Field | What to enter | Why |
   |---|---|---|
   | Company name | `Personal` | This is a personal project, not a company one |
   | Group name | `<your-name>-qa` | The workspace that holds your projects. If the name is taken, add a number |
   | Project name | `gitlab-practice` | Only a small practice project (see the note below) |
   | Role | The closest to QA or software developer | Only a survey question |
   | Who will be using GitLab? | Just me | You work alone here |
   | Reason for joining | The closest to CI/CD, or learning | Only a survey question |
   | Country or region | Your country | |

   **Why not `playwright-framework` here?** GitLab may put a README in this first project. Our code already has its own Git history, so it needs an **empty** project. We create that one in Step 3.
6. If it offers a paid trial, you can skip it. The **Free** plan is enough to start.
7. Turn on two-factor sign-in in your account settings. It is optional but safer.

**Never write in this file or share in chat:** password, email code, phone code, card details or tokens. This repository is public.

### Free plan limit

- The Free plan gives **400 compute minutes per month**. The count starts again on the first day of each month.
- On the small Linux runner, 1 minute of a job uses 1 compute minute.
- Jobs that run together are counted **separately**. Example: 4 test jobs of 5 minutes each use 20 minutes, not 5.

So we start with a small pipeline and do not run the full suite too often.

---

## Step 3: Create the project

Open **Create new (+)** → **New project/repository**. GitLab shows four choices:

| Choice | Meaning | Use it? |
|---|---|---|
| **Create blank project** | A new empty project | **Yes** |
| Create from template | A project with sample files | No |
| Import project | Copies a project from GitHub or another place | No. We push the code ourselves, to learn it and to choose which branch goes |
| Run CI/CD for external repository | Code stays on GitHub, GitLab only runs the pipeline | No. It needs a paid plan |

Then fill in:

| Field | What to enter |
|---|---|
| Project name | `playwright-framework` |
| Project URL | Choose your group, for example `sugan-qa` |
| Project slug | `playwright-framework` (fills in by itself) |
| Project deployment target | Leave empty |
| Visibility Level | **Private** |
| Initialize repository with a README | **Untick** |
| Enable SAST | Leave unticked |
| Enable Secret Detection | Leave unticked |

Click **Create project**. An empty project page with Git commands opens. **Do not run those commands**; we use our own in Step 4.

**Why untick README, SAST and Secret Detection?** They can add files and a first commit. The project must be empty, so that our own Git history goes in cleanly.

---

## Step 4: Push the code

### Two remotes

A **remote** is a short name for a place where our code is kept online. One folder can have more than one.

| Remote | Goes to |
|---|---|
| `origin` | GitHub (no change) |
| `gitlab` | GitLab (new) |

### Commands

Run each one from the project folder.

**1. Add GitLab as a second remote** (only saves the address, sends nothing):

```powershell
git remote add gitlab https://gitlab.com/sugan-qa/playwright-framework.git
```

**2. Check both remotes:**

```powershell
git remote -v
```

**3. Send a copy of GitHub's `main`.** It goes first, because the first branch in an empty project becomes the default branch. Merge requests also need it as their target.

```powershell
git push gitlab origin/main:refs/heads/main
```

`origin/main` is used because the local `main` can be old. This only reads our saved copy of GitHub `main`. Nothing on GitHub changes.

**4. Send the other branches.** One command for each branch:

```powershell
git push gitlab origin/<branch-name>:refs/heads/<branch-name>
```

There is no `-u` in this command, so a plain `git push` still goes to GitHub.

**5. Check that both sides are the same.** The branch names and commit IDs must match:

```powershell
git ls-remote --heads origin
git ls-remote --heads gitlab
```

**Result (2026-12-31):** all 6 branches are the same on GitHub and GitLab, and `main` is the default branch on GitLab.

### Rule: push to each place separately

GitHub and GitLab are two separate places. A company uses only one of them, so we work with each one on its own:

- Change the code in VS Code and commit **once**.
- Push to GitHub, or to GitLab, or to both, one by one.
- A merge on GitHub changes only GitHub's `main`. For GitLab's `main`, open and merge a merge request on GitLab.

```powershell
git push origin <branch-name>
```

```powershell
git push gitlab <branch-name>
```

### Sign-in

GitLab shows a yellow message about setting a password or a token when the account was made with Google or GitHub. On Windows, Git Credential Manager can open the browser to sign in, so we try that first. A token is needed only if the browser sign-in does not work.

Never write a password or token in a command, a file or the chat.

### VS Code: where is my code linked, and how do I change it?

**1. See all places this folder knows:**

```powershell
git remote -v
```

`origin` = GitHub, `gitlab` = GitLab.

**2. See the default place of the current branch:**

```powershell
git branch -vv
```

The line with `*` is the current branch. `[origin/...]` means the **Sync** and **Push** buttons go to GitHub. `[gitlab/...]` means they go to GitLab.

**3. Push to the other place, without changing the default:**

- Source Control view → **...** → **Pull, Push** → **Push to...** → choose `origin` or `gitlab`
- or `Ctrl + Shift + P` → **Git: Push to...**
- or the command `git push gitlab <branch-name>`

**4. Change the default place of a branch** (only if you want the buttons to use GitLab):

```powershell
git push -u gitlab <branch-name>
```

Back to GitHub: `git push -u origin <branch-name>`.

You push to a **place** (GitHub or GitLab), not to a pipeline. Each place then runs only its own pipeline file:

| Place | Pipeline file it reads | Where to see the run |
|---|---|---|
| GitHub | `.github/workflows/playwright.yml` | **Actions** tab |
| GitLab | `.gitlab-ci.yml` | **Build → Pipelines** |

Both files are in the same folder, but each place ignores the other's file. A push does not always start a run: the rules in the file decide that.

---

## Step 5: First small pipeline (code checks only)

It does the same work as the "Code checks" job in GitHub. It runs no Playwright tests and needs no passwords.

**File:** `.gitlab-ci.yml` in the main folder (the real file also has comments).

```yaml
# Start only by hand for now, to save free minutes
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "web"

stages:
  - check

code-checks:
  stage: check
  image: node:24
  timeout: 10 minutes
  script:
    - npm ci
    - npm run typecheck
    - npm run lint
    - npm run test:scripts
```

| Line | Meaning |
|---|---|
| `workflow: rules` | When a pipeline may start. `web` means the **New pipeline** button |
| `stages` | The steps, in order. Only one for now |
| `code-checks` | The job name. We choose it |
| `image: node:24` | The ready-made box the job runs in (see below) |
| `timeout` | Stop the job if it takes longer than this |
| `script` | The commands to run. If one fails, the job fails |

### What is an image?

The runner gives us a **new, empty computer** for every job. It does not have our tools. An **image** is a ready-made box with the tools already installed.

| Image | What is inside | We use it for |
|---|---|---|
| `node:24` | Linux, Node 24, npm | Code checks |
| `mcr.microsoft.com/playwright:v1.66.0-noble` | Linux, Node, browsers | Playwright tests (Step 6) |

Example: a new laptop has nothing on it, so you install Node yourself. An image is like a laptop that comes with Node already installed.

When the job ends, the box is deleted. The next job starts with a new one.

**Why is one image name long and the other short?** Only the place is different. `mcr.microsoft.com` is Microsoft's image store. A name without a place, like `node:24`, comes from Docker Hub. `noble` is the Linux version inside (Ubuntu 24.04).

**Three setups in this project:**

| Where | How it gets the tools |
|---|---|
| GitHub | A plain Linux machine (`ubuntu-latest`), then it installs Node and the browser |
| GitLab | A ready-made image |
| Docker on your PC | The ready-made Playwright image (in `Dockerfile`) |

The Playwright image version must match the Playwright version in `package.json`.

### What is checkout?

The new computer does not have our code either. **Checkout** means "bring the code from the repository to this computer".

| Work | GitHub (`playwright.yml`) | GitLab (`.gitlab-ci.yml`) |
|---|---|---|
| Bring the code | We write `uses: actions/checkout` | Automatic, nothing to write |
| Get Node | We write `uses: actions/setup-node` | `image: node:24` |
| Install packages | `run: npm ci` | `npm ci` under `script` |
| Run the checks | `run: npm run lint` | `npm run lint` under `script` |

---

## Step 6: Tests, environments and passwords

| Part | What we do | Status |
|---|---|---|
| 6A | Add the login values in GitLab | Done |
| 6B | One test job for `qaGe2`, smoke tests only | Done: green on my PC runner |
| 6C | Choose the environment and the tag | Done for `qaGe2` |
| 6D | Split the tests into 4 jobs | Done |

### 6A: Login values

GitHub calls them **Secrets**. GitLab calls them **CI/CD Variables**. They never go in the yml file.

**Settings → CI/CD → Variables → Add variable** (under **Project variables**):

| Key | Visibility |
|---|---|
| `QA_GE2_LOGIN_ADMIN_USERNAME` | Visible |
| `QA_GE2_LOGIN_ADMIN_PASSWORD` | Masked |

- **Untick Protect variable**, or our working branch cannot read it.
- **Masked** hides the value in the job log. The owner can still see and copy it on this page.
- `QA_GE2_LOGIN_ESS_USER_1_USERNAME` is needed only for the MultiUser tests, which this pipeline does not run.
- **GitLab Secrets Manager** is a different, newer feature. We do not need it.
- Keep **Minimum role to use pipeline variables** on **No one allowed**. It does not block these values.

### 6B: First test job

```yaml
# Playwright tests on qaGe2. Only @smoke for now, to keep the first run short.
# The login values come from Settings > CI/CD > Variables, never from this file.
playwright-tests:
  stage: test
  image: mcr.microsoft.com/playwright:v1.66.0-noble  # same version as in package.json
  needs: []                 # like GitHub: failed code checks do not stop the tests
  timeout: 30 minutes
  script:
    - npm ci
    - npm run env:qaGe2 -- --grep=@smoke
  artifacts:
    when: always            # keep the report even when a test fails
    paths:
      - playwright-report/
    expire_in: 7 days
```

| Line | Meaning |
|---|---|
| `needs: []` | Do not wait for `code-checks`. Later it became `needs: ["resolve-env"]` (Step 8B) |
| `-- --grep=@smoke` | Run only the tests with the tag `@smoke` |
| `artifacts` | Files to keep after the box is deleted |
| `when: always` | Keep them even when a test fails |
| `expire_in` | Delete them after this time |

**Where is the password?** GitLab gives the variables to every job by itself. In GitHub we must write each secret in the yml.

**Order:** my PC runs one job at a time by default. On GitLab's machines both jobs can run together.

**Node version:** the Playwright image has Node 26. `code-checks` uses Node 24, as in `.nvmrc`.

**See the report:** open the job → **Job artifacts** (right side) → **Browse** → `playwright-report` → `index.html`. If it does not open well, use **Download** and open it on the PC.

**Result (2026-12-31):** `playwright-tests` passed on `my-pc` with the smoke tests on `qaGe2`.

### 6C: Choose the environment and the tag

GitHub calls these **workflow_dispatch inputs**. GitLab calls them **inputs**. They are at the top of the file:

```yaml
spec:
  inputs:
    test_env:
      description: "Environment to test"
      default: "qaGe2"
      options: ["qaGe1", "qaGe2", "staging"]  # prod is left out on purpose for now
    test_tag:
      description: "Which tests to run"
      default: "@smoke"
      options: ["all", "@smoke", "@regression", "@sanity"]
---
```

The test job uses the choice like this:

```yaml
  environment:
    name: $[[ inputs.test_env ]]
  variables:
    test_env: $[[ inputs.test_env ]]
    test_tag: "$[[ inputs.test_tag ]]"
```

| Part | Meaning |
|---|---|
| `options` | The list to choose from |
| `default` | Used when nothing is changed |
| `---` | Ends the choices. The normal pipeline starts below it |
| `$[[ inputs.test_env ]]` | GitLab puts the choice here before the run starts |
| `environment` | Tells GitLab which environment the job uses |

**Login values for the other environments** (add them as in 6A before you run there):

| Environment | Keys |
|---|---|
| `qaGe1` | `QA_GE1_LOGIN_ADMIN_USERNAME`, `QA_GE1_LOGIN_ADMIN_PASSWORD` |
| `staging` | `STAGING_LOGIN_ADMIN_USERNAME`, `STAGING_LOGIN_ADMIN_PASSWORD` |

`qaGe1` and `staging` run only the login file. `qaGe2` also runs My Leave (PTR-30).

`prod` is not in the list at this step. We add it in Step 8C with a confirm check.

**Result (2026-12-31):** `qaGe2` with `@regression` passed on `my-pc`. `qaGe1` and `staging` are not tried yet, because their login values are not added.

### 6D: Split the tests into 4 jobs

The tests are split into 4 parts (**shards**). Then one job joins the 4 results into one report, as in GitHub.

```mermaid
flowchart LR
    T1["playwright-tests 1/4"] --> M["merge-report<br/>one HTML report"]
    T2["playwright-tests 2/4"] --> M
    T3["playwright-tests 3/4"] --> M
    T4["playwright-tests 4/4"] --> M
    C["code-checks<br/>runs on its own"]
```

| Part | Meaning |
|---|---|
| `parallel: 4` | GitLab makes 4 copies of the job. GitHub uses `matrix` for this |
| `$CI_NODE_INDEX/$CI_NODE_TOTAL` | GitLab fills in `1/4`, `2/4`, `3/4`, `4/4` |
| `blob` | Raw results of one part, made for joining later |
| `redact-secrets-reporter` | Must stay first. It masks passwords in the results |
| `merge-reports` | Joins the 4 raw results |
| `reports: junit` | Shows the results in the **Tests** tab of the pipeline |

The report is now in the **merge-report** job, not in the test jobs. Its artifacts have two folders:

| Folder | What is inside | For |
|---|---|---|
| `playwright-report` | `index.html` | People: open it in the browser |
| `test-results` | `report.json`, `junit-results.xml` | Tools: the Tests tab, Xray, email |

**Result (2026-12-31):** all 6 jobs passed on `my-pc`, and the Tests tab shows 9 tests.

**Why do the 4 jobs run one by one?** `parallel: 4` only makes 4 jobs. The runner decides how many run together. Its setting `concurrent` is **1** by default, so my PC takes one job at a time.

**Decision (2026-12-31):** keep it at 1, so the laptop is not under too much load. `.gitlab-ci.yml` does not change for this.

**Update (2027-01-01):** GitLab Support removed the verification block, so we turned the instance runners on. The 4 jobs now run **together** on GitLab's machines. All 9 jobs passed in 3 minutes 54 seconds and used 6.83 compute minutes.

**Login setup retry:** added later in Step 8D, same as GitHub.

---

## Step 7: Email, Xray and Jira comment

| Part | What we do | Status |
|---|---|---|
| 7A | Send the report by email | Done |
| 7B | Upload to Xray and comment in Jira | Done |

### 7A: Email

The job `send-email` runs last. It uses the same script as GitHub (`1-Report_mail.js`) and sends the email through Gmail.

**Add these in Settings → CI/CD → Variables** (Masked, and **untick** Protect variable):

| Key | Value |
|---|---|
| `MAIL_USERNAME` | The Gmail address that sends |
| `MAIL_PASSWORD` | The Gmail **app password**, 16 letters without spaces. Not the normal password |
| `REPORT_TO_EMAIL` | Who gets the report. For more people, use a comma without a space |

| Part | Meaning |
|---|---|
| `after_script` in the test jobs | Saves `success` or `failed` for each of the 4 jobs |
| `needs` | Wait for the tests and the report |
| `when: always` | Send it even when a test fails |
| `allow_failure: true` | A mail problem shows a warning, not a red pipeline |

**Why save the result of each job?** A job can break before its tests run. Then no test is marked as failed, and the email could wrongly say PASSED. The email says PASSED only when all 4 jobs were successful.

**Result (2026-12-31):** all 7 jobs passed in 3 minutes 52 seconds on `my-pc`, and the email arrived with `[PASSED] GitLab: ...` in the subject.

**Which pipeline sent it?** The email and the Jira comment now show `Pipeline: GitHub Actions` or `Pipeline: GitLab CI/CD`. The scripts check `GITLAB_CI`, which GitLab sets in every job.

### 7B: Xray and Jira

The job `upload-to-xray` runs by itself in **every** run, like GitHub. It uploads the results to Xray and adds a comment in Jira (PTR-5).

- `when: always`: it uploads even when a test failed, so Xray shows the failure too.
- `allow_failure: true`: an Xray or Jira problem shows a **warning**, not a red pipeline, like the email job. So check for the orange mark.
- In GitHub, an Xray problem fails `test-gate`. Here it is only a warning.
- `story_key` is an optional choice at the start. It checks that the results belong to that story.

**Tried and removed (2026-12-31):** `when: manual`, which shows a ▶ button and waits for a click. A pipeline is **Passed** even when nobody clicks an optional manual job, so it was easy to forget the upload.

**First result (2026-12-31):** PTR-5 got a comment with `Pipeline: GitLab CI/CD` and 9 passed tests.

**To Do / Done next to a test key in the comment** is the status of the Jira issue, not the test result. The result is at the end of the line (PASSED).

**Add these in Settings → CI/CD → Variables** (**untick** Protect variable):

| Key | Visibility |
|---|---|
| `XRAY_CLIENT_ID`, `XRAY_CLIENT_SECRET` | Masked |
| `JIRA_BASE_URL` | Visible |
| `JIRA_USER_EMAIL`, `JIRA_API_TOKEN` | Masked |

**Tried and removed (2026-12-31):** a `start` job with ▶ before all jobs. It needed one more click and could not choose the environment, so we use only **New pipeline**.

---

## Step 8: Rules

| Part | What we do | Status |
|---|---|---|
| 8A | Nightly run at 9:00 PM IST | Done: the first GitLab run started by itself and passed |
| 8B | Merge request: smoke tests, merge only when green | Done: the first MR passed and was merged |
| 8C | Prod only with a clear confirmation | Done: a `prod` run without `yes` was blocked on GitLab |
| 8D | Try again when the login setup fails | Done: a normal run still passes. The retry itself was tested offline only |

### 8A: Nightly run

| | GitHub | GitLab |
|---|---|---|
| Where the time is set | In the file: `cron: "30 15 * * *"` | On the website: **Build → Pipeline schedules** |
| Time zone | Always UTC. 15:30 UTC = 9:00 PM IST | You choose the time zone |
| Branch | Only the default branch (`main`) | You choose the branch |
| Before | 20:30 UTC = 2:00 AM IST | No nightly run |

The file only allows scheduled runs, with `$CI_PIPELINE_SOURCE == "schedule"`.

**Set it on GitLab:** project → **Build → Pipeline schedules → New schedule**

| Field | Value |
|---|---|
| Description | `Nightly qaGe2` |
| Interval pattern | Custom: `0 21 * * *` |
| Cron timezone | Kolkata (UTC+5:30) |
| Target branch | `main` |
| Inputs | `test_env` = `qaGe2`, `test_tag` = `all` |

GitLab's machines run it, so the PC and Docker can be off. (With my PC as the runner, both must be on, or the jobs wait as **Pending**.)

**How to read `0 21 * * *`:** minute 0, hour 21, every day, every month, every weekday.

### 8B: Merge request with labels

A **merge request (MR)** is the same as a pull request in GitHub. The labels work the same way too:

| Label | How many | Values |
|---|---|---|
| `env:*` | Exactly **one** | `env:qaGe1`, `env:qaGe2`, `env:staging` |
| `tag:*` | Optional | `tag:all`, `tag:@smoke`, `tag:@regression`, `tag:@sanity`. Without one: `@smoke` |

With no `env:*` label, two of them, or an unknown label, the job `resolve-env` fails with a clear message. No test runs and no email is sent. `env:prod` is not allowed.

**1. Create the labels (one time only):** **Manage → Labels → New label**. The names must be exactly as in the table.

**2. Block the merge when tests fail:** **Settings → Merge requests → Merge checks → Pipelines must succeed**, then **Save changes**. In GitHub, `test-gate` and branch protection do this.

**3. Open the MR:** **Code → Merge requests → New merge request**. Source: the working branch. Target: `main`. Choose the label **before** you click Create.

**Untick "Delete source branch when merge request is accepted".** We still use the working branch, and the nightly schedule runs from it.

**Different from GitHub:** in GitLab, adding a label later does **not** start a new pipeline. Open the MR → **Pipelines** tab → **Run pipeline**.

| Part in the file | Meaning |
|---|---|
| `merge_request_event` | The pipeline was started by a merge request |
| `$CI_MERGE_REQUEST_LABELS` | All labels of the MR, with commas between them |
| `resolve-env` | Checks the labels and gives the tag to the other jobs. GitHub has a job with the same name |
| `artifacts: reports: dotenv` | How one job gives a value to the next jobs |
| `interruptible: true` | A new push to the MR stops the older run |

**Only `main` is protected.** In GitHub, branch protection is set for one branch. In GitLab, "Pipelines must succeed" applies to **every** merge request in the project. An MR to `Branch-Sugan` had no pipeline, so GitLab blocked it. The fix in the file:

| MR to | Label | Jobs | Can a failure stop the merge? |
|---|---|---|---|
| `main` | Needed | All 9 | Yes |
| Any other branch | Not needed | Only `code-checks` | No, it shows only a warning (`allow_failure: true`) |

### 8C: Prod only with a confirmation

Same rule as GitHub: `prod` runs only when a person starts it by hand **and** types `yes`.

**To run prod (only after approval):** **Build → Pipelines → New pipeline** → `test_env` = `prod`, `confirm_prod` = `yes`.

| Started by | `test_env` | `confirm_prod` | Result |
|---|---|---|---|
| By hand | `prod` | `yes` | Allowed |
| By hand | `prod` | Empty, `no` or `YES` | Blocked |
| Nightly | `prod` | Anything | Blocked |
| Merge request | | | `env:prod` is not an allowed label |

**Two locks:**

1. `workflow: rules` changes `test_env` to `none`. Then `resolve-env` fails with "production run blocked", and no test runs.
2. `playwright-tests` sets `ALLOW_PROD=yes` only after it checks again. Without it, the framework itself (`load-environment.ts`) refuses `prod`.

**Before the first real prod run:** add `PROD_LOGIN_ADMIN_USERNAME` and `PROD_LOGIN_ADMIN_PASSWORD` in **Settings → CI/CD → Variables**, with the environment scope `prod`, so other runs cannot read them.

**Result (2027-01-01):** `prod` with an empty `confirm_prod` made only 2 jobs instead of 9. `resolve-env` failed with "production run blocked", and no test ran.

### 8D: Try again when the login setup fails

Before the tests, `global-setup.ts` logs in once. If the site is slow or down at that moment, the run fails before any test starts. So the job waits 20 seconds and tries again, **3 times in total**, same as GitHub.

| What happens | Runs | Result |
|---|---|---|
| Login setup fails once, then passes | 2 | Green |
| Login setup fails 3 times | 3 | Red |
| A real test fails | 1 | Red. Not repeated here, so a real bug is not hidden |

| Part in the file | Meaning |
|---|---|
| `tee /tmp/shard-run.log` | Shows the log and also saves a copy |
| `set -o pipefail` | Keeps the failed result. Without it, `tee` would make a failed run look passed |
| `grep -q "Global setup failed"` | Looks for our framework's login setup message in the copy |

**Why not GitLab's own `retry: 2`?** It starts the full job again for any failure, also for real test failures. We want to repeat only the login setup problem.

---

## Problems we saw and their reasons

| What we saw | Reason | What to do |
|---|---|---|
| First pipeline **Failed**, `0 jobs`, "Verify your identity to run this pipeline" | GitLab wants to know a real person is using its free machines. This is separate from the check at sign-up. No job started, so our checks did not run | Click **Verify identity**, finish it yourself, then start a **new** pipeline |
| `yaml invalid` label on the same pipeline | It came from the same block. The Pipeline editor says "Pipeline syntax is correct" | Nothing to fix in the file |
| **Unverified** next to a commit | It is about the commit's **signature**, not the code. GitHub signed the merge commit with its own key, and GitLab cannot confirm that key | Nothing. It does not stop pipelines |

### How to check the pipeline file on GitLab

1. Open the project, then **Code → Repository**.
2. Choose the branch in the branch box.
3. Click `.gitlab-ci.yml`, then **Edit → Edit in pipeline editor**.
4. Read the line near the top: **Pipeline syntax is correct**.

**Build → Pipeline editor** opens the `main` branch first. If `main` has no pipeline file, it shows only a start page.

A correct syntax means the file is written properly. It does not mean the checks pass; only a real run shows that.

### If GitLab asks for a credit card and you have none

- Open a ticket with GitLab Support and ask them to check the account by hand. This worked for us: asked on 2026-12-31, and they removed the check by the next morning.
- Or use your own PC as the runner. It does not use the free minutes, but it works only when the PC and Docker are on. Do this only for a **private** project. The steps are in "Extra: Use my PC as the runner" at the end of this page.

---

## Interview questions

**1. What is the difference between a stage and a job?**
A job does the work. A stage is a group of jobs. Jobs in the same stage can run together, and the next stage starts when the stage before it passes.

**2. Where do you write the pipeline in GitLab?**
In a file named `.gitlab-ci.yml` in the main folder of the project.

**3. What is a runner?**
The machine that runs the jobs. GitLab gives shared ones, or a company can use its own.

**4. If one test job fails, will the report stage run?**
Not by default. The report job needs `when: always`.

**5. What is a Merge Request?**
The same as a Pull Request in GitHub: a request to review and merge code.

**6. What is an image in GitLab CI?**
A ready-made Docker box with the needed tools. The job runs inside it, so we do not install the tools each time.

**7. Why is there no checkout step in GitLab?**
The GitLab runner gets the code by itself before the job starts. In GitHub Actions we must add `actions/checkout`.

**8. Where do you keep passwords in GitLab?**
In CI/CD Variables, masked so that the log does not show them, and protected when only protected branches should use them.

**9. What are artifacts?**
Files that a job saves, for example the test report. Without them, everything is deleted when the job ends.

**10. Shared runner or your own runner?**
GitLab manages shared runners. A company uses its own to reach internal sites, control the tools and avoid the minutes limit.

**11. How do you run tests in parallel in GitLab?**
With `parallel: 4`. GitLab makes 4 copies of the job, and `--shard=$CI_NODE_INDEX/$CI_NODE_TOTAL` gives each one a different part of the tests. A last job joins the reports.

**12. You set `parallel: 4`, but the jobs run one by one. Why?**
There are not enough free runners, or the runner's `concurrent` value is too low.

**13. How do you run a job even when an earlier job fails?**
With `when: always`. We use it for the report and the email.

**14. What does `allow_failure: true` do?**
If that job fails, the pipeline is still successful, with a warning. It is for jobs that are helpful but not critical, like the email.

**15. What does a Blocked pipeline mean?**
It has a manual job with `allow_failure: false`, so it waits for a person to click. Teams use this before a prod deployment.

**16. How do you stop a merge when tests fail?**
In GitLab, turn on **Pipelines must succeed** in the merge request settings. In GitHub, use branch protection with a required check.

---

## Useful links

- [GitLab identity verification](https://docs.gitlab.com/security/identity_verification/)
- [GitLab compute minutes](https://docs.gitlab.com/ci/pipelines/compute_minutes/)
- [GitLab projects](https://docs.gitlab.com/user/project/)

---

## Extra: Use my PC as the runner (Docker)

**Not needed now.** We used this on 2026-12-31, before GitLab verified the account. Keep it as a guide, in case we need our own runner again.

The runner works inside Docker, so nothing is installed in Windows itself.

**Safety:** only for a **private** project. Never write the runner token (`glrt-...`) in a file, a chat or a screenshot.

### 1. Create the runner on GitLab

Project → **Settings → CI/CD → Runners → New project runner** (or **Create project runner**).

| Option | Value |
|---|---|
| Tags | Empty |
| Run untagged jobs | Ticked (our jobs have no tag) |
| Runner description | `my-pc` |
| Protected | **Not** ticked, or it ignores our working branch |
| Lock to current projects | Ticked |

Click **Create runner** and keep the page open, because the token shows for a short time only.

### 2. Connect the PC (one time only)

Open Docker Desktop and wait until it is running. In VS Code, open **Terminal → New Terminal** and run:

```powershell
docker run --rm -it -v gitlab-runner-config:/etc/gitlab-runner gitlab/gitlab-runner:latest register --url https://gitlab.com --executor docker --docker-image node:24 --name my-pc
```

Paste the token when it asks for it. Press **Enter** for every other question.

| Part | Meaning |
|---|---|
| `docker run` | Start a box |
| `--rm` | Delete this box when the command ends |
| `-it` | Let me type the answers |
| `-v gitlab-runner-config:/etc/gitlab-runner` | Save the settings and token in a Docker volume, so they stay |
| `gitlab/gitlab-runner:latest` | The image with the runner program |
| `register` | Connect this PC to GitLab |
| `--url` | Which GitLab |
| `--executor docker` | Run every job in its own Docker box |
| `--docker-image node:24` | The box to use when a job has no `image` line |
| `--name my-pc` | The name of the runner |

### 3. Start the runner

```powershell
docker run -d --name gitlab-runner --restart unless-stopped -v /var/run/docker.sock:/var/run/docker.sock -v gitlab-runner-config:/etc/gitlab-runner gitlab/gitlab-runner:latest
```

`-d` keeps it working in the background. `docker.sock` lets the runner create a box for each job.

### 4. Check it

- In **Settings → CI/CD → Runners**, `my-pc` must be green (online).
- In the **Instance** tab, turn **off** "Turn on instance runners for this project". Then every job goes to `my-pc`, not to GitLab's blocked machines.

### Daily use

| I want to | Command |
|---|---|
| Stop the runner | `docker stop gitlab-runner` |
| Start it again | `docker start gitlab-runner` |
| See if it is running | `docker ps --filter name=gitlab-runner` |
| See its log | `docker logs gitlab-runner` |

It works only when the PC and Docker Desktop are on.

**Do I need Docker all the time?** Only while a pipeline runs. The Docker Desktop window can be closed, but the engine must be running. If it is off, the job stays **Pending** and waits. The runner starts by itself when Docker starts.

**Result (2026-12-31):** the first pipeline passed on `my-pc`. GitLab did not ask for verification, because the job did not use its machines.

### Uninstall: when GitLab has verified the account

1. On GitLab, open **Settings → CI/CD → Runners** and turn the instance runners **on** again.
2. On the PC, stop and delete the runner box:

```powershell
docker rm -f gitlab-runner
```

3. Start a pipeline on GitLab. It must now run on GitLab's machine. If it does not, start again from "Start the runner" above.
4. On GitLab, remove the `my-pc` runner. Its token then stops working.
5. On the PC, delete the saved settings and token:

```powershell
docker volume rm gitlab-runner-config
```

6. Delete the runner image to free disk space:

```powershell
docker rmi gitlab/gitlab-runner:latest
```

`.gitlab-ci.yml` does **not** change. Docker Desktop stays, because the project also uses it for local test runs.

To only take a break, do not uninstall. Use `docker stop gitlab-runner`.
