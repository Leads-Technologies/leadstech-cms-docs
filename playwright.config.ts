import {defineConfig} from '@playwright/test';
import {basePath} from './tests/browser/paths';

const baseURL = 'http://127.0.0.1:3278' + basePath;
export default defineConfig({
  testDir:'tests/browser',
  workers:2,
  projects:[{name:'chromium',use:{browserName:'chromium'}},
    ...(process.env.DOCS_WEBKIT==='1'?[{name:'webkit',use:{browserName:'webkit' as const}}]:[])],
  timeout:process.env.CI ? 90_000 : 40_000,
  forbidOnly:!!process.env.CI,
  expect:{timeout:8_000},
  use:{baseURL, viewport:{width:1440,height:950}, trace:'retain-on-failure'},
  webServer:{
    command:'npm run serve -- --host 127.0.0.1 --port 3278 --no-open',
    url:baseURL, reuseExistingServer:false, timeout:60_000,
  },
});
