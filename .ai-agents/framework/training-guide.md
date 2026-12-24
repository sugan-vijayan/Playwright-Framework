# AI Agent Training Guide - Framework Patterns

This guide provides the complete framework patterns that AI agents must follow when generating tests, creating page objects, or exploring applications.

## 📚 Study These Files First

Before generating any code, agents should study these files to understand the framework patterns:

1. **Test Structure Example**: `tests/01Loginpage.spec.ts`
2. **Page Object Pattern**: `pages/loginPage.ts`, `pages/homePage.ts`
3. **Fixture Usage**: `pages/customFixtures/fixtures.ts`
4. **Base Class**: `pages/00-basePage.ts`
5. **Page Object Manager**: `pages/pageObjectsManager.ts`
6. **New Page Object Example**: `pages/employeeDirectoryPage.ts`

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

  test("PTR-123 - test description", { tag: '@smoke' }, async ({ pageObjects }) => {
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
2. **Page Objects**: ALWAYS use `pageObjects` fixture, never raw `page` locators
3. **Navigation**: Use `ENVs.LOGIN_URL`, `ENVs.DASHBOARD_URL` from env.ts
4. **Tags**: Use `{ tag: '@smoke' }` or `{ tag: '@regression' }`
5. **Test Keys**: Include Jira key in test title: "PTR-123 - description"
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

1. Create the file under `pages/` and extend `BasePage`.
2. Keep locators private to the Page Object and expose meaningful public actions/assertions; tests should not contain locators.
3. Register the Page Object as a property in `pages/pageObjectsManager.ts` and construct it with the provided `Page`.
4. The existing `pageObjects` fixture constructs `PageObjectsManager`, so adding a page object to the manager normally requires no fixture change. Update `pages/customFixtures/fixtures.ts` only if a new test-data/setup fixture or a type change is actually needed.
5. Request the normal host permission for each file change, then run the project's type-check.

### Missing Page Object During Test Generation

The test-generator should reuse existing Page Objects, but it may create a missing one when the approved plan, exploration report, and browser provide enough evidence. Follow the steps above and register it in `PageObjectsManager`; keep every locator and page interaction in the Page Object. Add or change fixtures only when required by the framework design.

Page Object, manager, and fixture edits require their own normal host permission prompts; approval to write the spec does not cover them. The generated spec has a separate exact-file approval through `generator_write_test`. If the needed selector or behavior cannot be confirmed, do not guess or silently skip the scenario: return a structured `Status: Blocked` report. The workflow records a blocked generator report as **blocked** (not failed).

### Spec File Structure

- Follow the approved single-file or smoke/regression split selected by the workflow runner; place specs under `tests/`.
- Match the project examples: import `test` from `../pages/customFixtures/fixtures`, use `test.describe()` and scenario-level `test()` blocks, and keep navigation/environment handling consistent with existing specs.
- Use `pageObjects` fixture methods for all application interactions. Do not put Playwright locators in the spec.
- Include the approved plan/scenario references, required Jira-key title format, and scenario tags. Do not invent scenarios or claim completion while planned scenarios are missing.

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
- File: `.ai-agents/workflow/reports/<JIRA_KEY>-exploration.md`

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
- [ Including Jira key in test title: "PTR-123 - description"
- [ ] Using page object methods, not raw locators
- [ ] Writing output to file, not expecting copy/paste
