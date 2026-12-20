import { test } from "../pages/customFixtures/fixtures";
import ENVs from "../Utlity-Helpers/env";

test.describe("OrangeHRM login page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ENVs.LOGIN_URL, {
      waitUntil: "domcontentloaded",
    });
  });

  test("PTR-6 - displays the login form and expected fields", async ({ pageObjects }) => {
    await pageObjects.loginPage.expectLoginForm();
  });

  test("PTR-7 - logs in successfully with valid credentials",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.loginApplication(validCredentials.username, validCredentials.password);
      await pageObjects.homePage.expectDashboard();
    },
  );

  test("PTR-8 - submits valid credentials when Enter is pressed",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterUsername(validCredentials.username);
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.submitLoginWithEnter();
      await pageObjects.homePage.expectDashboard();
    },
  );

  test("PTR-9 - rejects an invalid password",async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidPassword;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

  test("PTR-10 - rejects an invalid username", async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidUsername;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

    test("PTR-11 - rejects both invalid credentials",async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidUsernameAndPassword;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

  test("PTR-12 - shows required errors when both fields are empty",async ({ pageObjects }) => {
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(2);
    },
  );

    test("PTR-13 - shows a required error when username is empty",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(1);
    },
  );

    test("PTR-14 - shows a required error when password is empty",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterUsername(validCredentials.username);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(1);
    },
  );

  test("PTR-15 - keeps the password masked by default",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.expectPasswordMasked();
    },
  );

  test("PTR-16 - opens the forgot password page and returns with Cancel",async ({ pageObjects }) => {
      await pageObjects.loginPage.openPasswordReset();
      await pageObjects.loginPage.expectPasswordResetPage();

      await pageObjects.loginPage.cancelPasswordReset();
      await pageObjects.loginPage.expectLoginPage();
    },
  );

  test("PTR-17 - treats whitespace-only credentials as required fields",async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.whitespaceOnly;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(2);
    },
  );
});
