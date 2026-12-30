import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import * as path from "node:path";
import { chromium, expect } from "@playwright/test";
import { LoginPage } from "../pages/loginPage";
import { getLoginUser } from "./auth-helpers";
import { getAuthStorageStatePath } from "./auth-storage-state";
import ENVs from "./env";

/* Your question: "I set the timeout in the config file. 
Why did my AI also add it in the global setup script?"

Short answer: the config timeout only works for your tests.
 Global setup runs before the tests, and it opens its own browser,
  so it doesn't use your config. */
const NAVIGATION_TIMEOUT_MS = 60_000;

export default async function globalSetup(): Promise<void> {
  const selectedEnvironment = process.env.test_env || "qaGe2";
  try {
    await prepareEnvironment(selectedEnvironment);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(
      `[Playwright startup] Global setup failed for "${selectedEnvironment}". No test cases were run. Cause: ${reason}`,
    );
    throw error;
  }
}

async function prepareEnvironment(selectedEnvironment: string): Promise<void> {
  const authStatePath = getAuthStorageStatePath(selectedEnvironment);
  const authStateDirectory = path.dirname(authStatePath);
  const admin = getLoginUser("admin");
  const loginUrl = ENVs.LOGIN_URL;
  const dashboardUrl = ENVs.DASHBOARD_URL;

  await mkdir(authStateDirectory, { recursive: true });
  const browser = await chromium.launch();

  try {
    // Reuse the saved session when it still opens the dashboard.
    if (existsSync(authStatePath)) {
      const savedContext = await browser.newContext({ storageState: authStatePath });

      try {
        const savedPage = await savedContext.newPage();
        await savedPage.goto(dashboardUrl, {
          waitUntil: "domcontentloaded",
          timeout: NAVIGATION_TIMEOUT_MS,
        });

        if (!savedPage.url().includes("/auth/login")) {
          await expect(savedPage.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 30_000 });
          return;
        }
      } catch {
        // Slow or broken dashboard: do not stop the run here, continue to the fresh login below.
        console.warn("[Playwright startup] Saved session check failed. Logging in again.");
      } finally {
        // Close the temporary validation context, including when returning early.
        await savedContext.close();
      }
    }

    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.goto(loginUrl, {
        waitUntil: "domcontentloaded",
        timeout: NAVIGATION_TIMEOUT_MS,
      });
      await new LoginPage(page).loginApplication(admin.username, admin.password);

      await expect(page).toHaveURL(/dashboard\/index/, { timeout: 30_000 });
      await expect(page.getByRole("heading", { name: "Dashboard" }))
        .toBeVisible({ timeout: 30_000 });
      await context.storageState({ path: authStatePath });
    } finally {
      // Close the login context after saving state or if login fails.
      await context.close();
    }
  } finally {
    // Close the setup browser on success, early return, or failure.
    await browser.close();
  }
}

/*
 * ──────────────────────────────────────────────────────────────────────────
 * BULLETIN — How this file works
 * ──────────────────────────────────────────────────────────────────────────
 *
 * WHAT
 *  - Playwright `globalSetup` hook: runs ONCE before any test project,
 *    in the main process. Ensures a valid saved login session exists for
 *    the selected environment, so authenticated tests can reuse it.
 *  - Opens its own headless Chromium browser — separate from test browsers.
 *
 * WHY
 *  - Logging in through the UI for every spec is slow and flaky. One login
 *    here → one storageState JSON → all "chromium-authenticated" tests start
 *    already logged in.
 *  - It first VALIDATES the saved session: if the JSON still reaches the
 *    Dashboard, it returns early (no re-login). If expired/redirected to
 *    /auth/login, it falls through and logs in fresh, then overwrites the file.
 *  - Credentials come from auth-helpers.getLoginUser("admin") which reads
 *    env vars (e.g. .env.local) — never hardcoded.
 *  - Its own timeouts (NAVIGATION_TIMEOUT_MS, 30s expects) because config
 *    `use`/`timeout` settings do NOT apply to globalSetup — it runs outside
 *    any test/worker context.
 *  - Fail-fast: any error is logged with env name and rethrown → Playwright
 *    aborts the whole run, no tests execute without a session.
 *
 * HOW
 *  1. Reads test_env (default "qaGe2", same convention as load-environment).
 *  2. Builds authStatePath via getAuthStorageStatePath(env) and mkdir -p's
 *     the StorageStateAuth folder.
 *  3. Launches chromium once; everything happens inside try/finally so the
 *     browser always closes.
 *  4. If the .json exists: opens a context WITH it, goes to DASHBOARD_URL.
 *     - Not redirected to login + "Dashboard" heading visible → session
 *       still good → return early.
 *     - Redirected to /auth/login → close context, continue to re-login.
 *     - Dashboard too slow or not shown → catch prints a warning, continue to re-login.
 *  5. Fresh login: new context → LOGIN_URL → LoginPage.loginApplication() →
 *     assert URL /dashboard\/index/ + Dashboard heading →
 *     context.storageState({ path }) writes the session JSON.
 *  6. Errors are wrapped with a clear "[Playwright startup]" message and
 *     rethrown so the run stops.
 *
 * CALL FLOW
 *  npm run test → playwright.config.ts loads (globalSetup registered line 48)
 *    → BEFORE any test file: globalSetup() runs here
 *    → session JSON ready at Utlity-Helpers/StorageStateAuth/
 *        orangehrm-auth-<env>.json
 *    → tests run; "chromium-authenticated" project injects that file via
 *      `storageState`, plain "chromium" project runs unauthenticated specs.
 *
 * CALLERS / CONSUMERS
 *  - Invoked by Playwright itself via `globalSetup` in playwright.config.ts.
 *  - Consumes: env.ts (ENVS.LOGIN_URL / DASHBOARD_URL — loaded earlier by
 *    loadEnvironment()), auth-helpers.ts, auth-storage-state.ts.
 *  - Produces: the storageState JSON consumed by the authenticated project
 *    and by auth-helpers login flows.
 * ──────────────────────────────────────────────────────────────────────────
 */
