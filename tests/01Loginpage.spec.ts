import { test } from "../pages/customFixtures/fixtures";

const loginUrl =  "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login";

test.describe("OrangeHRM login page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
  });

  test("displays the login form and expected fields", async ({ pageObjects }) => {
    await pageObjects.loginPage.expectLoginForm();
  });

  test("logs in successfully with valid credentials",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.loginApplication(validCredentials.username, validCredentials.password);
      await pageObjects.homePage.expectDashboard();
    },
  );

  test("submits valid credentials when Enter is pressed",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterUsername(validCredentials.username);
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.submitLoginWithEnter();
      await pageObjects.homePage.expectDashboard();
    },
  );

  test("rejects an invalid password",async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidPassword;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

  test("rejects an invalid username", async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidUsername;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

  test("rejects both invalid credentials",async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidUsernameAndPassword;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

  test("shows required errors when both fields are empty",async ({ pageObjects }) => {
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(2);
    },
  );

  test("shows a required error when username is empty",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(1);
    },
  );

  test("shows a required error when password is empty",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterUsername(validCredentials.username);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(1);
    },
  );

  test("keeps the password masked by default",async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.expectPasswordMasked();
    },
  );

  test("opens the forgot password page and returns with Cancel",async ({ pageObjects }) => {
      await pageObjects.loginPage.openPasswordReset();
      await pageObjects.loginPage.expectPasswordResetPage();

      await pageObjects.loginPage.cancelPasswordReset();
      await pageObjects.loginPage.expectLoginPage();
    },
  );

  test("treats whitespace-only credentials as required fields",async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.whitespaceOnly;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(2);
    },
  );
});
