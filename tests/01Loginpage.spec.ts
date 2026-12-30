import { test } from "../pages/customFixtures/fixtures";
import ENVs from "../Utlity-Helpers/env";

/*
 * Login page tests. Each test starts logged out, with the login page open.
 */
test.describe("OrangeHRM login page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ENVs.LOGIN_URL, {
      waitUntil: "domcontentloaded",
    });
  });

  /*
   * Steps:
   *   1. Look at the login page.
   * Expected: The title is OrangeHRM, and the username, password and Login button are visible.
   */
  test("PTR-6 - displays the login form and expected fields", { tag: '@smoke' }, async ({ pageObjects }) => {
    await pageObjects.loginPage.expectLoginForm();
  });

  /*
   * Steps:
   *   1. Enter a valid username and password.
   *   2. Click Login.
   * Expected: The Dashboard opens.
   */
  test("PTR-7 - logs in successfully with valid credentials",{ tag: '@smoke' }, async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.loginApplication(validCredentials.username, validCredentials.password);
      await pageObjects.homePage.expectDashboard();
    },
  );

  /*
   * Steps:
   *   1. Enter a valid username and password.
   *   2. Press Enter in the password field.
   * Expected: The Dashboard opens.
   */
  test("PTR-8 - submits valid credentials when Enter is pressed",{ tag: '@smoke' }, async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterUsername(validCredentials.username);
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.submitLoginWithEnter();
      await pageObjects.homePage.expectDashboard();
    },
  );

  /*
   * Steps:
   *   1. Enter a valid username and a wrong password.
   *   2. Click Login.
   * Expected: "Invalid credentials" is shown, and the login page stays open.
   */
  test("PTR-9 - rejects an invalid password",{ tag: '@regression' }, async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidPassword;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

  /*
   * Steps:
   *   1. Enter a wrong username and a valid password.
   *   2. Click Login.
   * Expected: "Invalid credentials" is shown, and the login page stays open.
   */
  test("PTR-10 - rejects an invalid username", { tag: '@regression' }, async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidUsername;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

  /*
   * Steps:
   *   1. Enter a wrong username and a wrong password.
   *   2. Click Login.
   * Expected: "Invalid credentials" is shown, and the login page stays open.
   */
    test("PTR-11 - rejects both invalid credentials",{ tag: '@regression' }, async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.invalidUsernameAndPassword;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectLoginRejected();
    },
  );

  /*
   * Steps:
   *   1. Leave both fields empty.
   *   2. Click Login.
   * Expected: "Required" is shown for both fields.
   */
  test("PTR-12 - shows required errors when both fields are empty",{ tag: '@regression' }, async ({ pageObjects }) => {
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(2);
    },
  );

  /*
   * Steps:
   *   1. Leave the username empty and enter a valid password.
   *   2. Click Login.
   * Expected: "Required" is shown once.
   */
    test("PTR-13 - shows a required error when username is empty",{ tag: '@regression' }, async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(1);
    },
  );

  /*
   * Steps:
   *   1. Enter a valid username and leave the password empty.
   *   2. Click Login.
   * Expected: "Required" is shown once.
   */
    test("PTR-14 - shows a required error when password is empty",{ tag: '@regression' }, async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterUsername(validCredentials.username);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(1);
    },
  );

  /*
   * Steps:
   *   1. Enter a password.
   * Expected: The password is masked.
   */
  test("PTR-15 - keeps the password masked by default",{ tag: '@smoke' }, async ({ pageObjects, validCredentials }) => {
      await pageObjects.loginPage.enterPassword(validCredentials.password);
      await pageObjects.loginPage.expectPasswordMasked();
    },
  );

  /*
   * Steps:
   *   1. Click "Forgot your password?".
   *   2. Check that the Reset Password page opens.
   *   3. Click Cancel.
   * Expected: The login page opens again.
   */
  test("PTR-16 - opens the forgot password page and returns with Cancel",{ tag: '@smoke' }, async ({ pageObjects }) => {
      await pageObjects.loginPage.openPasswordReset();
      await pageObjects.loginPage.expectPasswordResetPage();

      await pageObjects.loginPage.cancelPasswordReset();
      await pageObjects.loginPage.expectLoginPage();
    },
  );

  /*
   * Steps:
   *   1. Enter only spaces as username and password.
   *   2. Click Login.
   * Expected: "Required" is shown for both fields.
   */
  test("PTR-17 - treats whitespace-only credentials as required fields",{ tag: '@regression' }, async ({ pageObjects, negativeLoginCases }) => {
      const credentials = negativeLoginCases.whitespaceOnly;
      await pageObjects.loginPage.enterUsername(credentials.username);
      await pageObjects.loginPage.enterPassword(credentials.password);
      await pageObjects.loginPage.submitLogin();
      await pageObjects.loginPage.expectRequiredErrors(2);
    },
  );
});
