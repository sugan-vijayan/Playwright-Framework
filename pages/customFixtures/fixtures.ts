import { expect, test as base } from "@playwright/test";
import { PageObjectsManager } from "../pageObjectsManager";

import loginCredentials from "../../TestData/login-credentials.json";
import negativeLoginData from "../../TestData/login-negative-test-data.json";


type LoginCredentials         = (typeof loginCredentials)[number];
type NegativeLoginCredentials = (typeof negativeLoginData)[number];

type NegativeLoginCases = {
  invalidPassword: NegativeLoginCredentials;
  invalidUsername: NegativeLoginCredentials;
  invalidUsernameAndPassword: NegativeLoginCredentials;
  whitespaceOnly: NegativeLoginCredentials;
};

type CustomFixtures = {
  pageObjects: PageObjectsManager;
  validCredentials: LoginCredentials;
  negativeLoginCases: NegativeLoginCases;
};

function getNegativeCredentials(id: string): NegativeLoginCredentials {
  const credentials = negativeLoginData.find((candidate) => {
    return candidate.id === id;
  });

  if (!credentials) {
    throw new Error(`Negative login test data with ID "${id}" is required`);
  }

  return credentials;
}

export const test = base.extend<CustomFixtures>({

    pageObjects: async ({ page }, use) => {
    const pageObjectsManager = new PageObjectsManager(page);
    await use(pageObjectsManager);
  },

  validCredentials: async ({}, use) => {
    const credentials = loginCredentials.find((candidate) => {
      return candidate.id === "TC001";
    });
    if (!credentials) {
      throw new Error("Login credentials with ID TC001 are required");
    }
    await use(credentials);
  },

  negativeLoginCases: async ({}, use) => {
    await use({
      invalidPassword: getNegativeCredentials("invalid-password"),
      invalidUsername: getNegativeCredentials("invalid-username"),
      invalidUsernameAndPassword: getNegativeCredentials("invalid-username-and-password"),
      whitespaceOnly: getNegativeCredentials("whitespace-only"),
    });
  },
});

export { expect };