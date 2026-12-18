import { test } from "../pages/customFixtures/fixtures";
import { loadAdminUserSearchCsv } from "../Utlity-Helpers/csv-data-loader";

const adminUserSearchData = loadAdminUserSearchCsv();

test.describe("Admin user search using storage state", () => {
  test.beforeEach(async ({ pageObjects }) => {
    await pageObjects.homePage.openDashboard();
  });

  for (const searchData of adminUserSearchData) {
    test(`${searchData.id}: search Admin users by role and employee`,async ({ pageObjects }) => {
        await pageObjects.homePage.openAdminUsers();
        await pageObjects.adminPage.searchUsersByRoleAndEmployee(
          searchData.userRole,
          searchData.employeeName,
          searchData.employeeOption,
        );
      },
    );
  }
});
