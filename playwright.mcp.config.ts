import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';
import { loadEnvironment } from './Utlity-Helpers/load-environment';
import { getAuthStorageStatePath } from './Utlity-Helpers/auth-storage-state';

const selectedEnvironment = loadEnvironment();
const authStatePath = getAuthStorageStatePath(selectedEnvironment);

export default defineConfig({
  ...baseConfig,
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        storageState: authStatePath,
        viewport: null,
        launchOptions: {
          args: ['--start-maximized'],
        },
      },
    },
  ],
});
