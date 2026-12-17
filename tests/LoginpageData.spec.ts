import { expect, test } from "@playwright/test";
import credentialsList from "../TestData/login-credentials.json";

if (credentialsList.length === 0) {
  throw new Error("No login credentials found in the JSON file");
}

// Each JSON row becomes its own independent test.
for (const credentials of credentialsList) {
  test(`${credentials.id}: logs in using JSON credentials`, async ({ page }) => {
    await page.goto(
      "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login",
      { waitUntil: "domcontentloaded" },
    );
    await page.getByRole("textbox", { name: "Username" }).fill(credentials.username);
    await page.getByRole("textbox", { name: "Password" }).fill(credentials.password);
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page).toHaveTitle("OrangeHRM");
    await expect(page).toHaveURL(/dashboard\/index/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });
}
