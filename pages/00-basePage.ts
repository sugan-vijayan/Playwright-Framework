import { expect, type Locator, type Page } from '@playwright/test';

export class BasePage { // Holds browser actions shared by all page objects.
  
  private page: Page; // Stores the Playwright page used by this object.

  constructor(page: Page) { // Receives the test's isolated browser page.
    this.page = page; // Saves it for navigation and locator operations.
  }

  public get Page(): Page { // Exposes the page to subclasses through a getter.
    return this.page;
  }

  async loadApplication(url: string): Promise<void> {
    try {
      await this.Page.goto(url);
    } catch (error) {
      throw new Error(`Failed to load the page, ${url}: ${error}`, { cause: error }); // Re-throws with the target URL for easier debugging.
    }
  }
  // Replaces input contents using either a selector or Locator.
  async clearAndFill(locator: Locator | string, data: string): Promise<void> {
    try {
      const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
      await target.clear();
      await target.fill(data);
    } catch (error) {
      throw new Error(`Error in clearAndFill for locator "${locator}": ${error}`, { cause: error });
    }
  }

  async click(locator: Locator | string): Promise<void> {
    try {
      const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
      await target.click()
    } catch (error) {
      throw new Error(`Error in click action for locator "${locator}": ${error}`, { cause: error });
    }
  }

  async getText(locator: Locator | string): Promise<string | null> {
    const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
    return target.textContent();
  }

  async getInnerText(locator: Locator | string): Promise<string> {
    const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
    return target.innerText();
  }

  async isVisible(locator: Locator | string): Promise<boolean> {
    const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
    return target.isVisible();
  }

  async waitForElement(locator: Locator | string): Promise<void> {
    const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
    await target.waitFor({ state: 'visible' });
  }

  async select(locator: Locator | string, value: string): Promise<void> {
    const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
    await target.selectOption(value);
  }



  async expectTitle(title: string): Promise<void> {
    await expect(this.Page).toHaveTitle(title);
  }

  async expectUrl(url: string | RegExp): Promise<void> {
    await expect(this.Page).toHaveURL(url);
  }

  async expectVisible(locator: Locator | string): Promise<void> {
    const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
    await expect(target).toBeVisible();
  }

  async expectAttribute(locator: Locator | string, name: string, value: string,): Promise<void> {
    const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
    await expect(target).toHaveAttribute(name, value);
  }

  async expectCount(locator: Locator | string, count: number): Promise<void> {
    const target = typeof locator === 'string' ? this.Page.locator(locator) : locator;
    await expect(target).toHaveCount(count);
  }

} 
