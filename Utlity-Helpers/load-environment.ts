import { existsSync } from "node:fs";
import * as path from "node:path";
import * as dotenv from "dotenv";

const supportedEnvironments: string[] = [
  "prod",
  "qaGe1",
  "qaGe2",
  "staging",
];

const requiredUrlNames: string[] = [
  "BASE_URL",
  "LOGIN_URL",
  "DASHBOARD_URL",
];

// Loads the selected URLs and local credentials before Playwright reads the tests.
export function loadEnvironment(): string {
  // VS Code test discovery may start without the environment set by an npm script.
  const selectedEnvironment = process.env.test_env || "qaGe2";

  // A notice, not a prompt: a prompt would hang CI, VS Code and the MCP server.
  // Shown once, because test_env is set below and worker processes inherit it.
  if (!process.env.test_env) {
    console.warn(
      `[Playwright startup] NOTICE: test_env is not set. Using the default environment "${selectedEnvironment}". ` +
        `To choose another, stop with Ctrl+C and set test_env to one of: ${supportedEnvironments.join(", ")}.`,
    );
  }

  try {
    const loadedEnvironment = loadEnvironmentConfig(selectedEnvironment);
    process.env.test_env = selectedEnvironment;
    return loadedEnvironment;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(
      `[Playwright startup] Environment configuration loading failed for "${selectedEnvironment}". No test cases were run. Cause: ${reason}`,
    );
    throw error;
  }
}

function loadEnvironmentConfig(selectedEnvironment: string): string {
  if (!supportedEnvironments.includes(selectedEnvironment)) {
    throw new Error(
      `Set test_env to one of: ${supportedEnvironments.join(", ")}`,
    );
  }

  // Production needs a deliberate yes. ALLOW_PROD is read from the shell only, because no file is loaded yet.
  if (selectedEnvironment === "prod" && process.env.ALLOW_PROD !== "yes") {
    throw new Error(
      'Production runs are blocked. After approval, set ALLOW_PROD to "yes" for this run only',
    );
  }

  const shouldLogEnvironmentLoad =
    process.env.PLAYWRIGHT_ENVIRONMENT_LOAD_LOGGED !== "true";

  const environmentFilePath = path.resolve(
    __dirname,
    "../environmentConfig",
    `.env.${selectedEnvironment}`,
  );
  const environmentFileResult = dotenv.config({
    path: environmentFilePath,
    override: false,
    quiet: !shouldLogEnvironmentLoad,
  });

  if (environmentFileResult.error) {
    throw new Error(
      `Unable to load ${environmentFilePath}: ` +
        environmentFileResult.error.message,
    );
  }

  const localCredentialsFilePath = path.resolve(
    __dirname,
    "../environmentConfig/.env.local",
  );

  if (existsSync(localCredentialsFilePath)) {
    const localCredentialsFileResult = dotenv.config({
      path: localCredentialsFilePath,
      override: false,
      quiet: true,
    });

    if (localCredentialsFileResult.error) {
      throw new Error(
        `Unable to load ${localCredentialsFilePath}: ` +
          localCredentialsFileResult.error.message,
      );
    }
  }

  for (const variableName of requiredUrlNames) {
    const variableValue = process.env[variableName];

    if (!variableValue || variableValue.trim().length === 0) {
      throw new Error(
        `Missing ${variableName} in environment "${selectedEnvironment}"`,
      );
    }

    try {
      new URL(variableValue);
    } catch {
      throw new Error(
        `${variableName} must contain a valid URL in ` +
          `environment "${selectedEnvironment}"`,
      );
    }
  }

  if (shouldLogEnvironmentLoad) {
    process.env.PLAYWRIGHT_ENVIRONMENT_LOAD_LOGGED = "true";
  }

  return selectedEnvironment;
}

/*
 * ──────────────────────────────────────────────────────────────────────────
 * BULLETIN — How this file works
 * ──────────────────────────────────────────────────────────────────────────
 *
 * WHAT
 *  - Single entry point that loads the right environment variables before
 *    Playwright tests run, so every spec sees BASE_URL, LOGIN_URL, etc.
 *  - Config loader: resolves and validates the environment, then loads
 *    environment-specific values into process.env. It never runs tests itself.
 *
 * WHY
 *  - Playwright supports multiple environments (prod, qaGe1, qaGe2, staging).
 *    This keeps environment-specific URLs out of the test code.
 *  - test_env is picked from an npm script (e.g. test:qa) but VS Code test
 *    discovery may not pass it, so "qaGe2" is the fallback default,
 *    with a printed notice so it is never used silently.
 *  - dotenv uses override: false so real shell/env vars still win over
 *    file values — CI can inject secrets without editing .env files.
 *  - Secrets live in .env.local (git-ignored); .env.<env> only has URLs.
 *  - Failing fast here means no tests run against the wrong/empty config.
 *
 * HOW
 *  1. loadEnvironment() reads process.env.test_env (default "qaGe2",
 *     announced once with a startup notice).
 *  2. loadEnvironmentConfig() rejects anything not in supportedEnvironments
 *     and validates the selected environment's configuration.
 *     "prod" is also rejected unless ALLOW_PROD=yes is set in the shell.
 *  3. Stores the resolved environment name in process.env.test_env so
 *     credential lookup uses the same environment as URL configuration.
 *  4. Loads ../environmentConfig/.env.<test_env> via dotenv.config().
 *     PLAYWRIGHT_ENVIRONMENT_LOAD_LOGGED is used so the dotenv tip is only
 *     printed once across workers.
 *  5. If ../environmentConfig/.env.local exists, loads it as a second layer
 *     (local credentials); missing file is fine, parse errors are fatal.
 *  6. For each required URL name (BASE_URL, LOGIN_URL, DASHBOARD_URL):
 *     - must be present and non-blank
 *     - must parse via new URL() (catches typos like "htp://")
 *  7. Returns the environment name; playwright.config.ts calls this during
 *     config load so all tests share the same validated env.
 *
 * EXAMPLE
 *  npm run test -- --grep "login"   → loads .env.qaGe2 (+ .env.local)
 *  npm run test:prod                → loads .env.prod
 *
 * CALL FLOW — why this function exists and where it runs
 * ──────────────────────────────────────────────────────────────────────────
 *  1. You run a script like `npm run test` or `npm run test:prod`.
 *     package.json sets `test_env` (e.g. "qaGe2" or "prod") for the process.
 *  2. Playwright loads playwright.config.ts FIRST, before any test file.
 *  3. playwright.config.ts line 16 imports loadEnvironment() and line 19
 *     calls it at the top level — so it executes exactly once per run,
 *     in the main Playwright process, before tests are even discovered.
 *  4. The returned environment name is passed to
 *     getAuthStorageStatePath() to build the auth-state file path
 *     (e.g. StorageStateAuth/orangehrm-auth-qaGe2.json), which is injected
 *     into the "chromium-authenticated" project via `storageState`.
 *  5. All dotenv values land in process.env, which is inherited by every
 *     test worker.
 *  6. Tests/page objects never read .env files directly. They read
 *     process.env through Utlity-Helpers/env.ts (ENVs.BASE_URL etc.) and
 *     auth-helpers.ts (credentials). Because loadEnvironment() already
 *     validated the values, env.ts's `!` assertions are safe.
 *
 * WHY THIS DESIGN (vs. loading env inside each test)
 *  - Runs once, not per spec/worker → consistent config, no repeated I/O.
 *  - Fail-fast: bad/missing env aborts the whole run before a single test
 *    executes, instead of failing mysteriously mid-suite.
 *  - playwright.config.ts needs env values itself (authStatePath), so it
 *    must load before tests — there is no earlier hook than config load.
 *  - Secrets (.env.local) stay out of the repo; CI can override via real
 *    environment variables thanks to `override: false`.
 *
 * CALLERS
 *  - playwright.config.ts (only direct caller — config load time)
 *  - Indirect consumers: env.ts, auth-helpers.ts, page objects, specs
 * ──────────────────────────────────────────────────────────────────────────
 */
