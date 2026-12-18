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
