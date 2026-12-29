# AI Agent Training Guide - Framework Patterns

This guide provides the complete framework patterns that AI agents must follow when generating tests, creating page objects, or exploring applications.

## 📚 Study These Files First

Before generating any code, agents should study these files to understand the framework patterns:

1. **Test Structure Example**: `tests/01Loginpage.spec.ts`
2. **Page Object Pattern**: `pages/loginPage.ts`, `pages/homePage.ts`
3. **Fixture Usage**: `pages/customFixtures/fixtures.ts`
4. **Base Class**: `pages/00-basePage.ts`
5. **Page Object Manager**: `pages/pageObjectsManager.ts`
6. **New Page Object Example**: `pages/leavePage.ts`

> Note: the employee-directory page, fixture and test data in the examples below are illustrative only. They do not exist in this repo. The real fixtures are `pageObjects`, `validCredentials` and `negativeLoginCases` (see `pages/customFixtures/fixtures.ts`).

---

## 🎯 Test Generation Pattern

### Correct Test Structure

```typescript
import { test } from "../pages/customFixtures/fixtures";
import ENVs from "../Utlity-Helpers/env";

test.describe("Feature Name", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ENVs.LOGIN_URL, {
      waitUntil: "domcontentloaded",
    });
  });

  test("<STORY_KEY> [Scenario 1.1] - should show the dashboard when a valid user logs in", { tag: '@smoke' }, async ({ pageObjects }) => {
    // Use page objects, NOT raw Playwright locators
    await pageObjects.loginPage.loginApplication(username, password);
    await pageObjects.homePage.expectDashboard();
  });
});
```

### INCORRECT Pattern (Do NOT do this)

```typescript
// ❌ WRONG: Importing from @playwright/test directly
import { test, expect } from '@playwright/test';

// ❌ WRONG: Using raw locators instead of page objects
test('some test', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole("textbox", {name: "Username"}).fill("admin");
  await page.getByRole("button", {name: "Login"}).click();
});
```

### Key Rules for Test Generation

1. **Import**: Always use `import { test } from "../pages/customFixtures/fixtures"`
2. **Page Objects**: UI tests ALWAYS use `pageObjects` fixture, never raw `page` locators. API tests use the `request` fixture instead (see the API Tests section in `.github/agents/04-playwright-test-generator.agent.md`)
3. **Navigation**: Use `ENVs.LOGIN_URL`, `ENVs.DASHBOARD_URL` from env.ts
4. **Tags**: Use `{ tag: '@smoke' }` or `{ tag: '@regression' }`
5. **Test Titles**: Use `<STORY_KEY> [Scenario <ID>] - should <behaviour> when <condition>`, for example "<STORY_KEY> [Scenario 1.1] - should show the dashboard when a valid user logs in". After Xray creates the test, the title becomes `<XRAY_KEY> - should <behaviour> when <condition>`, for example "PTR-45 - should show the dashboard when a valid user logs in". The story key is never fixed; it is given per run.
6. **Complete Scenario Coverage**: Automate EVERY scenario (`@smoke` and `@regression`) listed in `<JIRA_KEY>-plan.md`—never stop after generating a single scenario.


---

## 📄 Page Object Pattern

### Correct Page Object Structure

```typescript
import { BasePage } from "./00-basePage";

export class NewPage extends BasePage {
  // Private readonly locators
  private readonly elementButton = this.Page.getByRole("button", { name: "Button" });
  private readonly inputField = this.Page.getByRole("textbox", { name: "Field" });

  // Public methods that use BasePage helper methods
  async clickButton() {
    await this.click(this.elementButton);
  }

  async fillInput(value: string) {
    await this.clearAndFill(this.inputField, value);
  }

  async expectElementVisible() {
    await this.expectVisible(this.elementButton);
  }
}
```

### BasePage Helper Methods Available

- `clearAndFill(locator, value)` - Clear and fill input
- `click(locator)` - Click element
- `getText(locator)` - Get text content
- `getInnerText(locator)` - Get inner text
- `isVisible(locator)` - Check if visible
- `waitForElement(locator)` - Wait for element
- `select(locator, value)` - Select dropdown option
- `expectTitle(title)` - Assert page title
- `expectUrl(url)` - Assert URL
- `expectVisible(locator)` - Assert element visible
- `expectAttribute(locator, name, value)` - Assert attribute
- `expectCount(locator, count)` - Assert element count

### Adding New Page Object

1. Create file in `pages/` directory
2. Extend `BasePage`
3. Add to `PageObjectsManager` in `pages/pageObjectsManager.ts`
4. Add to fixtures if needed (in `pages/customFixtures/fixtures.ts`)

---

## 🔧 Fixture Pattern

### Custom Fixtures Structure

```typescript
import { expect, test as base } from "@playwright/test";
import { PageObjectsManager } from "../pageObjectsManager";

type CustomFixtures = {
  pageObjects: PageObjectsManager;
  validCredentials: LoginCredentials;
  negativeLoginCases: NegativeLoginCases;
  employeeDirectoryCases: EmployeeDirectoryCases;
};

export const test = base.extend<CustomFixtures>({
  pageObjects: async ({ page }, use) => {
    const pageObjectsManager = new PageObjectsManager(page);
    await use(pageObjectsManager);
  },

  validCredentials: async ({}, use) => {
    const credentials = { /* ... */ };
    await use(credentials);
  },

  // Add more fixtures as needed
});
```

### Using Fixtures in Tests

```typescript
test("some test", async ({ pageObjects, validCredentials }) => {
  await pageObjects.loginPage.loginApplication(
    validCredentials.username,
    validCredentials.password
  );
});
```

---

## 📋 Test Data Pattern

### Test Data File Location

Place test data in `TestData/` directory as JSON files.

### Example: `TestData/employee-directory-test-data.json`

```json
[
  {
    "id": "dept-001",
    "department": "Engineering",
    "description": "Engineering department for testing"
  },
  {
    "id": "dept-002",
    "department": "Sales",
    "description": "Sales department for testing"
  }
]
```

### Loading Test Data in Fixtures

```typescript
import employeeDirectoryData from "../../TestData/employee-directory-test-data.json";

employeeDirectoryCases: async ({}, use) => {
  await use({
    engineering: employeeDirectoryData.find(d => d.id === "dept-001")!,
    sales: employeeDirectoryData.find(d => d.id === "dept-002")!,
  });
},
```

---

## 🚫 Common Mistakes to Avoid

### Mistake 1: Using Raw Locators in Tests

❌ **Wrong**:
```typescript
await page.getByRole("button", {name: "Login"}).click();
```

✅ **Correct**:
```typescript
await pageObjects.loginPage.submitLogin();
```

### Mistake 2: Hardcoding URLs

❌ **Wrong**:
```typescript
await page.goto('https://qa2.orangehrmlive.com/web/index.php/auth/login');
```

✅ **Correct**:
```typescript
await page.goto(ENVs.LOGIN_URL, { waitUntil: "domcontentloaded" });
```

### Mistake 3: Importing from @playwright/test

❌ **Wrong**:
```typescript
import { test, expect } from '@playwright/test';
```

✅ **Correct**:
```typescript
import { test } from "../pages/customFixtures/fixtures";
```

### Mistake 4: Using waitForTimeout

❌ **Wrong**:
```typescript
await page.waitForTimeout(5000);
```

✅ **Correct**:
```typescript
await page.waitForSelector('.element', { state: 'visible' });
// Or use auto-waiting with expect
await expect(element).toBeVisible();
```

### Mistake 5: Hardcoding Credentials

❌ **Wrong**:
```typescript
await pageObjects.loginPage.loginApplication("admin", "admin123");
```

✅ **Correct**:
```typescript
await pageObjects.loginPage.loginApplication(
  validCredentials.username,
  validCredentials.password
);
```

---

## 📝 File-Based Communication

Agents should write output to files instead of requiring copy/paste:

### Analyzer Output
- File: `.ai-agents/workflow/reports/<JIRA_KEY>-analyzer.md`

### Test Plan Output
- File: `.ai-agents/workflow/plans/<JIRA_KEY>-plan.md`

### Exploration Output
- File: `.ai-agents/workflow/reports/<JIRA_KEY>-exploration.md` (required name, read by `orchestrator.js`)

### Generator Output
- File: `.ai-agents/workflow/reports/<JIRA_KEY>-generator.md`
- Tests: `tests/<filename>.spec.ts`

### Xray Output
- File: `.ai-agents/workflow/reports/<JIRA_KEY>-xray.md`

---

## 🎓 Quick Reference

| What to Do | How to Do It |
|------------|--------------|
| Import test | `import { test } from "../pages/customFixtures/fixtures"` |
| Use page objects | `async ({ pageObjects }) => { ... }` |
| Access page | `pageObjects.loginPage`, `pageObjects.homePage`, etc. |
| Navigate | `await page.goto(ENVs.LOGIN_URL, { waitUntil: "domcontentloaded" })` |
| Add tag | `{ tag: '@smoke' }` or `{ tag: '@regression' }` |
| Create page object | Extend BasePage, add to PageObjectsManager |
| Use test data | Load from TestData/, add to fixtures |
| Write output | To `.ai-agents/workflow/reports/` or `.ai-agents/workflow/plans/` |

---

## ✅ Checklist Before Generating Code

- [ ] Studied `tests/01Loginpage.spec.ts` for test structure
- [ ] Studied `pages/loginPage.ts` for page object pattern
- [ ] Studied `pages/customFixtures/fixtures.ts` for fixture usage
- [ ] Using `import { test } from "../pages/customFixtures/fixtures"`
- [ ] Using `pageObjects` fixture, not raw `page`
- [ ] Using `ENVs.LOGIN_URL` or similar, not hardcoded URLs
- [ ] Using `{ tag: '@smoke' }` or `{ tag: '@regression' }`
- [ ] Using the title format `<STORY_KEY> [Scenario <ID>] - should <behaviour> when <condition>`
- [ ] Using page object methods, not raw locators
- [ ] Writing output to file, not expecting copy/paste
