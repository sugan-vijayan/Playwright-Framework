### CI Environment Selection

The GitHub Actions workflow picks the test environment by trigger type: manual dispatch input → PR `env:*` label → `qaGe2` fallback for pushes. PRs without an `env:*` label fail fast before tests run.

> Full guide — expression, scenarios, setup, and per-release usage: **[CI-CD-PIPELINE.md](CI-CD-PIPELINE.md)**


# CI/CD Pipeline — Environment Selection Guide

How the GitHub Actions workflow (`.github/workflows/playwright.yml`) decides **which environment** the Playwright tests run against.

## The rule (first match wins)

```
1. Manual dispatch input picked?     → use it
2. PR has an env:* label?            → use it
3. Push to main/master?              → qaGe2
4. PR with NO env:* label?           → FAIL (no tests run)
```

> **Manual = your choice. PR = label decides. No label on PR = fail. Push to main = qaGe2.**

## The expression

Both `environment.name` and `env.test_env` in `playwright.yml` use the same expression:

```yaml
github.event.inputs.test_env
|| (contains(github.event.pull_request.labels.*.name, 'env:qaGe1') && 'qaGe1')
|| (contains(github.event.pull_request.labels.*.name, 'env:qaGe2') && 'qaGe2')
|| (contains(github.event.pull_request.labels.*.name, 'env:staging') && 'staging')
|| (contains(github.event.pull_request.labels.*.name, 'env:prod') && 'prod')
|| 'qaGe2'
```

How it evaluates for a PR (no manual input):

- `inputs.test_env` → empty, move on
- labels checked in order: `env:qaGe1`? `env:qaGe2`? `env:staging`? `env:prod`?
- first matching label wins; none → `'qaGe2'` fallback (unused on PRs — see guard below)


## To set the labels
go to your repo, then the Pull requests tab, then click Labels next on left side. Click New label and create these four, using the names exactly:

| Name          | Suggested description |
|---------------|-----------------------|
| `env:qaGe1`   | Run Playwright tests on qaGe1 |
| `env:qaGe2`   | Run Playwright tests on qaGe2 |
| `env:staging` | Run Playwright tests on staging |
| `env:prod`    | Run Playwright tests on prod |

## Quick reference

| # | Scenario           | Trigger           | Env used         | Guard step   | Tests run? |
|---|--------------------|-------------------|------------------|--------------|------------|
| 1 | Manual dispatch    | `workflow_dispatch` | chosen input   | skipped      | ✅         |
| 2 | PR + `env:*` label | `pull_request`    | label env        | skipped      | ✅         |
| 3 | PR, no label       | `pull_request`    | qaGe2 (unused)   | **fails**    | ❌         |
| 4 | Push to main/master| `push`            | qaGe2            | skipped      | ✅         |

## Scenario details

### 1. Manual dispatch (`workflow_dispatch`)

1. Repo → **Actions** → **Playwright Tests** → **Run workflow** → pick branch → choose `test_env` → Run.
2. `inputs.test_env` wins (priority 1) → job enters that GitHub environment.
3. Guard step skipped (not a `pull_request`).
4. `npm run env:<chosen>` → tests run → reports/email/Xray all show the chosen env.

### 2. PR with `env:*` label (`pull_request`)

1. Push branch, open PR → `main`, add label e.g. `env:qaGe1`.
2. GitHub triggers via `pull_request` — **adding/removing a label also re-triggers it**.
3. Expression finds the label → `test_env` set → job enters that GitHub environment.
4. Guard step skipped (label exists).
5. `npm run env:<label env>` → tests run → reports show that env.

### 3. PR with NO label — fail-fast

1. PR opened without any `env:*` label.
2. Expression falls back to `qaGe2` at job level, but...
3. First step `Verify environment label` detects `pull_request` + no env label → prints:

   ```
   ::error::No env:* label on this PR. Add one of: env:qaGe1, env:qaGe2, env:staging, env:prod
   ```

   → job fails **before** checkout/tests — no reports, no emails.
4. Fix: add the label → workflow auto re-runs.

### 4. Push to `main`/`master` (`push`)

1. Direct push/merge to `main` triggers the workflow.
2. No inputs, no PR labels → fallback `qaGe2`.
3. Guard step skipped (not a `pull_request`) → tests run on qaGe2 normally.

## Per-release usage

- **This release (qaGe1):** label PRs `env:qaGe1` → tests run on qaGe1.
- **Next release (qaGe2):** label PRs `env:qaGe2` → tests run on qaGe2.
- Just swap the label each release — **no workflow changes needed**.

## One-time setup

- **Labels:** create once under **Settings → Labels**: `env:qaGe1`, `env:qaGe2`, `env:staging`, `env:prod` (or let GitHub auto-create them via the PR label picker).
- **Environments:** `qaGe1`, `qaGe2`, `staging`, `prod` must exist under **Settings → Environments** — otherwise the job fails at startup with "environment not found".

## Where to add the label

On the **PR page** (not at merge time):

- Right sidebar → **Labels** → ⚙️ → select `env:qaGe1`
- Or when creating the PR, use the Labels option in the "Open a pull request" form
- Can be changed anytime — the workflow re-runs automatically on label changes
