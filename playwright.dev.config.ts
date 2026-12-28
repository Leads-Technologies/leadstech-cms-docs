import {defineConfig} from '@playwright/test';
import config from './playwright.config.ts';
const baseURL = 'http://127.0.0.1:3279';

export default defineConfig({
  ...config,
  use:{...config.use,baseURL},
  webServer:{
    command:'npm run start -- --host 127.0.0.1 --port 3279 --no-open',
    url:baseURL, reuseExistingServer:false, timeout:120_000,
  },
});
