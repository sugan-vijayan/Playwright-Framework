import { expect, test } from "@playwright/test";
import users from "../TestData/multi-user-credentials.json";
import { loginAs } from "../Utlity-Helpers/auth-helpers";

const selectedUserIds = (process.env.WORKFLOW_USERS ?? "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

const selectedUsers = selectedUserIds.map((id) => {
  const user = users.find((candidate) => candidate.id === id);
  if (!user) {
    throw new Error(`Unknown user ID "${id}" in WORKFLOW_USERS.`);
  }
  return user;
});

if (new Set(selectedUserIds).size !== selectedUserIds.length) {
  throw new Error("WORKFLOW_USERS cannot contain duplicate user IDs.");
}

if (selectedUsers.length === 0) {
  test("SCE2 requires runtime user selection", async () => {
    test.skip(true, "Run npm run multiuser:<environment> and select users at the prompt.");
  });
} else {
  for (const user of selectedUsers) {
    const expectedResult = user.expectedLogin ? "accepts" : "rejects";

    test(`SCE2: ${user.id} ${expectedResult} login for ${user.role}`, async ({ page }, testInfo) => {
      test.setTimeout(60_000);
      if (!user.expectedLogin) {
        testInfo.annotations.push({
          type: "expected-rejection",
          description: "Login should be rejected; the test passes when invalid credentials are shown.",
        });
      }

      await loginAs(page, user.id, testInfo);
      if (user.expectedLogin) {
        await expect(page).toHaveURL(/dashboard\/index/, { timeout: 30_000 });
        await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({
          timeout: 30_000,
        });
      } else {
        await expect(page.getByText("Invalid credentials")).toBeVisible({ timeout: 30_000 });
        await expect(page).toHaveURL(/auth\/login/);
      }
    });
  }
}
