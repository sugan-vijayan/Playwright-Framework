import { expect, test } from "@playwright/test";
import { ensureAuthenticated } from "./auth-helpers";

test.beforeEach(async ({ page }, testInfo) => {
  // Only authenticated-project tests should start with the saved Admin session.
  if (testInfo.project.name === "chromium-authenticated") {
    await ensureAuthenticated(page, testInfo);
  }
});

export { expect, test };
