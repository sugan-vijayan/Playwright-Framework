import { expect, test as base } from "@playwright/test";
import { PageObjectsManager } from "../pageObjectsManager";

import negativeLoginData from "../../TestData/login-negative-test-data.json";
import { getLoginUser } from "../../Utlity-Helpers/auth-helpers";


type LoginCredentials = {
  id: string;
  username: string;
  password: string;
};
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

  if (id === "invalid-password") {
    const adminCredentials = getLoginUser("admin");
    return {
      ...credentials,
      username: adminCredentials.username,
    };
  }

  if (id === "invalid-username") {
    const adminCredentials = getLoginUser("admin");
    return {
      ...credentials,
      password: adminCredentials.password,
    };
  }

  return credentials;
}

export const test = base.extend<CustomFixtures>({

    pageObjects: async ({ page }, use) => {
    const pageObjectsManager = new PageObjectsManager(page);
    await use(pageObjectsManager);
  },

  validCredentials: async ({}, use) => {
    const adminCredentials = getLoginUser("admin");
    const validCredentials: LoginCredentials = {
      id: "TC001",
      username: adminCredentials.username,
      password: adminCredentials.password,
    };

    await use(validCredentials);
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