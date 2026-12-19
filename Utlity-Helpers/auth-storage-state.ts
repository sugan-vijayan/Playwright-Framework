import * as path from "node:path";

export function getAuthStorageStatePath(environmentName: string): string {
  return path.resolve(
    __dirname,
    "StorageStateAuth",
    `orangehrm-auth-${environmentName}.json`,
  );
}

/*
 * ──────────────────────────────────────────────────────────────────────────
 * BULLETIN — How this file works
 * ──────────────────────────────────────────────────────────────────────────
 *
 * WHAT
 *  - One tiny helper: builds the file path to a saved Playwright
 *    "storage state" (cookies + localStorage) for a given environment.
 *  - Pure path builder — it does not read or write the JSON file itself.
 *
 * WHY
 *  - Login is expensive: instead of every authenticated test logging in
 *    through the UI, global-setup.ts logs in ONCE and saves the session.
 *  - Playwright's `storageState` option injects that saved session into a
 *    browser context, so tests start already logged in.
 *  - Sessions are per-environment (different URLs/cookies), so the file is
 *    named per env: orangehrm-auth-qaGe2.json, orangehrm-auth-prod.json, etc.
 *  - Keeping the naming logic here (not inline in config) means the path
 *    format lives in one place if it ever changes.
 *
 * HOW
 *  - Input: environmentName (returned by loadEnvironment(), e.g. "qaGe2").
 *  - Joins __dirname + "StorageStateAuth" + `orangehrm-auth-<env>.json`.
 *  - Returns an absolute path via path.resolve — safe on Windows/Unix.
 *
 * CALL FLOW
 *  playwright.config.ts
 *    → loadEnvironment() returns "qaGe2"
 *    → getAuthStorageStatePath("qaGe2") → absolute .json path
 *    → used as `storageState` in the "chromium-authenticated" project,
 *      so only the login/storage-state specs (04, 05) get the session;
 *      the plain "chromium" project ignores it (testIgnore/testMatch split).
 *  Separately, global-setup.ts (globalSetup in config) uses the same path
 *    to WRITE the file after performing the one-time login.
 *
 * CALLERS
 *  - playwright.config.ts (line 20) — resolves path for `storageState`.
 *  - Utlity-Helpers/global-setup.ts — reuses saved session or writes it
 *    after the one-time login.
 *  - Utlity-Helpers/auth-helpers.ts — writes storageState after manual login.
 *  - tests/04LoginpageAuthStorage.spec.ts — per-test storageState override.
 * ──────────────────────────────────────────────────────────────────────────
 */
