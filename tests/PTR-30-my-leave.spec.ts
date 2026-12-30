import { test } from "../pages/customFixtures/fixtures";

// Story PTR-30: Verify My Leave Page Navigation.
// The tests only read data, and never check the user's name because the demo site changes it.

// scenario: PTR-30 1.1
test("PTR-47 - should open the Leave module when Leave is clicked in the side menu", { tag: "@smoke" }, async ({ pageObjects }) => {
  // 1. Open the Dashboard
  await pageObjects.homePage.openDashboard();
  // 2. Click Leave in the left side menu
  await pageObjects.leavePage.openLeaveModule();
  // Expected: Leave List address, and the top bar with the My Leave tab
  await pageObjects.leavePage.expectLeaveModule();
});

// scenario: PTR-30 1.2
test("PTR-48 - should open My Leave when the My Leave tab is clicked", { tag: "@smoke" }, async ({ pageObjects }) => {
  // 1. Open the Dashboard
  await pageObjects.homePage.openDashboard();
  // 2. Click Leave in the left side menu
  await pageObjects.leavePage.openLeaveModule();
  // 3. Click My Leave in the top navigation bar
  await pageObjects.leavePage.openMyLeaveTab();
  // Expected: My Leave address and the My Leave List heading
  await pageObjects.leavePage.expectMyLeavePage();
});

// scenario: PTR-30 1.3
test("PTR-49 - should open My Leave when only the keyboard is used", { tag: "@regression" }, async ({ pageObjects }) => {
  // 1. Open the Dashboard
  await pageObjects.homePage.openDashboard();
  // 2. Move to Leave with the Tab key and press Enter
  await pageObjects.leavePage.openLeaveModuleWithKeyboard();
  await pageObjects.leavePage.expectLeaveModule();
  // 3. Move to My Leave with the Tab key and press Enter
  await pageObjects.leavePage.openMyLeaveTabWithKeyboard();
  // Expected: the My Leave page opens without the mouse
  await pageObjects.leavePage.expectMyLeavePage();
});

// scenario: PTR-30 1.4
test("PTR-50 - should keep My Leave open when the page is refreshed", { tag: "@regression" }, async ({ pageObjects }) => {
  // Precondition: My Leave is open and has finished loading
  await pageObjects.homePage.openDashboard();
  await pageObjects.leavePage.openMyLeaveFromMenuAndLoadRecords();
  await pageObjects.leavePage.expectMyLeavePage();
  await pageObjects.leavePage.expectResultsLoaded();
  // 1. Refresh the page
  await pageObjects.leavePage.refreshAndLoadRecords();
  // Expected: same address and heading
  await pageObjects.leavePage.expectMyLeavePage();
  // 2. Wait until loading is finished and a results header is visible
  await pageObjects.leavePage.expectResultsLoaded();
});

// scenario: PTR-30 2.1
test("PTR-51 - should show leave rows that agree with the results header when My Leave has loaded", { tag: "@smoke" }, async ({ pageObjects }, testInfo) => {
  // 1. Open My Leave from the Dashboard through Leave and My Leave
  await pageObjects.homePage.openDashboard();
  const recordCount = await pageObjects.leavePage.openMyLeaveFromMenuAndLoadRecords();
  await pageObjects.leavePage.expectMyLeavePage();
  // 2 to 4. Wait for loading to finish, then check the results header and the data rows
  const resultsHeader = await pageObjects.leavePage.expectRecordsShown(recordCount);
  // Record which state was shown, because one run proves only that state
  testInfo.annotations.push({ type: "results-state", description: resultsHeader });
});

// scenario: PTR-30 2.2
test("PTR-52 - should show No Records Found when the period has no leave", { tag: "@regression" }, async ({ pageObjects }) => {
  const fromDate = "2031-01-01";
  const toDate = "2031-01-31";

  // Precondition: My Leave is open and has finished loading
  await pageObjects.homePage.openDashboard();
  await pageObjects.leavePage.openMyLeaveFromMenuAndLoadRecords();
  await pageObjects.leavePage.expectMyLeavePage();
  await pageObjects.leavePage.expectResultsLoaded();
  // 1 to 3. Set the future range, click Search and wait for its answer
  await pageObjects.leavePage.searchByDateRange(fromDate, toDate);
  // Expected: the dates are kept, No Records Found, and zero leave rows
  await pageObjects.leavePage.expectDateRange(fromDate, toDate);
  await pageObjects.leavePage.expectRecordsShown(0);
});

// The group is needed only because this test starts logged out, unlike the others in this file.
test.describe("My Leave when logged out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  // scenario: PTR-30 3.1
  test("PTR-53 - should open the login page when a logged-out visitor opens the My Leave address", { tag: "@smoke" }, async ({ pageObjects }) => {
    // 1. Open the My Leave address directly
    await pageObjects.leavePage.openMyLeaveByAddress();
    // Expected: the login page, and no leave heading or rows
    await pageObjects.loginPage.expectLoginPage();
    await pageObjects.loginPage.expectLoginForm();
    await pageObjects.leavePage.expectMyLeaveNotShown();
  });
});
