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
| 5 | First small `.gitlab-ci.yml` (code checks only) | **Now** |
| 6 | Tests, environments and passwords | Not started |
| 7 | Report, Xray, Jira comment and email | Not started |
| 8 | Rules: merge request, nightly, prod block | Not started |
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

### Keeping both sides the same later

GitLab does **not** update by itself. After new work, push to both:

```powershell
git push origin <branch-name>
git push gitlab <branch-name>
```

After a PR is merged into `main` on GitHub, get it and copy it:

```powershell
git fetch origin
git push gitlab origin/main:refs/heads/main
```

### Sign-in

GitLab shows a yellow message about setting a password or a token when the account was made with Google or GitHub. On Windows, Git Credential Manager can open the browser to sign in, so we try that first. A token is needed only if the browser sign-in does not work.

Never write a password or token in a command, a file or the chat.

### Pushing from VS Code: where does my code go?

| What you do in VS Code | Goes to |
|---|---|
| **Sync Changes** or **Push** button | GitHub (`origin`) |
| `Ctrl + Shift + P` → **Git: Push to...** → choose `origin` | GitHub |
| `Ctrl + Shift + P` → **Git: Push to...** → choose `gitlab` | GitLab |

The push message in the terminal also shows the address: `To https://github.com/...` or `To https://gitlab.com/...`.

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

---

## Useful links

- [GitLab identity verification](https://docs.gitlab.com/security/identity_verification/)
- [GitLab compute minutes](https://docs.gitlab.com/ci/pipelines/compute_minutes/)
- [GitLab projects](https://docs.gitlab.com/user/project/)
