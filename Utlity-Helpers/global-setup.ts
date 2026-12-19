import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import * as path from "node:path";
import { chromium, expect } from "@playwright/test";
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
      await page.getByRole("textbox", { name: "Username" }).fill(admin.username);
      await page.getByRole("textbox", { name: "Password" }).fill(admin.password);
      await page.getByRole("button", { name: "Login" }).click();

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
