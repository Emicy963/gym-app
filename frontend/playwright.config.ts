import { defineConfig, devices } from '@playwright/test'

const PYTHON = process.platform === 'win32' ? '.venv\\Scripts\\python' : '.venv/bin/python'

/** Como em produção: o Django serve a app compilada. `testserver` cria uma base de dados só para isto. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 300_000,
  expect: { timeout: 60_000 },
  workers: 1,
  globalSetup: './e2e/seed.ts',
  use: {
    ...devices['Pixel 7'],
    channel: 'chrome',
    baseURL: 'http://127.0.0.1:8001',
    locale: 'pt-PT',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `${PYTHON} manage.py testserver ../frontend/e2e/empty.json --noinput --addrport 127.0.0.1:8001`,
    cwd: '../backend',
    env: { DATABASE_URL: 'postgresql://gym:gym@127.0.0.1:5433/gym_e2e', EMAIL_FILE_PATH: '../frontend/test-results/emails' },
    url: 'http://127.0.0.1:8001/api/v1/auth/csrf/',
    timeout: 300_000,
  },
})
