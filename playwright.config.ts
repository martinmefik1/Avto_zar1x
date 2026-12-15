import { defineConfig } from '@playwright/test'

const endpoint = 'http://127.0.0.1:3123'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 1,
  use: {
    baseURL: endpoint,
    locale: 'ru-RU',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'node tests/local-server.mjs',
    env: {
      PORT: '3123',
      DATABASE_PATH: ':memory:',
      YOOKASSA_SHOP_ID: '',
      YOOKASSA_SECRET_KEY: '',
      APP_URL: '',
    },
    url: endpoint + '/api/session',
    reuseExistingServer: false,
  },
})
