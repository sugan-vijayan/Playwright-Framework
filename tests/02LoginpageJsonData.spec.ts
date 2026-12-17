import { test } from "../pages/customFixtures/fixtures";
import credentialsList from "../TestData/login-credentials.json";

if (credentialsList.length === 0) {
  throw new Error("No login credentials found in the JSON file");
}

const loginUrl = "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login";

test.describe("Login using JSON credentials", () => {

  test.beforeEach(async ({ page }) => {
    await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
  });

  for (const credentials of credentialsList) {
    test(`${credentials.id}: logs in using JSON credentials`,async ({ pageObjects }) => {
        await pageObjects.loginPage.loginApplication(credentials.username,credentials.password);
        await pageObjects.homePage.expectDashboard();
      },
    );
  }
});

/* Use this model we can login with all users input from that JSON file*/