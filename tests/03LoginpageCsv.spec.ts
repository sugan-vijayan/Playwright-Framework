import { test } from "../pages/customFixtures/fixtures";
import { loadLoginCredentialsCsv } from "../Utlity-Helpers/csv-data-loader";

const csvLoginCredentials = loadLoginCredentialsCsv();
const loginUrl = "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login";

test.describe("Login using CSV credentials", () => {

  test.beforeEach(async ({ page }) => {
    await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
  });

  // Each CSV row becomes its own independent test.
  for (const credentials of csvLoginCredentials) {
    test(`${credentials.id}: logs in using CSV credentials`, async ({ pageObjects }) => {
        await pageObjects.loginPage.loginApplication(credentials.username, credentials.password);
        await pageObjects.homePage.expectDashboard();
      },
    );
  }
});
