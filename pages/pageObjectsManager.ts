import type { Page } from "@playwright/test";
import { HomePage } from "./homePage";
import { LoginPage } from "./loginPage";

export class PageObjectsManager {
  readonly loginPage: LoginPage;
  readonly homePage: HomePage;

  constructor(page: Page) {
    this.loginPage = new LoginPage(page);
    this.homePage = new HomePage(page);
  }
}