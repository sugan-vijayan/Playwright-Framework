# CI/CD Pipeline: Environment Selection Guide

How `.github/workflows/playwright.yml` decides where and what to test. If this page and the workflow disagree, the workflow wins.

## What runs when

| Trigger | Environment | Tests |
|---|---|---|
| Pull request to `main` | From its one `env:*` label | `@smoke`, or the `tag:*` label |
| Nightly, 20:30 UTC | `qaGe2` | All |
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
