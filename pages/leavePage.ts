import { expect, type Locator } from "@playwright/test";
import { BasePage } from "./00-basePage";
import ENVs from "../Utlity-Helpers/env";

const MY_LEAVE_PATH = "/web/index.php/leave/viewMyLeaveList";

export class LeavePage extends BasePage {

  private readonly leaveMenuLink   = this.Page.getByRole("link", { name: "Leave", exact: true });
  private readonly topBar          = this.Page.getByRole("navigation", { name: "Topbar Menu" });
  private readonly myLeaveTab      = this.topBar.getByRole("link", { name: "My Leave", exact: true });
  private readonly myLeaveHeading  = this.Page.locator(".oxd-table-filter").getByRole("heading", { name: "My Leave List", exact: true });

  private readonly filterToggle    = this.Page.locator(".oxd-table-filter-header button");
  private readonly fromDateInput   = this.filterField("From Date");
  private readonly toDateInput     = this.filterField("To Date");
  private readonly searchButton    = this.Page.getByRole("button", { name: "Search", exact: true });

  private readonly loadingSpinner  = this.Page.locator(".oxd-loading-spinner");
  // The page writes the plural with a space in front: " (5) Records Found".
  // Only the span: a pop-up message can show the same "No Records Found" text for a moment.
  private readonly resultsHeader   = this.Page.locator("span").filter({ hasText: /^\s*(\(\d+\) Records? Found|No Records Found)\s*$/ });
  // Data rows only: the title row has column headers, not cells.
  private readonly leaveRows       = this.Page.getByRole("row").filter({ has: this.Page.getByRole("cell") });

  async openLeaveModule() {
    await this.click(this.leaveMenuLink);
  }

  async openMyLeaveTab() {
    await this.click(this.myLeaveTab);
  }

  // The three methods below return the number of records in the leave service's answer.
  async openMyLeaveFromMenuAndLoadRecords(): Promise<number> {
    await this.openLeaveModule();
    await this.expectLeaveModule();
    return this.loadRecords(() => this.openMyLeaveTab());
  }

  async refreshAndLoadRecords(): Promise<number> {
    return this.loadRecords(async () => { await this.Page.reload(); });
  }

  async openMyLeaveByAddress() {
    await this.loadApplication(new URL(MY_LEAVE_PATH, ENVs.BASE_URL).toString());
  }

  async openLeaveModuleWithKeyboard() {
    await this.tabTo(this.leaveMenuLink);
    await this.Page.keyboard.press("Enter");
  }

  async openMyLeaveTabWithKeyboard() {
    await this.tabTo(this.myLeaveTab);
    await this.Page.keyboard.press("Enter");
  }

  // Dates are given as yyyy-mm-dd.
  async searchByDateRange(fromDate: string, toDate: string): Promise<number> {
    await this.openFilters();
    await this.enterDate(this.fromDateInput, fromDate);
    await this.enterDate(this.toDateInput, toDate);
    return this.loadRecords(() => this.click(this.searchButton), { fromDate, toDate });
  }

  async expectLeaveModule() {
    await this.expectUrl(/\/web\/index\.php\/leave\/viewLeaveList$/);
    await this.expectVisible(this.topBar);
    await this.expectVisible(this.myLeaveTab);
  }

  async expectMyLeavePage() {
    await this.expectUrl(/\/web\/index\.php\/leave\/viewMyLeaveList$/);
    await this.expectVisible(this.myLeaveHeading);
  }

  async expectMyLeaveNotShown() {
    await this.expectCount(this.myLeaveHeading, 0);
    await this.expectCount(this.leaveRows, 0);
  }

  async expectResultsLoaded() {
    await this.expectVisible(this.resultsHeader);
    await this.expectCount(this.loadingSpinner, 0);
  }

  // Leave data on the shared site changes, so the expected state comes from the service's answer, never a fixed number.
  // Returns the results header, to record which state was shown.
  async expectRecordsShown(recordCount: number): Promise<string> {
    if (recordCount === 0) {
      await expect(this.resultsHeader).toHaveText("No Records Found");
    } else {
      const singularOrPlural = recordCount === 1 ? "Records?" : "Records";
      await expect(this.resultsHeader).toHaveText(new RegExp(`^\\s*\\(${recordCount}\\) ${singularOrPlural} Found\\s*$`));
    }
    await this.expectResultsLoaded();

    if (recordCount === 0) {
      await this.expectCount(this.leaveRows, 0);
    } else {
      await this.expectVisible(this.leaveRows.first());
    }
    return (await this.getInnerText(this.resultsHeader)).trim();
  }

  async expectDateRange(fromDate: string, toDate: string) {
    await expect(this.fromDateInput).toHaveValue(await this.inSiteFormat(this.fromDateInput, fromDate));
    await expect(this.toDateInput).toHaveValue(await this.inSiteFormat(this.toDateInput, toDate));
  }

  // The page shows "No Records Found" before the leave service has answered, sometimes without a spinner.
  // So run the action, wait for the answer to the user's own leave request, and return its number of records.
  private async loadRecords(action: () => Promise<void>, expectedValues: Record<string, string> = {}): Promise<number> {
    const answer = this.Page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname.endsWith("/api/v2/leave/leave-requests")
        && Object.entries(expectedValues).every(([name, value]) => url.searchParams.get(name) === value);
    });
    await action();
    const response = await answer;
    expect(response.status(), "Status of the leave request").toBe(200);
    const body = await response.json() as { meta: { total: number } };
    expect(body.meta.total, "Number of records in the answer").toEqual(expect.any(Number));
    return body.meta.total;
  }

  // OrangeHRM does not link the label to its input, so getByLabel cannot find it.
  private filterField(label: string): Locator {
    return this.Page.locator(".oxd-input-group")
      .filter({ has: this.Page.getByText(label, { exact: true }) })
      .getByRole("textbox");
  }

  // On a smaller window the filters start closed. Call this only after the results have loaded.
  private async openFilters() {
    if (!(await this.isVisible(this.fromDateInput))) {
      await this.click(this.filterToggle);
    }
    await this.expectVisible(this.fromDateInput);
  }

  private async enterDate(input: Locator, date: string) {
    await this.clearAndFill(input, await this.inSiteFormat(input, date));
    await input.press("Tab"); // closes the calendar
  }

  // The demo site changes its date format (for example yyyy-dd-mm); the placeholder shows the current one.
  private async inSiteFormat(input: Locator, date: string): Promise<string> {
    const format = await input.getAttribute("placeholder");
    if (!format || !/yyyy/.test(format) || !/mm/.test(format) || !/dd/.test(format)) {
      throw new Error(`Unknown date format on the page: "${format}"`);
    }
    const [year = "", month = "", day = ""] = date.split("-");
    return format.replace("yyyy", year).replace("mm", month).replace("dd", day);
  }

  // Moves with the Tab key only, as a keyboard user does.
  private async tabTo(target: Locator) {
    await this.expectVisible(target);
    const maximumTabs = 40;
    for (let count = 0; count < maximumTabs; count++) {
      await this.Page.keyboard.press("Tab");
      if (await target.evaluate((element) => element === document.activeElement)) {
        return;
      }
    }
    throw new Error(`The Tab key did not reach ${target} in ${maximumTabs} presses`);
  }
}
