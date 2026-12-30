import { test } from "../pages/customFixtures/fixtures";

/*
 * Story PTR-30: Verify My Leave Page Navigation.
 * The tests only read data, and never check the user's name because the demo site changes it.
 * Keep each "// scenario" line directly above its test: the Xray script reads it.
 */

/*
 * Steps:
 *   1. Open the Dashboard.
 *   2. Click Leave in the left side menu.
 * Expected: Leave List address, and the top bar with the My Leave tab.
 */
// scenario: PTR-30 1.1
test("PTR-47 - should open the Leave module when Leave is clicked in the side menu", { tag: "@smoke" }, async ({ pageObjects }) => {
  await pageObjects.homePage.openDashboard();
  await pageObjects.leavePage.openLeaveModule();
  await pageObjects.leavePage.expectLeaveModule();
});

/*
 * Steps:
 *   1. Open the Dashboard.
 *   2. Click Leave in the left side menu.
 *   3. Click My Leave in the top navigation bar.
 * Expected: My Leave address and the My Leave List heading.
 */
// scenario: PTR-30 1.2
test("PTR-48 - should open My Leave when the My Leave tab is clicked", { tag: "@smoke" }, async ({ pageObjects }) => {
  await pageObjects.homePage.openDashboard();
  await pageObjects.leavePage.openLeaveModule();
  await pageObjects.leavePage.openMyLeaveTab();
  await pageObjects.leavePage.expectMyLeavePage();
});

/*
 * Steps:
 *   1. Open the Dashboard.
 *   2. Move to Leave with the Tab key and press Enter.
 *   3. Move to My Leave with the Tab key and press Enter.
 * Expected: The My Leave page opens without the mouse.
 */
// scenario: PTR-30 1.3
test("PTR-49 - should open My Leave when only the keyboard is used", { tag: "@regression" }, async ({ pageObjects }) => {
  await pageObjects.homePage.openDashboard();
  await pageObjects.leavePage.openLeaveModuleWithKeyboard();
  await pageObjects.leavePage.expectLeaveModule();
  await pageObjects.leavePage.openMyLeaveTabWithKeyboard();
  await pageObjects.leavePage.expectMyLeavePage();
});

/*
 * Precondition: My Leave is open and has finished loading.
 * Steps:
 *   1. Refresh the page.
 *   2. Wait until loading is finished.
 * Expected: Same address and heading, and a results header is visible.
 */
// scenario: PTR-30 1.4
test("PTR-50 - should keep My Leave open when the page is refreshed", { tag: "@regression" }, async ({ pageObjects }) => {
  await pageObjects.homePage.openDashboard();
  await pageObjects.leavePage.openMyLeaveFromMenuAndLoadRecords();
  await pageObjects.leavePage.expectMyLeavePage();
  await pageObjects.leavePage.expectResultsLoaded();
  await pageObjects.leavePage.refreshAndLoadRecords();
  await pageObjects.leavePage.expectMyLeavePage();
  await pageObjects.leavePage.expectResultsLoaded();
});

/*
 * Steps:
 *   1. Open My Leave from the Dashboard through Leave and My Leave.
 *   2. Wait for loading to finish.
 *   3. Check the results header.
 *   4. Check the data rows.
 * Expected: The results header and the rows agree with the number of records from the service.
 * Note: The shown state is recorded in the report, because one run proves only that state.
 */
// scenario: PTR-30 2.1
test("PTR-51 - should show leave rows that agree with the results header when My Leave has loaded", { tag: "@smoke" }, async ({ pageObjects }, testInfo) => {
  await pageObjects.homePage.openDashboard();
  const recordCount = await pageObjects.leavePage.openMyLeaveFromMenuAndLoadRecords();
  await pageObjects.leavePage.expectMyLeavePage();
  const resultsHeader = await pageObjects.leavePage.expectRecordsShown(recordCount);
  testInfo.annotations.push({ type: "results-state", description: resultsHeader });
});

/*
 * Precondition: My Leave is open and has finished loading.
 * Steps:
 *   1. Set a date range in the future.
 *   2. Click Search.
 *   3. Wait for the answer of the search.
 * Expected: The dates are kept, No Records Found is shown, and there are no leave rows.
 */
// scenario: PTR-30 2.2
test("PTR-52 - should show No Records Found when the period has no leave", { tag: "@regression" }, async ({ pageObjects }) => {
  const fromDate = "2031-01-01";
  const toDate = "2031-01-31";

  await pageObjects.homePage.openDashboard();
  await pageObjects.leavePage.openMyLeaveFromMenuAndLoadRecords();
  await pageObjects.leavePage.expectMyLeavePage();
  await pageObjects.leavePage.expectResultsLoaded();
  await pageObjects.leavePage.searchByDateRange(fromDate, toDate);
  await pageObjects.leavePage.expectDateRange(fromDate, toDate);
  await pageObjects.leavePage.expectRecordsShown(0);
});

/* The group is needed only because this test starts logged out, unlike the others in this file. */
test.describe("My Leave when logged out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  /*
   * Precondition: The visitor is logged out.
   * Steps:
   *   1. Open the My Leave address directly.
   * Expected: The login page, and no leave heading or rows.
   */
  // scenario: PTR-30 3.1
  test("PTR-53 - should open the login page when a logged-out visitor opens the My Leave address", { tag: "@smoke" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openMyLeaveByAddress();
    await pageObjects.loginPage.expectLoginPage();
    await pageObjects.loginPage.expectLoginForm();
    await pageObjects.leavePage.expectMyLeaveNotShown();
  });
});
