import * as path from "node:path";
import {
  expect,
  type Page,
  type TestInfo,
} from "@playwright/test";
import users from "../TestData/multi-user-credentials.json";

const loginUrl      = "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login";
const dashboardUrl  = "https://opensource-demo.orangehrmlive.com/web/index.php/dashboard/index";
const authStatePath = path.resolve(__dirname,"./StorageStateAuth/orangehrm-auth.json");

/* users is a whole list from your JSON, 
you cannot use "typeof users" as the return type for a function - that will returns only one user. 
Adding [number] pulls out the shape of just one JSON entry: { id: string; password: string } */
type LoginUser = (typeof users)[number];  

export function getLoginUser(userId: string): LoginUser {
  let selectedUser: LoginUser | undefined;

   for (const user of users) {
    if (user.id === userId) {
      selectedUser = user;
      break;
    }
   }
    if (!selectedUser) {
    throw new Error(`No login data found for user ID: ${userId}`);
   }
    return selectedUser;
}

 export async function loginAs(page: Page, userId: string, testInfo?: TestInfo) {
  const user = getLoginUser(userId);
  if (testInfo) {
    testInfo.annotations.push({
      type: "login-user",
      description: `${user.role}: ${user.username}`,
    });
  }
  await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "Username" }).fill(user.username);
  await page.getByRole("textbox", { name: "Password" }).fill(user.password);
  await page.getByRole("button", { name: "Login" }).click();

  return user;
}

export async function ensureAuthenticated(page: Page,testInfo?: TestInfo): Promise<void> {
  const admin     = getLoginUser("admin");
  const returnUrl = page.url();
  await page.goto(dashboardUrl, { waitUntil: "domcontentloaded" });

  if (page.url().includes("/auth/login")) {
    await loginAs(page, admin.id);
    await expect(page).toHaveURL(/dashboard\/index/, { timeout: 30_000 });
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
    const isDashboardPage = returnUrl === dashboardUrl;

    if (!isLoginPage && !isDashboardPage) {
      shouldRestorePreviousPage = true;
    }
  }

  if (shouldRestorePreviousPage) {
    await page.goto(returnUrl, { waitUntil: "domcontentloaded" });
  }
}
