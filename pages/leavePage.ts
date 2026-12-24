import { expect } from "@playwright/test";
import { BasePage } from "./00-basePage";

type LeaveFilterState = {
  fromDate: string;
  toDate: string;
  status: string;
  leaveType: string;
};

export class LeavePage extends BasePage {
  private readonly sideNavigation = this.Page.getByRole("navigation", {name: "Sidepanel"});
  private readonly leaveNavigationLink = this.sideNavigation.getByRole("link", {name: "Leave"});
  private readonly dashboardNavigationLink = this.sideNavigation.getByRole("link", { name: "Dashboard" });
  private readonly topNavigation = this.Page.getByRole("navigation", {name: "Topbar Menu"});
  private readonly myLeaveLink = this.topNavigation.getByRole("link", {name: "My Leave"});
  private readonly myLeaveListHeading = this.Page.getByRole("heading", {name: "My Leave List"});
  private readonly loadingSpinner = this.Page.locator(".oxd-loading-spinner");
  private readonly recordsFoundHeader = this.Page.getByText( /^\(\d+\) Records? Found$/ );
  private readonly noRecordsFoundHeader = this.Page.locator("span.oxd-text--span")
    .getByText("No Records Found", { exact: true });
  private readonly resultsHeader = this.recordsFoundHeader.or(this.noRecordsFoundHeader);
  private readonly visibleDataRows = this.Page.locator(".oxd-table-body .oxd-table-row:visible");
  private readonly fromDateFilter = this.Page.locator(".oxd-form .oxd-input-group")
    .filter({ hasText: "From Date" })
    .locator("input");
  private readonly toDateFilter = this.Page.locator(".oxd-form .oxd-input-group")
    .filter({ hasText: "To Date" })
    .locator("input");
  private readonly statusFilter = this.Page.locator(".oxd-form .oxd-input-group")
    .filter({ hasText: "Show Leave with Status" })
    .locator(".oxd-select-text");
  private readonly leaveTypeFilter = this.Page.locator(".oxd-form .oxd-input-group")
    .filter({ hasText: "Leave Type" })
    .locator(".oxd-select-text");

  async openLeaveModule(): Promise<void> {
    await this.click(this.leaveNavigationLink);
    await this.expectUrl(/\/web\/index\.php\/leave\/viewLeaveList$/);
    await this.expectVisible(this.topNavigation);
  }

  async openMyLeaveList(): Promise<void> {
    await this.click(this.myLeaveLink);
    await this.expectUrl(/\/web\/index\.php\/leave\/viewMyLeaveList$/);
  }

  async returnToDashboard(): Promise<void> {
    await this.click(this.dashboardNavigationLink);
    await this.expectUrl(/\/web\/index\.php\/dashboard\/index$/);
  }

  async expectMyLeaveListHeading(): Promise<void> {
    await this.expectVisible(this.myLeaveListHeading);
  }

  async waitForResults(): Promise<void> {
    await expect(this.loadingSpinner).toBeHidden();
    await expect(this.resultsHeader).toBeVisible();
  }

  async verifyResults(): Promise<void> {
    if (await this.noRecordsFoundHeader.isVisible()) {
      await expect(this.visibleDataRows).toHaveCount(0);
      return;
    }

    await this.expectPositiveResults();
  }

  async verifyDynamicResultsBranch(): Promise<void> {
    await this.verifyResults();
  }

  async expectPositiveResults(): Promise<void> {
    const headerText = await this.recordsFoundHeader.innerText();
    const match = headerText.match(/^\((\d+)\) Records? Found$/);
    if (!match) {
      throw new Error(`Unexpected My Leave results header: "${headerText}"`);
    }

    expect(Number(match[1])).toBeGreaterThanOrEqual(1);
    await expect(this.visibleDataRows.first()).toBeVisible();
  }

  async expectNoRecordsResults(): Promise<void> {
    await expect(this.noRecordsFoundHeader).toBeVisible();
    await expect(this.visibleDataRows).toHaveCount(0);
  }

  async isNoRecordsState(): Promise<boolean> {
    return this.noRecordsFoundHeader.isVisible();
  }

  async captureFilterState(): Promise<LeaveFilterState> {
    await expect(this.fromDateFilter).toHaveValue(/\S/);
    await expect(this.toDateFilter).toHaveValue(/\S/);

    const [fromDate, toDate, status, leaveType] = await Promise.all([
      this.fromDateFilter.inputValue(),
      this.toDateFilter.inputValue(),
      this.statusFilter.innerText(),
      this.leaveTypeFilter.innerText(),
    ]);

    return {
      fromDate,
      toDate,
      status,
      leaveType,
    };
  }

  async expectFilterStateUnchanged(
    expectedState: LeaveFilterState,
  ): Promise<void> {
    expect(await this.captureFilterState()).toEqual(expectedState);
  }
}
