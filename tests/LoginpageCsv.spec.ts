import { readFileSync } from "node:fs";
import * as path from "node:path";
import { parse } from "csv-parse/sync";
import { expect, test } from "@playwright/test";

interface LoginCredentials {
  id: string;
  username: string;
  password: string;
}

const csvPath = path.resolve(__dirname, "../TestData/login-credentials.csv");
const credentialsList = parse<LoginCredentials>(readFileSync(csvPath), {
  columns: true,
  skip_empty_lines: true,
  trim: true,
});

if (credentialsList.length === 0) {
  throw new Error(`No login credentials found in CSV file: ${csvPath}`);
}

// Each CSV row becomes its own independent test.
for (const credentials of credentialsList) {
  test(`${credentials.id}: logs in using CSV credentials`, async ({ page }) => {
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
