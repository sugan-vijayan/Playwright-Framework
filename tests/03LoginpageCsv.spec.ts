import { test } from "../pages/customFixtures/fixtures";
import { loadLoginCredentialsCsv } from "../Utlity-Helpers/csv-data-loader";
import ENVs from "../Utlity-Helpers/env";
import { getLoginCredentialsFromEnvironment } from "../Utlity-Helpers/auth-helpers";

const csvLoginCredentials = loadLoginCredentialsCsv();

test.describe("Login using CSV credentials", () => {

  test.beforeEach(async ({ page }) => {
    await page.goto(ENVs.LOGIN_URL, {
      waitUntil: "domcontentloaded",
    });
  });

  // Each CSV row becomes its own independent test.
  for (const credentials of csvLoginCredentials) {
    test(`${credentials.id}: logs in using CSV credentials`, async ({ pageObjects }) => {
        const loginCredentials = getLoginCredentialsFromEnvironment(
          credentials.usernameEnvironmentVariable,
          credentials.passwordEnvironmentVariable,
        );

        await pageObjects.loginPage.loginApplication(
          loginCredentials.username,
          loginCredentials.password,
        );
        await pageObjects.homePage.expectDashboard();
      },
    );
  }
});
