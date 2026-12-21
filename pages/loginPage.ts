import { BasePage } from "./00-basePage";

export class LoginPage extends BasePage {

  private readonly usernameInput         = this.Page.getByRole("textbox", {name: "Username"});
  private readonly passwordInput         = this.Page.getByRole("textbox", {name: "Password"});
  private readonly loginButtonLocator    = this.Page.getByRole("button", {name: "Login"});

  private readonly invalidCredentialsMessage = this.Page.getByText("Invalid credentials");
  private readonly requiredMessages      = this.Page.getByText("Required");
  private readonly forgotPasswordLink    = this.Page.getByText("Forgot your password?");
  private readonly resetPasswordHeading  = this.Page.getByRole("heading", {name: "Reset Password"});
  private readonly cancelButton          = this.Page.getByRole("button", {name: "Cancel"});

  
  async loginApplication(username: string, password: string) {
    await this.enterUsername(username);
    await this.enterPassword(password);
    await this.submitLogin();
  }

  async enterUsername(username: string) {
    await this.clearAndFill(this.usernameInput, username);
  }

  async enterPassword(password: string) {
    await this.clearAndFill(this.passwordInput, password);
  }

  async submitLogin() {
    await this.click(this.loginButtonLocator);
  }

  async submitLoginWithEnter() {
    await this.passwordInput.press("Enter");
  }

  async expectLoginForm() {
    await this.expectTitle("OrangeHRM");
    await this.expectVisible(this.usernameInput);
    await this.expectVisible(this.passwordInput);
    await this.expectVisible(this.loginButtonLocator);
  }

  async expectLoginRejected() {
    await this.expectVisible(this.invalidCredentialsMessage);
    await this.expectUrl(/auth\/login/);
  }

  async expectRequiredErrors(count: number) {
    await this.expectCount(this.requiredMessages, count);
  }

  async expectPasswordMasked() {
    await this.expectAttribute(this.passwordInput, "type", "password");
  }

  async openPasswordReset() {
    await this.click(this.forgotPasswordLink);
  }

  async expectPasswordResetPage() {
    await this.expectUrl(/auth\/requestPasswordResetCode/);
    await this.expectVisible(this.resetPasswordHeading);
  }

  async cancelPasswordReset() {
    await this.click(this.cancelButton);
  }

  async expectLoginPage() {
    await this.expectUrl(/auth\/login/);
  }
}