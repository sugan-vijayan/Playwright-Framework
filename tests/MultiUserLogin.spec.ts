import { expect, test } from "@playwright/test";
import { loginAs } from "../Utlity-Helpers/auth-helpers";
import users from "../TestData/multi-user-credentials.json";

if (users.length === 0) {
  throw new Error("No multi-user credentials found in the JSON file");
}

for (const user of users) {
    //  const expectedResult = user.expectedLogin ? "accepts" : "rejects";
  let expectedResult: string;

  if (user.expectedLogin) {
    expectedResult = "accepts";
  } else {
    expectedResult = "rejects";
  }

  // Each JSON record registers a separate test case.
  test(`${user.id}: ${expectedResult} login for ${user.role}`, async ({ page }, testInfo) => {
    await loginAs(page, user.id, testInfo);

    if (user.expectedLogin) {
      await expect(page).toHaveURL(/dashboard\/index/, { timeout: 30_000 });
      await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 30_000 });
    } else {
      await expect(page.getByText("Invalid credentials")).toBeVisible({ timeout: 30_000 });
      await expect(page).toHaveURL(/auth\/login/);
    }
  });
}
