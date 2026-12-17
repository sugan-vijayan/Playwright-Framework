import { BasePage } from "./basePage";

export class HomePage extends BasePage {

  private readonly dashboardHeading = this.Page.getByRole("heading", { name: "Dashboard"});

  async expectDashboard() {
    await this.expectTitle("OrangeHRM");
    await this.expectUrl(/dashboard\/index/);
    await this.expectVisible(this.dashboardHeading);
  }
}