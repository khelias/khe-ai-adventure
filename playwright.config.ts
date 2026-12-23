import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5183'
const shouldStartServer = !process.env.PLAYWRIGHT_BASE_URL
// Its own ports, so a dev server that is running is not in the way.
const ROOMS_PORT = '3117'
const browserChannel = process.env.PLAYWRIGHT_BROWSER_CHANNEL

export default defineConfig({
  testDir: './tests',
  testIgnore: 'offline/**',
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  expect: {
    timeout: 7_500,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    ...(browserChannel ? { channel: browserChannel } : {}),
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: shouldStartServer
    ? [
        {
          command: 'node proxy/game/server.ts',
          env: { PORT: ROOMS_PORT },
          url: `http://127.0.0.1:${ROOMS_PORT}/healthz`,
        },
        {
          command: 'npm run dev -- --host 127.0.0.1 --port 5183 --strictPort',
          env: { ROOMS_PORT },
          url: baseURL,
        },
      ]
    : undefined,
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
      },
    },
  ],
})
