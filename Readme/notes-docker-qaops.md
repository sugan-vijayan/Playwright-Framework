# Knowledge Transfer: Running the Test Suite with Docker (QAOps)

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables and pictures. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off. If a picture shows only code, install the extension "Markdown Preview Mermaid Support". GitHub needs no setup.

**Audience:** anyone on the QA team, or the manager, who needs to run the OrangeHRM Playwright tests on their own machine with one command.

**You will learn:**
1. Why we use Docker, in QA terms
2. The Docker words you will see, explained simply
3. What was added to the repo and what each file does
4. What you need installed before you start
5. How to run the tests (step by step, Windows and Mac)
6. The exact Docker commands behind the script, and how to clean up
7. How credentials are kept safe
8. Common problems and how they were fixed
9. What is still open
10. The workflow at a glance (local run and CI)
11. Next steps
12. Reminders to revisit later

---

## 0. Workflow at a glance

**Local run (manager or QA):**

```mermaid
flowchart LR
    A[Developer pushes code to GitHub] --> B[Manager or QA clones repo]
    B --> C[Run one command<br/>run-tests.ps1 or run-tests.sh]
    C --> D{Docker running?<br/>.env.local present?}
    D -- No --> E[Stop with a clear message]
    D -- Yes --> F[docker build<br/>image from Dockerfile]
    F --> G[docker run --rm<br/>container starts]
    G --> H[Mount credentials read-only<br/>and report folders]
    H --> I[npx playwright test<br/>env + tag]
    I --> J[Reports written to<br/>docker-reports/]
    J --> K[Container deleted<br/>image kept for next run]
```

**Where it fits with CI (GitHub Actions):**

Manual, pull request and nightly runs all follow the same steps. Only the start is different. More details: [CI-CD-PIPELINE.md](../CI-CD-PIPELINE.md).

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

    TESTS -. same test code .- LOCAL["Local Docker run"]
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
    class T1,T2,T3,STOP,OK,NO,LOCAL plain
    class START,REPORT box
```

**Who does what:**

| Step | Owner | Tool |
|---|---|---|
| Write and review tests | QA and developers | Git, pull requests |
| Keep the environment versioned | QA | `Dockerfile`, run scripts |
| Run tests locally with one command | Manager, QA | Docker Desktop, run script |
| Run tests in CI | Pipeline | GitHub Actions |
| Read the results | Everyone | `docker-reports/` or CI artifacts |

---

## 1. Why Docker? (QAOps view)

**The problem.** The tests pass on GitHub and on the developer's machine. On another machine they may fail because of a different Node.js version, a different Playwright version, or missing browser libraries. Each person would have to install the same tools by hand.

**The idea.** Put the whole test environment in one package (an image). Anyone with Docker runs the package, and gets the same environment every time. Nobody installs Node.js, npm, Playwright or browsers.

**QAOps (similar to DevOps) principles we follow:**
- **Same environment everywhere:** the same image can run locally and, later, in CI, so a failure can be reproduced (CI does not use it yet; see section 12).
- **Infrastructure as code:** the environment is described in files (`Dockerfile`, run scripts) that are versioned in git and changed through pull requests, like the tests.
- **Pinned versions:** the base image version matches `@playwright/test` in `package.json`, so browsers do not change without notice.
- **One entry point:** a single script is the agreed way to run the suite, for QA, developers and managers.
- **Reports as artifacts:** HTML and JSON/JUnit reports are saved to a folder on your machine, so anyone can open them.

---

## 2. Docker words, explained simply

| Word | Meaning | Analogy |
|---|---|---|
| **Image** | A packaged, frozen environment: operating system, Node.js, Playwright, browsers and our tests. | A release build (a signed package) |
| **Container** | A running copy of an image. Isolated, and deleted after the run. | One test run in a clean room |
| **Dockerfile** | The recipe for building the image. | The build script |
| **Build** | Creating the image from the Dockerfile. | Running the build |
| **Run** | Starting a container from an image. | Executing the test job |
| **Registry** | A shared store for images (for example Docker Hub). We do not use one yet. | An artifact repository |
| **Volume / mount** | A folder or file shared between your machine and the container. | A shared drive |
| **Environment variable (`-e`)** | A setting passed into the container at run time, such as the environment name or the tag. | A job parameter |
| **`--rm`** | Delete the container automatically when it finishes. | Clean up after the job |

---

## 3. What was added to the repo

| File | What it does |
|---|---|
| `Dockerfile` | Builds the image from `mcr.microsoft.com/playwright:v1.66.0-noble`. It installs the packages with `npm ci`, copies the project, and runs `npx playwright test`. If a tag is given, only tests with that tag run. |
| `.dockerignore` | Lists what must not go into the image: `node_modules`, old reports, login session files, and `environmentConfig/.env.local` (the credentials). |
| `run-tests.ps1` | The Windows script. It checks the inputs, builds the image, runs the container and saves the reports. |
| `run-tests.sh` | The Mac and Linux script. It does the same job. It also works in Git Bash on Windows. |
| `.gitignore` | Added `/docker-reports/`, so generated reports are not committed to git. |
| `Readme/notes-docker-qaops.md` | This document. |

**Script inputs:**

| Input | Values | Default |
|---|---|---|
| Environment | `qaGe1`, `qaGe2`, `staging`, `prod` | `qaGe2` |
| Tag | `all`, `@smoke`, `@regression`, `@sanity` | `all` |

`@sanity` is accepted, but there are no tests with that tag yet, so it runs nothing.

---

## 4. What you need before you start

- **Docker Desktop**, installed and running. This is the only tool to install.
  - Windows: Docker Desktop for Windows.
  - Mac: Docker Desktop for Mac (Intel or Apple Silicon).
- **The repo**, cloned from GitHub.
- **`environmentConfig/.env.local`**, the credentials file. It is not in git, so ask the team lead for it through a secure channel. Do not send it by email or chat.
- **Licence:** Docker Desktop is free for personal use and small businesses. Larger companies may need a paid plan, so check company policy first.
- **Disk space:** the image is about 3.8 GB, so keep several GB free. The first run downloads the base image and builds ours, which takes longer. Later runs use the cache and are much faster.

---

## 5. How to run the tests (step by step)

### Windows (PowerShell)
1. Start **Docker Desktop** and wait until it says it is running.
2. Open PowerShell in the repo folder.
3. Run one of these:
   ```powershell
   .\run-tests.ps1 -Env qaGe2 -Tag @smoke
   .\run-tests.ps1 -Env qaGe1 -Tag @regression
   .\run-tests.ps1                      # qaGe2, full suite
   .\run-tests.ps1 -Env qaGe1 -Tag '@smoke' -Spec tests/01Loginpage.spec.ts   # one spec file
   ```
   Quote the tag in PowerShell (`'@smoke'`). Without quotes, PowerShell reads `@smoke` as a variable splat and the tag becomes empty.
4. Wait for the run to finish. The console shows the test results.
5. Open the report: `docker-reports\html\index.html`.

### Mac (Terminal)
1. Start **Docker Desktop** and wait until it says it is running.
2. Open Terminal in the repo folder.
3. The first time only, make the script runnable:
   ```sh
   git update-index --chmod=+x run-tests.sh
   ```
   If that is not done yet, use `bash run-tests.sh ...` instead of `./run-tests.sh ...`.
4. Run one of these:
   ```sh
   ./run-tests.sh qaGe2 @smoke
   ./run-tests.sh qaGe1 @regression
   ./run-tests.sh                        # qaGe2, full suite
   ./run-tests.sh qaGe1 @smoke tests/01Loginpage.spec.ts   # one spec file
   ```
5. Open the report: `docker-reports/html/index.html`.

### Running against prod
The script shows a warning for a full `prod` run. A `prod` run needs explicit approval first (see the team safety rules).

---

## 6. The Docker commands behind the script

You do not need to type these. They are here so you understand what runs, and to troubleshoot.

**Build the image (once, or after code changes):**
```sh
docker build -t orangehrm-playwright-tests .
```
- `-t` gives the image a name.
- `.` means "use the Dockerfile in this folder".

**Run the tests (what the script does):**
```sh
docker run --rm \
  --mount "type=bind,source=<path>/environmentConfig/.env.local,target=/app/environmentConfig/.env.local,readonly" \
  -e "test_env=qaGe2" \
  -e "TEST_TAG=@smoke" \
  --mount "type=bind,source=<path>/docker-reports/html,target=/app/playwright-report" \
  --mount "type=bind,source=<path>/docker-reports/test-results,target=/app/test-results" \
  orangehrm-playwright-tests
```
- `--rm`: delete the container when the run finishes.
- `--mount ... readonly`: share the credentials file, read-only.
- `-e test_env=...`: choose the environment.
- `-e TEST_TAG=...`: choose the tag. `all` means no filter.
- `--mount ... playwright-report` and `test-results`: copy the reports to your machine.

**Mac (Terminal) version of the manual run with one spec file:**
```sh
docker run --rm \
  --mount "type=bind,source=$PWD/environmentConfig/.env.local,target=/app/environmentConfig/.env.local,readonly" \
  -e "test_env=qaGe1" \
  -e "TEST_TAG=all" \
  --mount "type=bind,source=$PWD/docker-reports/html,target=/app/playwright-report" \
  --mount "type=bind,source=$PWD/docker-reports/test-results,target=/app/test-results" \
  orangehrm-playwright-tests \
  npx playwright test tests/01Loginpage.spec.ts
```
- On Mac, `$PWD` is the repo folder, and each line ends with a backslash `\` (not a PowerShell backtick).
- `@smoke` needs no quotes in Terminal. The quotes are only needed in PowerShell.

**Useful checks and cleanup:**

| Task | Command |
|---|---|
| List images on this machine | `docker images` |
| List running containers | `docker ps` |
| Delete the image (frees about 3.8 GB) | `docker rmi orangehrm-playwright-tests` |
| Delete old stopped containers | `docker container prune` |
| Delete old build records | Docker Desktop, Builds view: click the trash icon in the Actions column of the row |
| Delete the build cache (next build is slower) | `docker builder prune` (Docker asks for confirmation) |
| Delete old untagged images left by earlier builds | `docker image prune` |
| Delete the reports | Delete the `docker-reports` folder |

The current `orangehrm-playwright-tests` image is tagged, so the image prune commands keep it. These cleanup commands are the same on Windows PowerShell and Mac Terminal.

**What stays after a run:**
- The **container** is deleted automatically.
- The **image** stays, so the next run is faster.
- The **reports** stay in `docker-reports`.
- The **credentials file** is not changed.

---

## 7. How credentials are kept safe

- The `.env.local` file is **never copied into the image**. `.dockerignore` blocks it at build time.
- The script **mounts** the file into the container at run time, **read-only**. It is only visible while the container runs.
- The password is **not on the command line**, so it does not appear in shell history.
- We checked the image: it contains only the URL files (`.env.qaGe1`, `.env.qaGe2`, and so on), not the passwords.

**Rules for the team:**
- Share `.env.local` only through a secure channel.
- Do not push the image to a registry unless the image has been checked for this file first.
- The file also contains Jira, Xray and production values. For the manager, a separate file with only the environment credentials he needs is the safer option (see open points).

---

## 8. Common problems and fixes

| Symptom | Cause | What to do |
|---|---|---|
| "Docker is not installed or not running" | Docker Desktop is closed or still starting | Start Docker Desktop, wait until it is ready, run again |
| "Missing ... .env.local" | The credentials file is not in `environmentConfig` | Get the file from the team lead and put it there |
| Login fails with "Invalid credentials" | Earlier cause: quote marks in `.env.local` were passed through as part of the value. Now fixed, because the scripts mount the file so the loader reads it as it does locally. | If it still happens, check the username and password values in `.env.local` are correct for that environment. |
| Reports missing in `docker-reports` | Mount path problem | Re-run with the latest scripts (they use `--mount`, not `-v`) |
| `permission denied` on Mac | The script is not marked executable | Run `bash run-tests.sh ...`, or fix it with the git command in section 5 |
| Mac error like `$'\r': command not found` | The script has Windows line endings (CRLF) | Add `.gitattributes` with `*.sh text eol=lf` and re-clone (see open points) |
| First run is slow | Downloading the base image (about 1–2 GB) | Normal. Later runs are faster |

---

## 9. Status

- Docker Desktop 29.10.2 is installed and running on the development machine (Windows).
- The image `orangehrm-playwright-tests` builds, with the base image `v1.66.0-noble`. The Node version inside it is **v26.15.0** (set by the base image), not Node 22. See section 12 for the pending change.
- `bash run-tests.sh qaGe2 @smoke` passes: **5 of 5 smoke tests**, run inside the container, on two runs.
- The HTML report and JSON/JUnit results are written to `docker-reports/` on the host.
- The repo typecheck passes (`npm run typecheck`).
- **CI is not affected.** The GitHub workflow does not use Docker or the new scripts.
- **Not committed to git yet.** The `.gitignore` change is in the working tree only.
- **Not tested yet:** the Mac script on a real Mac, and the PowerShell script end to end.

---

## 10. Open points for the team

1. **Which run does the manager get?** The CI workflow runs `npm run env:<name>` (one spec per environment). The Docker scripts run the full suite for the chosen tag. We need to decide which one the manager should use.
2. **`@sanity`:** there are no tests with this tag. Add tests, or remove the option.
3. **API tests:** none exist in the repo. Add an API option only when such tests exist.
4. **Separate credentials file for the manager:** a smaller file with only the environment credentials he needs, without Jira, Xray or production values.
5. **Registry:** whether to publish the image to a registry (for example Docker Hub) instead of building it on each machine. This would save the build time but needs the image checked for secrets first.
6. **Production:** running against `prod` needs explicit approval. The script only warns.
7. **Mac support:** confirm `run-tests.sh` on a real Mac, and add `.gitattributes` for the line endings.

---

## 11. Next steps

1. Run `.\run-tests.ps1 -Env qaGe2 -Tag @smoke` in PowerShell, and confirm the report opens from `docker-reports\html\index.html`.
2. Add `.gitattributes` (`*.sh text eol=lf`), mark `run-tests.sh` as executable in git, and test it in Git Bash or on a Mac.
3. Run `@regression`, then the full suite. Note the time taken and any failures.
4. Decide the open points in section 10.
5. Commit the files to git, then share the one-line command and this document with the manager.

---

## 12. Reminders (revisit later)

**R1. Using the Docker image in CI (decide later)**
- The CI workflow does not use Docker today. It runs `npm ci` on the GitHub runner.
- Option A: add a `docker build` step to the workflow, then run tests in the container.
- Option B: add `container: image:` to the job, so GitHub runs the job inside a pre-built image.
- Either option keeps the Dockerfile as the single source of the environment.

**R2. `docker build` vs `container: image:` (learn before using)**
- `docker build` reads the `Dockerfile` and creates the image on the machine that runs it. This is what our scripts do locally.
- `container: image:` does not read the Dockerfile. It tells GitHub to run the job inside an image that already exists in a registry (for example Docker Hub or GitHub Container Registry).
- So option B needs an extra step first: build the image and push it to a registry. Option A builds it inside each CI run.

**R3. Pending change**
- The Node 22 change to the `Dockerfile` (`FROM node:22-bookworm` plus the Chromium install line) is proposed but not applied.

**R4. Keep versions aligned**
- Node and Playwright versions must match in `package.json`, the CI `setup-node` step, and the `Dockerfile`.

**R5. n8n for automation (decide later, not started)**
- Idea: use n8n (open-source workflow tool) for Jira and Xray updates, notifications, and a simple form that starts a run for a story key.
- Not planned: replacing GitHub Actions. n8n cannot run Playwright well, and it would lose PR gating (`test-gate`), sharding, and blob report merging.
- Load test cases into a story: keep `npm run xray:create -- <STORY_KEY> --create` as the engine. n8n would only call it or give it a front end.
- Load (performance) testing: use k6 or a similar tool, not n8n. n8n can start it.
- Before starting: learn n8n with a small workflow (Schedule trigger, then HTTP Request, then Slack or Email). Keep the Jira and Xray tokens in n8n credentials, not in the repo.
