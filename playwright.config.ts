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

import * as path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { loadEnvironment } from './Utlity-Helpers/load-environment';
import { getAuthStorageStatePath } from './Utlity-Helpers/auth-storage-state';

const selectedEnvironment = loadEnvironment();
const authStatePath = getAuthStorageStatePath(selectedEnvironment);
/* 
// injecting Root certificate according to application users can use
//for this npm install ssl-root-cas
//don’t execute .addFile() with the empty dummy.crt; the library still tries to parse the file

require('ssl-root-cas')
.inject()
.addFile(__dirname + '/cert/dummy.crt')
.addFile(__dirname + '/cert/dummy copy.crt')
 */


/* 
This below line sets up automatic proxy configuration for all outgoing HTTP/HTTPS requests in your Node.js process — 
commonly needed in corporate networks that require a proxy to reach the internet 

// for this npm install global-agent
const { bootstrap } = require('global-agent');
bootstrap();
*/


/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({

  globalSetup: [
    path.resolve(__dirname, 'Utlity-Helpers/global-setup.ts')
    // ,path.resolve(__dirname, 'Utlity-Helpers/global-setup.ts') //can include multiple global setupfile, if any dependecies just declare that in an spcific order how want to execute

  ],

  // timeout: 120 * 1000,  // comment this out to use default timeout of 30 seconds for all actions

  // expect: { // comment this out to use default timeout of 5 seconds for assertions
  //   timeout: 120 * 1000
  // },


  testDir: './tests',
  /* Run tests in files in parallel */
  fullyParallel: true,

  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,

  /* Retry on CI only */
  // retries: process.env.CI ? 2 : 0, // old version
  retries: process.env.CI ? [
    { count: 1 }, // Retry any failure once
    { count: 3, condition: /Target crashed|worker process exited unexpectedly/ },
  ] : 0,
  retryStrategy: 'deferred',

  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 2 : undefined,

  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'test-results/report.json' }],
    ['junit', { outputFile: 'test-results/junit-results.xml' }],
  ],
  // reporter: 'html',
  // reporter: [['html', { open: 'always' }]],// =Report will open always once test execution completed
  // reporter: [['html', { open: 'on-failure' }]],// =Report will open only when test fails
  //{ open: 'never' } 
  // reporter: [['html'], ['allure-playwright']],


  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {

    permissions: [],// empty array = explicitly no permissions granted for native browser dialogbox
    navigationTimeout: 60*1000,
    // ignoreHTTPSErrors: true,//ignore HTTPS errors
    // browserName:"chromium",

    /* Base URL to use in actions like `await page.goto('')`. */
    // baseURL: 'http://localhost:3000',

    headless: true,
    //  actionTimeout: 120 * 1000  ,//120 seconds
    screenshot: 'only-on-failure',//screenshot: 'on', // screenshot: 'off',
    // video: 'on',
    video: 'retain-on-failure',//video: 'on', // video: 'off',  

    // For debugging purposes, you might want to change these temporarily:
    // screenshot: 'on',           // Capture screenshots for all tests
    // video: 'on',                // Record videos for all tests

    // For production/CI:
    // screenshot: 'only-on-failure',  // Current setting - good for debugging failures
    // video: 'retain-on-failure',     // Current setting - saves space by only keeping failed test videos




    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on',
  },
  // trace: 'retain-on-failure', // trace: 'on', // trace: 'off', //'on-first-retry'


  // navigationTimeout: 120 * 1000,// this is for navigation actions like page.goto()
  // actionTimeout: 120 * 1000,// this is for all actions like click, fill, etc.


  //******************************************************************************************************* */
  //If I dont want put skip login "storage state" in script level
  //instead I can Use it in cofig level as well it automatically apply for all testcases
  // storageState :'AuthStorageSate/SalesForceAuthStorage.json'
  //******************************************************************************************************* */


  // viewport: { width: 1920, height: 1080 },
  // viewport:null, // disable the deafult 1280x720
  // launchOptions:{
  //   args:['--start-maximized'],
  // },


  // // Add incognito mode for all browsers
  // launchOptions: {
  //   args: ['--incognito'],
  // },


  /* Screenshot:
  'off' - No screenshots
  'on' - Take screenshots for every test
  'only-on-failure' - Only when tests fail (current setting)
  'retain-on-failure' - Keep screenshots only for failed tests
  Video:
  'off' - No video recording
  'on' - Record video for every test
  'retain-on-failure' - Keep videos only for failed tests
  'on-first-retry' - Record video only on the first retry of a failed test */

  // },
  // expect: { timeout: 60 * 20 * 1000 }, // 20 minutes for assertions



  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      testIgnore: [
        '**/04LoginpageAuthStorage.spec.ts',
        '**/05AdminUserSearch.storageState.spec.ts'
        // '**/PTR-30-my-leave.spec.ts'
      ],
      use: {
        browserName: "chromium",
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
      testMatch: [
        '**/04LoginpageAuthStorage.spec.ts',
        '**/05AdminUserSearch.storageState.spec.ts'
        // '**/PTR-30-*.spec.ts'
      ],
      use: {
        browserName: 'chromium',
        // These tests start with the shared Admin session saved by global setup.
        storageState: authStatePath,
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
