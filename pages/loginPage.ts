import { BasePage } from "./basePage";

export class LoginPage extends BasePage {

  private readonly usernameInput         = this.Page.getByRole("textbox", {name: "Username"});
  private readonly passwordInput         = this.Page.getByRole("textbox", {name: "Password"});
  private readonly loginButtonLocator    = this.Page.getByRole("button", {name: "Login"});

  private readonly dashboardHeading      = this.Page.getByRole("heading", {name: "Dashboard"});
  private readonly invalidCredentialsMessage = this.Page.getByText("Invalid credentials");
  private readonly requiredMessages      = this.Page.getByText("Required");
  private readonly forgotPasswordLink    = this.Page.getByText("Forgot your password?");
  private readonly resetPasswordHeading  = this.Page.getByRole("heading", {name: "Reset Password"});
  private readonly cancelButton          = this.Page.getByRole("button", {name: "Cancel"});

  
  async loginApplication(): Promise<void> {
    await this.enterUsername("Admin");
    await this.enterPassword("admin123");
    await this.submitLogin();
  }

  async enterUsername(username: string): Promise<void> {
    await this.clearAndFill(this.usernameInput, username);
  }

  async enterPassword(password: string): Promise<void> {
    await this.clearAndFill(this.passwordInput, password);
  }

  async submitLogin(): Promise<void> {
    await this.click(this.loginButtonLocator);
  }

  async submitLoginWithEnter(): Promise<void> {
    await this.passwordInput.press("Enter");
  }

  async expectLoginForm(): Promise<void> {
    await this.expectTitle("OrangeHRM");
    await this.expectVisible(this.usernameInput);
    await this.expectVisible(this.passwordInput);
    await this.expectVisible(this.loginButtonLocator);
  }

  async expectDashboard(): Promise<void> {
    await this.expectTitle("OrangeHRM");
    await this.expectUrl(/dashboard\/index/);
    await this.expectVisible(this.dashboardHeading);
  }

  async expectLoginRejected(): Promise<void> {
    await this.expectVisible(this.invalidCredentialsMessage);
    await this.expectUrl(/auth\/login/);
  }

  async expectRequiredErrors(count: number): Promise<void> {
    await this.expectCount(this.requiredMessages, count);
  }

  async expectPasswordMasked(): Promise<void> {
    await this.expectAttribute(this.passwordInput, "type", "password");
  }

  async openPasswordReset(): Promise<void> {
    await this.click(this.forgotPasswordLink);
  }

  async expectPasswordResetPage(): Promise<void> {
    await this.expectUrl(/auth\/requestPasswordResetCode/);
    await this.expectVisible(this.resetPasswordHeading);
  }

  async cancelPasswordReset(): Promise<void> {
    await this.click(this.cancelButton);
  }

  async expectLoginPage(): Promise<void> {
    await this.expectUrl(/auth\/login/);
  }
}