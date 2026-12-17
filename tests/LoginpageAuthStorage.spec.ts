import { expect, test } from "../Utlity-Helpers/auth-hooks";

const dashboardUrl =  "https://opensource-demo.orangehrmlive.com/web/index.php/dashboard/index";

test("opens the dashboard using saved authentication state", async ({ page }) => {
  await page.goto(dashboardUrl);

  await expect(page).toHaveTitle("OrangeHRM");
  await expect(page).toHaveURL(/dashboard\/index/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test.describe("Test with scoped authentication state", () => {
  // if you want use auth to specfic TC wrap the TC with describe block and add test.use
  // This storage state applies only to the test inside this describe block.
  test.use({ storageState: "Utlity-Helpers/StorageStateAuth/orangehrm-auth.json" });

  test("remains authenticated after reloading the dashboard", async ({ page }) => {
    await page.goto(dashboardUrl);
    await page.reload();

    await expect(page).toHaveURL(/dashboard\/index/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });
});
