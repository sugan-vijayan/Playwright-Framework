# CI/CD Pipeline: Environment Selection Guide

How `.github/workflows/playwright.yml` decides where and what to test. If this page and the workflow disagree, the workflow wins.

## What runs when

| Trigger | Environment | Tests |
|---|---|---|
| Pull request to `main` | From its one `env:*` label | `@smoke`, or the `tag:*` label |
| Nightly, 20:30 UTC | `qaGe2` | All |
| Manual (**Actions > Playwright Tests > Run workflow**) | Your choice | Your choice |

These choices apply only inside the one file that `npm run env:<name>` runs: `01Loginpage.spec.ts`. A new spec runs here only after its file is added to the script in `package.json`.

Pushes do not start a run. The nightly run starts only after the workflow is on the default branch.

## Labels for a pull request

- **Environment, exactly one:** `env:qaGe1`, `env:qaGe2` or `env:staging`. With none, or more than one, the run stops before any test.
- **Tests, optional:** `tag:@smoke`, `tag:@regression` or `tag:all`.

Adding a label starts a new run and stops the older run of the same pull request. If you remove a wrong label, add the right one after it.

Create the labels once under **Pull requests > Labels**, with these exact names.

## Production

- A pull request cannot run on `prod`.
- Use a manual run, choose `prod`, and type `yes` in `confirm_prod`.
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
