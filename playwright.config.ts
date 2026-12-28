import {defineConfig} from '@playwright/test';

const baseURL = 'http://127.0.0.1:3278';
export default defineConfig({
  testDir:'tests/browser',
  workers:2,
  timeout:40_000,
  expect:{timeout:8_000},
  use:{baseURL, viewport:{width:1440,height:950}, trace:'retain-on-failure'},
  webServer:{
    command:'npm run serve -- --host 127.0.0.1 --port 3278 --no-open',
    url:baseURL, reuseExistingServer:false, timeout:60_000,
  },
});
