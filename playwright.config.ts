
//       /// <reference types="node" />
// The reference above makes TypeScript recognize Node globals used in this config.Remove the compilation  error in "process. lines"

/* or else above line is not added
then add one tsconfig.json file
add below lines in tsconfig.json file
{
  "compilerOptions": {
    "types": ["node"]
  }
}
*/

import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [['html',{ open: 'never' }]],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    // baseURL: 'http://localhost:3000',

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },

  /* Configure projects for major browsers */
  projects: [
  {
      name: 'auth-setup',
      testDir: './setup-auth',
      testMatch: '**/auth.setup.ts',
      use: {
        browserName: 'chromium',
      },
    },
  {
      name: 'chromium',
      testIgnore: '**/LoginpageAuthStorage.spec.ts',
      use: {
        browserName:"chromium",
        // channel: 'chrome', // Use installed Chrome instead of bundled Chromium
        viewport: null, // disable the deafult 1280x720
        // viewport: { width: 1280, height: 720 },
        launchOptions: {
          args: ['--start-maximized'],//, '--incognito'
        },
      },
    },
    {
      name: 'chromium-authenticated',
      testMatch: '**/LoginpageAuthStorage.spec.ts',
      dependencies: ['auth-setup'],
      use: {
        browserName: 'chromium',
        storageState: 'playwright/authastoragestate/orangehrm-auth.json',
        viewport: null,
        launchOptions: {
          args: ['--start-maximized'],
        },
      },
    },


    // {
    //   name: 'chromium',
    //   use: { ...devices['Desktop Chrome'] },
    // },

    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },

    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});
