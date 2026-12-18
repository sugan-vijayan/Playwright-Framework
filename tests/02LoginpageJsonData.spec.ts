import { test } from "../pages/customFixtures/fixtures";
import credentialsList from "../TestData/login-credentials.json";
import ENVs from "../Utlity-Helpers/env";
import { getLoginCredentialsFromEnvironment } from "../Utlity-Helpers/auth-helpers";

if (credentialsList.length === 0) {
  throw new Error("No login credentials found in the JSON file");
}

test.describe("Login using JSON credentials", () => {

  test.beforeEach(async ({ page }) => {
    await page.goto(ENVs.LOGIN_URL, {
      waitUntil: "domcontentloaded",
    });
  });

  for (const credentials of credentialsList) {
    test(`${credentials.id}: logs in using JSON credentials`,async ({ pageObjects }) => {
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

/* Use this model we can login with all users input from that JSON file*/