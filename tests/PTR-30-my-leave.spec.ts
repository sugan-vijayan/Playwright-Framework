import { test } from "../pages/customFixtures/fixtures";
import ENVs from "../Utlity-Helpers/env";
import { getAuthStorageStatePath } from "../Utlity-Helpers/auth-storage-state";

// spec: .ai-agents/workflow/plans/PTR-30-plan.md
// seed: tests/seed.spec.ts

test.use({
  storageState: getAuthStorageStatePath(process.env.test_env ?? "qaGe2"),
});

test.describe("PTR-30 My Leave", () => {
  test.beforeEach(async ({ page }) => {
    // Start on the Dashboard with the pre-authenticated Admin session.
    await page.goto(ENVs.DASHBOARD_URL, { waitUntil: "domcontentloaded" });
  });

  // scenario: 1.3
  test(
    "PTR-30 [Scenario 1.3] - Verify direct Dashboard journey",
    { tag: "@smoke" },
    async ({ pageObjects }) => {
      // 1. Confirm the pre-authenticated session opened the Dashboard.
      await pageObjects.homePage.expectDashboard();

      // 2-3. Click Leave and verify the Leave route and top navigation.
      await pageObjects.leavePage.openLeaveModule();

      // 4. Click My Leave in the Leave top navigation.
      await pageObjects.leavePage.openMyLeaveList();

      // 5. Verify the My Leave List filter-card heading.
      await pageObjects.leavePage.expectMyLeaveListHeading();

      // 6. Wait for the spinner to disappear and a supported results header to appear.
      await pageObjects.leavePage.waitForResults();

      // 7. Assert the live results branch without modifying filters or leave data.
      await pageObjects.leavePage.verifyResults();
    },
  );

  // scenario: 2.2
  test(
    "PTR-30 [Scenario 2.2] - Verify default filter state remains unchanged",
    { tag: "@regression" },
    async ({ pageObjects }) => {
      // 1. Navigate from the Dashboard to My Leave using standard pointer navigation.
      await pageObjects.homePage.expectDashboard();
      await pageObjects.leavePage.openLeaveModule();
      await pageObjects.leavePage.openMyLeaveList();
      await pageObjects.leavePage.expectMyLeaveListHeading();

      // 2. Record displayed default filter values before results finish loading.
      const filtersBeforeResults =
        await pageObjects.leavePage.captureFilterState();

      // 3. Wait for the spinner to be hidden and a supported results header to appear.
      await pageObjects.leavePage.waitForResults();

      // 4. Verify all displayed filter values are unchanged after results load.
      await pageObjects.leavePage.expectFilterStateUnchanged(
        filtersBeforeResults,
      );

      // 5. Verify the live results branch without modifying leave records.
      await pageObjects.leavePage.verifyResults();
    },
  );

  // scenario: 4.1
  test(
    "PTR-30 [Scenario 4.1] - Repeat navigation without resetting filters or records",
    { tag: "@regression" },
    async ({ pageObjects }) => {
      // 1. Start from the Dashboard and navigate to My Leave using pointer navigation.
      await pageObjects.homePage.expectDashboard();
      await pageObjects.leavePage.openLeaveModule();
      await pageObjects.leavePage.openMyLeaveList();

      // 2. Verify the page and loaded results, then capture its default filters.
      await pageObjects.leavePage.expectMyLeaveListHeading();
      await pageObjects.leavePage.waitForResults();
      await pageObjects.leavePage.verifyResults();
      const filtersFromFirstVisit =
        await pageObjects.leavePage.captureFilterState();

      // 3. Return to the Dashboard using its visible side-navigation link.
      await pageObjects.leavePage.returnToDashboard();
      await pageObjects.homePage.expectDashboard();

      // 4. Repeat Dashboard-to-Leave-to-My-Leave pointer navigation.
      await pageObjects.leavePage.openLeaveModule();
      await pageObjects.leavePage.openMyLeaveList();

      // 5. Verify the second page load, unchanged filters, and valid live results.
      await pageObjects.leavePage.expectMyLeaveListHeading();
      await pageObjects.leavePage.waitForResults();
      await pageObjects.leavePage.expectFilterStateUnchanged(
        filtersFromFirstVisit,
      );
      await pageObjects.leavePage.verifyResults();
    },
  );
});
