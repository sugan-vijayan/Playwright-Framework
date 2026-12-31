import { test } from "../pages/customFixtures/fixtures";

// No Xray Test exists for these yet, so the Xray upload leaves them out. Remove the annotation once they have keys.
test.describe("Authenticated dashboard", {
  tag: "@smoke",
  annotation: { type: "xray", description: "none" },
}, () => {
  // test.use({ storageState: "Utlity-Helpers/StorageStateAuth/orangehrm-auth.json" });

  test("opens the dashboard using saved authentication state", async ({ pageObjects }) => {
    await pageObjects.homePage.openDashboard();
    await pageObjects.homePage.expectDashboard();
  });

  test("remains authenticated after reloading the dashboard", async ({ pageObjects }) => {
    await pageObjects.homePage.openDashboard();
    await pageObjects.homePage.reload();
    await pageObjects.homePage.expectDashboard();
  });
});

/*
import { test } from "../pages/customFixtures/fixtures";
import { getAuthStorageStatePath } from "../Utlity-Helpers/auth-storage-state";

test("opens the dashboard using saved authentication state", async ({ pageObjects }) => {
  await pageObjects.homePage.openDashboard();
  await pageObjects.homePage.expectDashboard();
});

test.describe("Test with scoped authentication state", () => {
  // if you want use auth to specfic TC wrap the TC with describe block and add test.use
  // This storage state applies only to the test inside this describe block.

  test.use({
    storageState: getAuthStorageStatePath(process.env.test_env!),
  });

  test("remains authenticated after reloading the dashboard", async ({ pageObjects }) => {
    await pageObjects.homePage.openDashboard();
    await pageObjects.homePage.reload();
    await pageObjects.homePage.expectDashboard();
  });
});
*/
