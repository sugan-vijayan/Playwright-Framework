import { BasePage } from "./00-basePage";
import ENVs from "../Utlity-Helpers/env";

export class HomePage extends BasePage {

  private readonly dashboardHeading = this.Page.getByRole("heading", { name: "Dashboard"});
  private readonly adminLink = this.Page.getByRole("link", { name: "Admin" });

  async openDashboard() {
    await this.Page.goto(ENVs.DASHBOARD_URL);
  }

  async reload() {
    await this.Page.reload();
  }

  async openAdminUsers() {
    await this.click(this.adminLink);
  }

  async expectDashboard() {
    await this.expectTitle("OrangeHRM");
    await this.expectUrl(/dashboard\/index/);
    await this.expectVisible(this.dashboardHeading);
  }
}