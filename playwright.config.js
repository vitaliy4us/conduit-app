const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:4100',
    headless: true,
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node mock-api/server.js',
      port: 3001,
      reuseExistingServer: true,
    },
    {
      command: 'npm start',
      port: 4100,
      timeout: 60000,
      reuseExistingServer: true,
    },
  ],
});
