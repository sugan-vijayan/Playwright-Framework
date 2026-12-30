import { BasePage } from "./00-basePage";

export class AdminPage extends BasePage {
  private readonly usernameFilter = this.Page.locator(".oxd-table-filter").getByText(
    "Username",
    { exact: true },
  );
  private readonly filterToggleButton = this.Page.locator(
    ".oxd-table-filter-header button",
  );
  // OrangeHRM does not link the label to its dropdown, so getByLabel cannot find it.
  private readonly userRoleDropdown = this.Page.locator(".oxd-input-group")
    .filter({ has: this.Page.getByText("User Role", { exact: true }) })
    .locator(".oxd-select-text-input");
  private readonly employeeNameInput = this.Page.getByRole("textbox", {
    name: "Type for hints...",
  });
  private readonly searchButton = this.Page.getByRole("button", {
    name: "Search",
  });

  async searchUsersByRoleAndEmployee(
    userRole: string,
    employeeName: string,
  ) {
    // Wait for the filter panel first; on a slow page the check below would read "hidden" too early and close it.
    await this.expectVisible(this.filterToggleButton);
    const filtersAreVisible = await this.usernameFilter.isVisible();
    if (!filtersAreVisible) {
      await this.click(this.filterToggleButton);
    }

    await this.click(this.userRoleDropdown);
    await this.click(
      this.Page.getByRole("option", { name: userRole, exact: true }),
    );
    await this.clearAndFill(this.employeeNameInput, employeeName);

    const matchingEmployeeOption = this.Page.getByRole("option", {
      name: employeeName,
      exact: true,
    }).first();
    await this.expectVisible(matchingEmployeeOption);
    await this.click(matchingEmployeeOption);
    await this.click(this.searchButton);
  }

  async expectSingleMatchingUser(userRole: string, employeeOption: string) {
    const matchingRows = this.Page.locator(".oxd-table-card")
      .filter({
        has: this.Page.getByText(userRole, { exact: true }),
      })
      .filter({
        has: this.Page.getByText(employeeOption, { exact: true }),
      });

    await this.expectCount(matchingRows, 1);
    await this.expectVisible(matchingRows);
  }
}
