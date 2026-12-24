import { test } from "../pages/customFixtures/fixtures";
import ENVs from "../Utlity-Helpers/env";

// spec: .ai-agents/workflow/plans/PTR-30-plan.md
// seed: tests/seed.spec.ts

test.describe("PTR-30 My Leave", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ENVs.DASHBOARD_URL, { waitUntil: "domcontentloaded" });
  });

  // scenario: 1.1
  test("PTR-30 [Scenario 1.1] - Navigate from Dashboard to Leave", { tag: "@smoke" }, async ({ pageObjects }) => {
    await pageObjects.homePage.expectDashboard();
    await pageObjects.leavePage.openLeaveModule();
  });

  // scenario: 1.2
  test("PTR-30 [Scenario 1.2] - Navigate from Leave to My Leave", { tag: "@smoke" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.expectMyLeaveListHeading();
  });

  // scenario: 1.3
  test("PTR-30 [Scenario 1.3] - Verify My Leave List heading", { tag: "@smoke" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.expectMyLeaveListHeading();
  });

  // scenario: 1.4
  test("PTR-30 [Scenario 1.4] - Verify Dashboard navigation using standard pointer flow", { tag: "@regression" }, async ({ pageObjects }) => {
    await pageObjects.homePage.expectDashboard();
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.expectMyLeaveListHeading();
  });

  // scenario: 2.1
  test("PTR-30 [Scenario 2.1] - Verify loaded results state when records exist", { tag: "@smoke" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.waitForResults();
    test.skip(await pageObjects.leavePage.isNoRecordsState(), "qaGe2 currently has a no-records branch, so the positive-record precondition is unavailable.");
    await pageObjects.leavePage.expectPositiveResults();
  });

  // scenario: 2.2
  test("PTR-30 [Scenario 2.2] - Verify loaded empty state when no records exist", { tag: "@smoke" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.waitForResults();
    test.skip(!(await pageObjects.leavePage.isNoRecordsState()), "qaGe2 currently has a positive-results branch, so the no-record precondition is unavailable.");
    await pageObjects.leavePage.expectNoRecordsResults();
  });

  // scenario: 2.3
  test("PTR-30 [Scenario 2.3] - Confirm dynamic branching does not assume a fixed count", { tag: "@regression" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.waitForResults();
    await pageObjects.leavePage.verifyDynamicResultsBranch();
  });

  // scenario: 3.1
  test("PTR-30 [Scenario 3.1] - Verify minimum positive record boundary", { tag: "@regression" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.waitForResults();
    test.skip(await pageObjects.leavePage.isNoRecordsState(), "qaGe2 currently has a no-records branch, so the positive-record boundary precondition is unavailable.");
    await pageObjects.leavePage.expectPositiveResults();
  });

  // scenario: 3.2
  test("PTR-30 [Scenario 3.2] - Verify no-record boundary", { tag: "@regression" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.waitForResults();
    test.skip(!(await pageObjects.leavePage.isNoRecordsState()), "qaGe2 currently has a positive-results branch, so the no-record boundary precondition is unavailable.");
    await pageObjects.leavePage.expectNoRecordsResults();
  });

  // scenario: 3.3
  test("PTR-30 [Scenario 3.3] - Reject loading timeout as an empty result", { tag: "@regression" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.waitForResults();
    await pageObjects.leavePage.verifyResults();
  });

  // scenario: 3.4
  test("PTR-30 [Scenario 3.4] - Verify default filters remain unchanged", { tag: "@regression" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.expectMyLeaveListHeading();
    const filtersFromFirstVisit = await pageObjects.leavePage.captureFilterState();
    await pageObjects.leavePage.waitForResults();
    await pageObjects.leavePage.expectFilterStateUnchanged(filtersFromFirstVisit);
    await pageObjects.leavePage.verifyResults();
  });

  // scenario: 3.5
  test("PTR-30 [Scenario 3.5] - Verify read-only behavior", { tag: "@smoke" }, async ({ pageObjects }) => {
    await pageObjects.leavePage.openLeaveModule();
    await pageObjects.leavePage.openMyLeaveList();
    await pageObjects.leavePage.expectMyLeaveListHeading();
    await pageObjects.leavePage.waitForResults();
    await pageObjects.leavePage.verifyResults();
  });
});
