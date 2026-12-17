import { test as base } from "@playwright/test";
import { LoginPage } from "../pages/loginPage";

const loginUrl =  "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login";

const test = base.extend<{ loginPage: LoginPage }>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
});

test.describe("OrangeHRM login page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
  });

  test("displays the login form and expected fields", async ({ loginPage }) => {
    await loginPage.expectLoginForm();
  });

  test("logs in successfully with valid credentials", async ({ loginPage }) => {
    await loginPage.loginApplication();
    await loginPage.expectDashboard();
  });

  test("submits valid credentials when Enter is pressed", async ({ loginPage }) => {
    await loginPage.enterUsername("Admin");
    await loginPage.enterPassword("admin123");
    await loginPage.submitLoginWithEnter();
    await loginPage.expectDashboard();
  });

  test("rejects an invalid password", async ({ loginPage }) => {
    await loginPage.enterUsername("Admin");
    await loginPage.enterPassword("wrongPassword");
    await loginPage.submitLogin();
    await loginPage.expectLoginRejected();
  });

  test("rejects an invalid username", async ({ loginPage }) => {
    await loginPage.enterUsername("InvalidUser");
    await loginPage.enterPassword("admin123");
    await loginPage.submitLogin();
    await loginPage.expectLoginRejected();
  });

  test("rejects both invalid credentials", async ({ loginPage }) => {
    await loginPage.enterUsername("InvalidUser");
    await loginPage.enterPassword("wrongPassword");
    await loginPage.submitLogin();
    await loginPage.expectLoginRejected();
  });

  test("shows required errors when both fields are empty",async ({ loginPage }) => {
      await loginPage.submitLogin();
      await loginPage.expectRequiredErrors(2);
    },
  );

  test("shows a required error when username is empty", async ({ loginPage }) => {
    await loginPage.enterPassword("admin123");
    await loginPage.submitLogin();
    await loginPage.expectRequiredErrors(1);
  });

  test("shows a required error when password is empty", async ({ loginPage }) => {
    await loginPage.enterUsername("Admin");
    await loginPage.submitLogin();
    await loginPage.expectRequiredErrors(1);
  });

  test("keeps the password masked by default", async ({ loginPage }) => {
    await loginPage.enterPassword("admin123");
    await loginPage.expectPasswordMasked();
  });

  test("opens the forgot password page and returns with Cancel",async ({ loginPage }) => {
      await loginPage.openPasswordReset();
      await loginPage.expectPasswordResetPage();

      await loginPage.cancelPasswordReset();
      await loginPage.expectLoginPage();
    },
  );

  test("treats whitespace-only credentials as required fields",async ({ loginPage }) => {
      await loginPage.enterUsername("   ");
      await loginPage.enterPassword("   ");
      await loginPage.submitLogin();
      await loginPage.expectRequiredErrors(2);
    },
  );
});
