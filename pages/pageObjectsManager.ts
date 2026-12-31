import type { Page } from "@playwright/test";
import { AdminPage } from "./adminPage";
import { HomePage } from "./homePage";
import { LeavePage } from "./leavePage";
import { LoginPage } from "./loginPage";

export class PageObjectsManager {
  readonly adminPage: AdminPage;
  readonly loginPage: LoginPage;
  readonly homePage: HomePage;
  readonly leavePage: LeavePage;

  constructor(page: Page) {
    this.adminPage = new AdminPage(page);
    this.loginPage = new LoginPage(page);
    this.homePage = new HomePage(page);
    this.leavePage = new LeavePage(page);
  }
}