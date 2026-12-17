import { readFileSync } from "node:fs";
import * as path from "node:path";
import { parse } from "csv-parse/sync";
import { expect, test } from "../Utlity-Helpers/auth-hooks";


interface AdminUserSearchData {
  id: string;
  userRole: string;
  employeeName: string;
  employeeOption: string;
}

const csvPath        = path.resolve(__dirname, "../TestData/admin-user-search.csv");
const searchDataList =  parse<AdminUserSearchData>(readFileSync(csvPath), {columns: true,skip_empty_lines: true, trim: true});

if (searchDataList.length === 0) {
  throw new Error(`No Admin user search data found in CSV file: ${csvPath}`);
}

for (const searchData of searchDataList) {
  test(`${searchData.id}: search Admin users by role and employee using storage state`, async ({ page}) => {
    await page.getByRole("link", { name: "Admin" }).click();
    await expect(page).toHaveURL(/admin\/viewSystemUsers/);
    const usernameFilter = page.locator(
      "//*[text()='System Users']//ancestor::*[@class='oxd-table-filter']//child::*[text()='Username']",
    );
    const usernameFilterVisible = await usernameFilter.isVisible({ timeout: 2000 });

    if (!usernameFilterVisible) {
      await page.locator(".oxd-table-filter-header button").click();
    }

    // Find the User Role dropdown by following its label to the matching control.
    const userRoleDropdown = page.locator(
      "//label[text()='User Role']//ancestor::div[@class='oxd-grid-item oxd-grid-item--gutters']//child::div[@class='oxd-select-text-input']",
    );
    await userRoleDropdown.click();
    await page.getByRole("option",  { name: searchData.userRole, exact: true }).click();
    await page.getByRole("textbox", { name: "Type for hints...", }).fill(searchData.employeeName);
    
    const employeeOption = page.getByRole("option", { name: searchData.employeeName, exact: true }).first();
    await expect(employeeOption).toBeVisible();
    await employeeOption.click();
    await page.getByRole("button", { name: "Search" }).click();

    // Keep only result rows that contain both the requested role and employee.
    const matchingRow = page.locator("//div[@class='oxd-table-card']//child::div")
      .filter({ has: page.getByRole("cell", { name: searchData.userRole, exact: true }) })
      .filter({ has: page.getByRole("cell", { name: searchData.employeeOption, exact: true }) });

    //  console.log( "sugan" + await matchingRow.allInnerTexts());

    await expect(matchingRow).toHaveCount(1);
    await expect(matchingRow).toBeVisible();
  });
}
