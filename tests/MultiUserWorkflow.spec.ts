import { expect, test } from "@playwright/test";
import users from "../TestData/multi-user-credentials.json";
import { loginAs } from "../Utlity-Helpers/auth-helpers";

/*
 * Beginner-friendly version (same logic, plain loops) — kept for reference
 * while debugging. To switch: comment out the CHAIN VERSION below
 * (lines 41-54), then uncomment this block (remove the leading " * "
 * from each line and the /* *\/ markers). To switch back, do the reverse.
 * NOTE: line numbers may shift if code above is edited — the chain version
 * is the `selectedUserIds = (process.env.WORKFLOW_USERS ?? "")...` block.
 *
 * // WORKFLOW_USERS is a comma-separated list like "admin,employee".
 * // If it is not set, selectedUserIds stays empty and no tests are generated.
 * const selectedUserIds: string[] = [];
 * const workflowUsersEnv = process.env.WORKFLOW_USERS ?? "";
 * for (const rawId of workflowUsersEnv.split(",")) {
 *   const id = rawId.trim();
 *   if (id.length > 0) {
 *     selectedUserIds.push(id);
 *   }
 * }
 *
 * // Convert each selected ID into its full user record from the JSON file.
 * const selectedUsers: typeof users = [];
 * for (const id of selectedUserIds) {
 *   let user;
 *   for (const candidate of users) {
 *     if (candidate.id === id) {
 *       user = candidate;
 *       break;
 *     }
 *   }
 *   if (!user) {
 *     throw new Error(`Unknown user ID "${id}" in WORKFLOW_USERS.`);
 *   }
 *   selectedUsers.push(user);
 * }
 */

// WORKFLOW_USERS is a comma-separated list like "admin,employee".
// If it is not set, selectedUserIds stays empty and no tests are generated.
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
  test("SCE2 requires runtime user selection", { tag: "@sample" }, async () => {
    test.skip(true, "Run npm run multiuser:<environment> and select users at the prompt.");
  });
} else {
  for (const user of selectedUsers) {
    const expectedResult = user.expectedLogin ? "accepts" : "rejects";

    test(`SCE2: ${user.id} ${expectedResult} login for ${user.role}`, { tag: "@sample" }, async ({ page }, testInfo) => {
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

/*
 * ──────────────────────────────────────────────────────────────────────────
 * BULLETIN — How this spec works (SCE2: multi-user login workflow)
 * ──────────────────────────────────────────────────────────────────────────
 *
 * WHAT
 *  - Generates ONE Playwright test per selected user at COLLECTION time.
 *    Users are chosen at runtime — not hardcoded — so the same spec can
 *    run any subset of users from multi-user-credentials.json.
 *
 * WHY RUNTIME SELECTION
 *  - Credential-matrix testing: you pick which users to exercise via the
 *    WORKFLOW_USERS env var (set by `npm run multiuser:<env>` which prompts
 *    you to select users). Keeps secrets and user choice out of the spec.
 *
 * HOW — STEP BY STEP
 *  1. READ INPUT: process.env.WORKFLOW_USERS is a comma-separated string
 *     like "admin,employee". `?? ""` gives "" when unset so .split() is safe.
 *  2. PARSE IDS: .split(",") → .map(trim) → .filter(Boolean) produces a
 *     clean array of user IDs (no empty/whitespace entries).
 *     (Beginner-friendly loop version is kept in the comment block above.)
 *  3. RESOLVE USERS: each ID is looked up in multi-user-credentials.json
 *     via users.find(). Unknown ID → throw (fail fast at collection).
 *  4. GUARD CHECKS (still at collection time, before tests register):
 *     - duplicate IDs in WORKFLOW_USERS → throw
 *     - zero users selected → register ONE skipped test with instructions
 *       instead of silently running nothing
 *  5. GENERATE TESTS: for each user, test() is called inside a for loop —
 *     Playwright sees N separate tests, one per user.
 *     Test name shows accepts/rejects based on user.expectedLogin.
 *  6. INSIDE EACH TEST:
 *     - test.setTimeout(60_000) — login + assertions need more than default
 *     - if expectedLogin === false → push an "expected-rejection" annotation
 *       (report shows WHY this test expects failure)
 *     - loginAs(page, user.id, testInfo) performs the real UI login
 *       (credentials resolved from env vars by auth-helpers)
 *     - expectedLogin === true  → assert URL /dashboard\/index/ + "Dashboard"
 *       heading visible → PASS means login worked
 *     - expectedLogin === false → assert "Invalid credentials" text + still
 *       on /auth\/login → PASS means bad credentials were correctly rejected
 *
 * KEY CONCEPTS
 *  - /dashboard\/index/ and /auth\/login/ are REGEXES, not plain strings —
 *    toHaveURL() matches the page URL against the pattern. \/ is an escaped
 *    forward slash inside the /.../ literal.
 *  - !user.expectedLogin = logical NOT → true when expectedLogin is false.
 *  - testInfo.annotations appear in HTML/JUnit reports — used here to mark
 *    tests that intentionally expect rejection.
 *  - This spec uses base `test` + real loginAs() (not storageState) because
 *    it IS the login test — it must exercise the login UI for every user.
 *
 * RUN IT
 *  npm run multiuser:<environment>   → prompts for users, sets
 *  WORKFLOW_USERS, then runs this spec.
 *  Or manually: WORKFLOW_USERS=admin,employee npx playwright test MultiUserWorkflow
 * ──────────────────────────────────────────────────────────────────────────
 */
