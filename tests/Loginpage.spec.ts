import { expect, test } from "@playwright/test";

const loginUrl =
  "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login";

test.describe("OrangeHRM login page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
  });

  test("displays the login form and expected fields", async ({ page }) => {
    await expect(page).toHaveTitle("OrangeHRM");
    await expect(page.getByRole("textbox", { name: "Username" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Login" })).toBeVisible();
  });

  test("logs in successfully with valid credentials", async ({ page }) => {
    await page.getByRole("textbox", { name: "Username" }).fill("Admin");
    await page.getByRole("textbox", { name: "Password" }).fill("admin123");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page).toHaveTitle("OrangeHRM");
    await expect(page).toHaveURL(/dashboard\/index/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });

  test("submits valid credentials when Enter is pressed", async ({ page }) => {
    await page.getByRole("textbox", { name: "Username" }).fill("Admin");
    const password = page.getByRole("textbox", { name: "Password" });
    await password.fill("admin123");
    await password.press("Enter");
    await expect(page).toHaveURL(/dashboard\/index/);
  });

  test("rejects an invalid password", async ({ page }) => {
    await page.getByRole("textbox", { name: "Username" }).fill("Admin");
    await page.getByRole("textbox", { name: "Password" }).fill("wrongPassword");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page.getByText("Invalid credentials")).toBeVisible();
    await expect(page).toHaveURL(/auth\/login/);
  });

  test("rejects an invalid username", async ({ page }) => {
    await page.getByRole("textbox", { name: "Username" }).fill("InvalidUser");
    await page.getByRole("textbox", { name: "Password" }).fill("admin123");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page.getByText("Invalid credentials")).toBeVisible();
    await expect(page).toHaveURL(/auth\/login/);
  });

  test("rejects both invalid credentials", async ({ page }) => {
    await page.getByRole("textbox", { name: "Username" }).fill("InvalidUser");
    await page.getByRole("textbox", { name: "Password" }).fill("wrongPassword");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page.getByText("Invalid credentials")).toBeVisible();
  });

  test("shows required errors when both fields are empty", async ({ page }) => {
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page.getByText("Required").nth(0)).toBeVisible();
    await expect(page.getByText("Required").nth(1)).toBeVisible();
  });

  test("shows a required error when username is empty", async ({ page }) => {
    await page.getByRole("textbox", { name: "Password" }).fill("admin123");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page.getByText("Required")).toBeVisible();
  });

  test("shows a required error when password is empty", async ({ page }) => {
    await page.getByRole("textbox", { name: "Username" }).fill("Admin");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page.getByText("Required")).toBeVisible();
  });

  test("keeps the password masked by default", async ({ page }) => {
    const password = page.getByRole("textbox", { name: "Password" });
    await password.fill("admin123");

    await expect(password).toHaveAttribute("type", "password");
  });

  test("opens the forgot password page and returns with Cancel", async ({ page }) => {
    await page.getByText("Forgot your password?").click();

    await expect(page).toHaveURL(/auth\/requestPasswordResetCode/);
    await expect(
      page.getByRole("heading", { name: "Reset Password" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page).toHaveURL(/auth\/login/);
  });

  test("treats whitespace-only credentials as required fields", async ({ page }) => {
    await page.getByRole("textbox", { name: "Username" }).fill("   ");
    await page.getByRole("textbox", { name: "Password" }).fill("   ");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page.getByText("Required").nth(0)).toBeVisible();
    await expect(page.getByText("Required").nth(1)).toBeVisible();
  });
});
