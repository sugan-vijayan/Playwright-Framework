import { test } from "../pages/customFixtures/fixtures";
import { loadAdminUserSearchCsv } from "../Utlity-Helpers/csv-data-loader";

const adminUserSearchData = loadAdminUserSearchCsv();

// No Xray Test exists for these yet, so the Xray upload leaves them out. Remove the annotation once they have keys.
test.describe("Admin user search using storage state", {
  tag: "@regression",
  annotation: { type: "xray", description: "none" },
}, () => {
  test.beforeEach(async ({ pageObjects }) => {
    await pageObjects.homePage.openDashboard();
  });

  for (const searchData of adminUserSearchData) {
    test(`${searchData.id}: search Admin users by role and employee`,async ({ pageObjects }) => {
        await pageObjects.homePage.openAdminUsers();
        await pageObjects.adminPage.searchUsersByRoleAndEmployee(
          searchData.userRole,
          searchData.employeeName,
        );
        await pageObjects.adminPage.expectSingleMatchingUser(
          searchData.userRole,
          searchData.employeeOption,
        );
      },
    );
  }
});

/*
 * ──────────────────────────────────────────────────────────────────────────
 * BULLETIN — How this spec works (Admin user search via storageState)
 * ──────────────────────────────────────────────────────────────────────────
 *
 * WHAT
 *  - Data-driven spec: generates ONE test per row of admin-user-search.csv.
 *  - "storageState" in the filename = this spec runs ONLY in the
 *    "chromium-authenticated" Playwright project, which injects the saved
 *    login session (see playwright.config.ts testMatch + storageState).
 *    No login code here — the session is already authenticated.
 *
 * WHY
 *  - CSV-driven: adding a search case = adding a CSV row, zero code change.
 *  - Page Object Model: all UI interaction lives in pageObjects.homePage /
 *    adminPage (fixtures.ts), keeping the spec readable and reusable.
 *  - beforeEach opens the Dashboard before EVERY generated test, so each
 *    test starts from a known page regardless of execution order.
 *
 * HOW — STEP BY STEP
 *  1. COLLECTION TIME (top level, before tests run):
 *     loadAdminUserSearchCsv() reads ../TestData/admin-user-search.csv,
 *     validates headers (id, userRole, employeeName, employeeOption) and
 *     non-empty cells, returns AdminUserSearchData[]. Any CSV problem →
 *     throw before a single test registers.
 *  2. test.describe groups all generated tests under one report section.
 *  3. test.beforeEach: pageObjects.homePage.openDashboard() — navigates to
 *     the dashboard using the injected storageState session.
 *  4. LOOP: for each CSV row, test(`${id}: search Admin users...`) registers
 *     one test named after the CSV id.
 *  5. INSIDE EACH TEST (RUN phase):
 *     - homePage.openAdminUsers() → navigates to the Admin user list
 *     - adminPage.searchUsersByRoleAndEmployee(userRole, employeeName,
 *       employeeOption) → fills the search form and submits with that row's
 *       data
 *     (Assertions live inside the page object methods, not in this spec.)
 *
 * KEY CONCEPTS
 *  - pageObjects fixture comes from pages/customFixtures/fixtures.ts — it
 *    wires together page objects so specs never touch selectors directly.
 *  - for...of loop calling test() at collection time = N tests from N rows.
 *  - This file is testIgnore'd in the plain "chromium" project and
 *    testMatch'd ONLY in "chromium-authenticated" — it cannot run without
 *    the session file produced by global-setup.ts.
 * ──────────────────────────────────────────────────────────────────────────
 */
