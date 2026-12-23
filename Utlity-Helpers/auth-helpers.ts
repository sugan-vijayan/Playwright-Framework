import {
  expect,
  type Page,
  type TestInfo,
} from "@playwright/test";
import users from "../TestData/multi-user-credentials.json";
import { getAuthStorageStatePath } from "./auth-storage-state";
import ENVs from "./env";

type LoginUserDefinition = (typeof users)[number];
type LoginUser = Omit<
  LoginUserDefinition,
  "usernameEnvironmentVariable" | "passwordEnvironmentVariable"
> & {
  username: string;
  password: string;
};

const credentialEnvironmentPrefixes: Readonly<Record<string, string>> = {
  prod: "PROD",
  qaGe1: "QA_GE1",
  qaGe2: "QA_GE2",
  staging: "STAGING",
};

export function getLoginCredentialsFromEnvironment(
  usernameEnvironmentVariable: string,
  passwordEnvironmentVariable: string,
): { username: string; password: string } {
  const selectedEnvironment = process.env.test_env;
  const environmentPrefix = selectedEnvironment
    ? credentialEnvironmentPrefixes[selectedEnvironment]
    : undefined;

  if (!environmentPrefix) {
    throw new Error(
      `Set test_env to one of: ${Object.keys(credentialEnvironmentPrefixes).join(", ")}`,
    );
  }

  const usernameVariable = `${environmentPrefix}_${usernameEnvironmentVariable}`;
  const passwordVariable = `${environmentPrefix}_${passwordEnvironmentVariable}`;
  const username = process.env[usernameVariable];
  const password = process.env[passwordVariable];

  if (!username || !password) {
    throw new Error(
      `Set "${usernameVariable}" and "${passwordVariable}" ` +
        `in environment "${selectedEnvironment}"`,
    );
  }

  return {
    username,
    password,
  };
}

export function getLoginUser(userId: string): LoginUser {
  const selectedUser = users.find((user) => {
    return user.id === userId;
  });

  if (!selectedUser) {
    throw new Error(`No login data found for user ID: ${userId}`);
  }

  const loginCredentials = getLoginCredentialsFromEnvironment(
    selectedUser.usernameEnvironmentVariable,
    selectedUser.passwordEnvironmentVariable,
  );

  return {
    id: selectedUser.id,
    role: selectedUser.role,
    username: loginCredentials.username,
    password: loginCredentials.password,
    expectedLogin: selectedUser.expectedLogin,
  };
}

export async function loginAs(
  page: Page,
  userId: string,
  testInfo?: TestInfo,
) {
  const user = getLoginUser(userId);
  if (testInfo) {
    testInfo.annotations.push({
      type: "login-user",
      description: `${user.role}: ${user.username}`,
    });
  }
  await page.goto(ENVs.LOGIN_URL, {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("textbox", { name: "Username" }).fill(user.username);
  await page.getByRole("textbox", { name: "Password" }).fill(user.password);
  await page.getByRole("button", { name: "Login" }).click();

  return user;
}

export async function ensureAuthenticated(page: Page,testInfo?: TestInfo): Promise<void> {
  const admin     = getLoginUser("admin");
  const returnUrl = page.url();
  await page.goto(ENVs.DASHBOARD_URL, {
    waitUntil: "domcontentloaded",
  });

  if (page.url().includes("/auth/login")) {
    await loginAs(page, admin.id);
    await expect(page).toHaveURL(/dashboard\/index/, { timeout: 30_000 });
    const selectedEnvironment = process.env.test_env!;
    const authStatePath = getAuthStorageStatePath(selectedEnvironment);
    await page.context().storageState({ path: authStatePath });
  }

  if (testInfo) {
    testInfo.annotations.push({
      type: "login-user",
      description: `${admin.role}: ${admin.username}`,
    });
  }

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 30_000 });

  let shouldRestorePreviousPage = false;
  const isHttpUrl = returnUrl.startsWith("http://") || returnUrl.startsWith("https://");

  if (isHttpUrl) {
    const isLoginPage = returnUrl.includes("/auth/login");
    const isDashboardPage = returnUrl === ENVs.DASHBOARD_URL;

    if (!isLoginPage && !isDashboardPage) {
      shouldRestorePreviousPage = true;
    }
  }

  if (shouldRestorePreviousPage) {
    await page.goto(returnUrl, { waitUntil: "domcontentloaded" });
  }
}

/*
 * ──────────────────────────────────────────────────────────────────────────
 * BULLETIN — How this file works
 * ──────────────────────────────────────────────────────────────────────────
 *
 * WHAT
 *  - Authentication helper library: resolves credentials from environment
 *    variables, finds users in multi-user-credentials.json, performs UI
 *    login, and can guarantee an authenticated page/session.
 *  - Exports: getLoginCredentialsFromEnvironment, getLoginUser, loginAs,
 *    ensureAuthenticated.
 *
 * WHY
 *  - Secrets never live in code/CSV/JSON — multi-user-credentials.json only
 *    stores the NAMES of env vars (e.g. LOGIN_ADMIN_USERNAME). This file
 *    maps env → env-var prefix (PROD_, QA_GE1_, QA_GE2_, STAGING_) and reads
 *    the real values from process.env (loaded by load-environment.ts,
 *    secrets via .env.local). Same JSON works for every environment.
 *  - Credential prefixes use the environment selected by loadEnvironment(),
 *    which defaults to qaGe2 when no test_env is provided.
 *  - loginAs() is used by credential-matrix specs (MultiUserLogin,
 *    MultiUserWorkflow) which intentionally bypass storageState to test
 *    real logins per user.
 *  - ensureAuthenticated() is a fallback path (used only by the currently
 *    inactive auth-hooks.ts): opens Dashboard, re-logs in as admin if
 *    redirected to /auth/login, refreshes the storageState file, then
 *    navigates back to the page the test was on.
 *
 * HOW
 *  1. getLoginCredentialsFromEnvironment(userVar, passVar):
 *     prefix = credentialEnvironmentPrefixes[test_env] → e.g. QA_GE2
 *     reads process.env["QA_GE2_<userVar>"] / ["QA_GE2_<passVar>"]
 *     throws if test_env unknown or either value missing.
 *  2. getLoginUser(userId): finds user in multi-user-credentials.json by id,
 *     resolves credentials via step 1, returns LoginUser (id, role, username,
 *     password, expectedLogin). Unknown id → throw.
 *  3. loginAs(page, userId, testInfo?): getLoginUser → optional "login-user"
 *     annotation on the test → goto LOGIN_URL → fill Username/Password →
 *     click Login → returns the user object.
 *  4. ensureAuthenticated(page, testInfo?): remembers current URL → goto
 *     DASHBOARD_URL → if redirected to /auth/login: loginAs(admin), assert
 *     /dashboard\/index/, and REWRITE the env's storageState JSON so the
 *     session stays fresh → annotate → assert Dashboard heading → if the
 *     original URL was a real page (not login/dashboard), navigate back.
 *
 * CALL FLOW
 *  MultiUser*.spec.ts / 02,03 CSV-JSON specs / fixtures.ts
 *    → getLoginUser / getLoginCredentialsFromEnvironment / loginAs
 *  auth-hooks.ts (inactive) → ensureAuthenticated → loginAs →
 *    getAuthStorageStatePath → writes session JSON
 *  global-setup.ts → getLoginUser("admin") for its one-time login.
 *
 * CALLERS
 *  - tests/MultiUserLogin.spec.ts, tests/MultiUserWorkflow.spec.ts (loginAs)
 *  - tests/02LoginpageJsonData.spec.ts, tests/03LoginpageCsv.spec.ts
 *    (getLoginCredentialsFromEnvironment)
 *  - pages/customFixtures/fixtures.ts (getLoginUser — validCredentials fixture)
 *  - Utlity-Helpers/global-setup.ts (getLoginUser)
 *  - Utlity-Helpers/auth-hooks.ts (ensureAuthenticated — currently unused)
 * ──────────────────────────────────────────────────────────────────────────
 */
