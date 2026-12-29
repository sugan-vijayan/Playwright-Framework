import { BasePage } from "./00-basePage";

export class AdminPage extends BasePage {
  private readonly usernameFilter = this.Page.locator(
    "//*[text()='System Users']//ancestor::*[@class='oxd-table-filter']//child::*[text()='Username']",
  );
  private readonly filterToggleButton = this.Page.locator(
    ".oxd-table-filter-header button",
  );
  private readonly userRoleDropdown = this.Page.locator(
    "//label[text()='User Role']//ancestor::div[@class='oxd-grid-item oxd-grid-item--gutters']//child::div[@class='oxd-select-text-input']",
  );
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
