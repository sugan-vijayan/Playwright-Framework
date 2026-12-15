import { mkdir } from "node:fs/promises";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import credentialsList from "../TestData/login-credentials.json";

const loginUrl =
  "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login";
const authStateDirectory = path.resolve(
  __dirname,
  "../playwright/authastoragestate",
);
const authStatePath = path.join(authStateDirectory, "orangehrm-auth.json");
const credentials = credentialsList.find(({ id }) => id === "TC001");

if (!credentials) {
  throw new Error("Login credentials with ID TC001 are required for auth setup");
}

test("authenticate and save browser state", async ({ page }) => {
  await mkdir(authStateDirectory, { recursive: true });
  await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "Username" }).fill(credentials.username);
  await page.getByRole("textbox", { name: "Password" }).fill(credentials.password);
  await page.getByRole("button", { name: "Login" }).click();

  await expect(page).toHaveURL(/dashboard\/index/);
  await page.context().storageState({ path: authStatePath });
});
