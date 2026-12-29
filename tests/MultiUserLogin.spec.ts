import { expect, test } from "@playwright/test";
import { loginAs } from "../Utlity-Helpers/auth-helpers";
import users from "../TestData/multi-user-credentials.json";

if (users.length === 0) {
  throw new Error("No multi-user credentials found in the JSON file");
}

for (const user of users) {
    //  const expectedResult = user.expectedLogin ? "accepts" : "rejects";
  let expectedResult: string;

  if (user.expectedLogin) {
    expectedResult = "accepts";
  } else {
    expectedResult = "rejects";
  }

  // Each JSON record registers a separate test case.
  // @sample: learning example, not run in CI.
  test(`${user.id}: ${expectedResult} login for ${user.role}`, { tag: "@sample" }, async ({ page }, testInfo) => {
    if (!user.expectedLogin) {
    /*   // test.fail(true, "This test is expected to fail");
    instead of using test.fail , we used descriptive annotation concept below   
    */
      testInfo.annotations.push({
        type: "expected-rejection",
        description: "Login should be rejected; the test passes when invalid credentials are shown.",
      });
    }

    await loginAs(page, user.id, testInfo);

    if (user.expectedLogin) {
      await expect(page).toHaveURL(/dashboard\/index/, { timeout: 30_000 });
      await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 30_000 });
    } else {
      await expect(page.getByText("Invalid credentials")).toBeVisible({ timeout: 30_000 });
      await expect(page).toHaveURL(/auth\/login/);
    }
  });
}

/*
 * ──────────────────────────────────────────────────────────────────────────
 * BULLETIN — How this spec works (SCE1: multi-user login matrix)
 * ──────────────────────────────────────────────────────────────────────────
 *
 * WHAT
 *  - Generates ONE Playwright test per user record in
 *    multi-user-credentials.json — ALL users, every run.
 *  - Unlike MultiUserWorkflow.spec.ts there is NO runtime selection:
 *    no WORKFLOW_USERS env var, no filtering. The JSON file IS the test list.
 *
 * WHY
 *  - Credential-matrix testing: every user in the JSON gets a real UI login
 *    attempt, proving both valid AND invalid credentials behave correctly.
 *  - Runs at COLLECTION time (top-level for loop + test() calls) — Playwright
 *    registers N tests before any browser opens. The async callback bodies
 *    run later in the RUN phase.
 *
 * HOW — STEP BY STEP
 *  1. GUARD: if the JSON has zero users → throw immediately (fail fast).
 *  2. LOOP: for each user record, build expectedResult = "accepts" or
 *     "rejects" from user.expectedLogin (plain if/else — beginner style).
 *  3. REGISTER: test(`${user.id}: ...`) creates one named test per user.
 *  4. INSIDE EACH TEST:
 *     - if expectedLogin === false (!user.expectedLogin): push an
 *       "expected-rejection" annotation onto testInfo — shows in HTML/JUnit
 *       reports WHY the test expects failure. (Comment notes test.fail()
 *       was considered but annotation was chosen instead — test.fail would
 *       mark the test as "failed as expected" rather than a clean pass.)
 *     - loginAs(page, user.id, testInfo) → real UI login; credentials come
 *       from env vars via auth-helpers (JSON only stores var NAMES).
 *     - expectedLogin === true  → assert /dashboard\/index/ URL + "Dashboard"
 *       heading → PASS = login accepted
 *     - expectedLogin === false → assert "Invalid credentials" text visible
 *       AND URL still matches /auth\/login → PASS = login correctly rejected
 *
 * KEY CONCEPTS
 *  - /dashboard\/index/ and /auth\/login/ are REGEX patterns — \/ is an
 *    escaped forward slash inside the /.../ literal.
 *  - !user.expectedLogin = logical NOT → true when expectedLogin is false.
 *  - expectedLogin comes from the JSON record — it declares what the CORRECT
 *    outcome is, so the test asserts that outcome either way.
 *  - Uses base `test` + real loginAs() (NOT storageState) because this spec
 *    IS the login test — it must exercise the login UI for every user.
 *
 * DIFFERENCE vs MultiUserWorkflow.spec.ts
 *  - This spec: ALL JSON users, every run, one test each.
 *  - Workflow spec: only users chosen via WORKFLOW_USERS env var.
 *  - Both share the same accept/reject assertion logic.
 * ──────────────────────────────────────────────────────────────────────────
 */