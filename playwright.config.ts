import { defineConfig, devices } from "@playwright/test";
import { isLoopbackHttpUrl } from "./tests/e2e/hermetic-policy";

// Smoke + E2E para o app-supletivo (Astro).
const PORT = Number(process.env.E2E_PORT ?? 3108);
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL ?? process.env.E2E_BASE_URL;
const baseURL = externalBaseURL ?? `http://127.0.0.1:${PORT}`;
// Port 1 is closed, so any call that reaches the backend fails fast.
const backendURL = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:1";

for (const name of ["PLAYWRIGHT_BASE_URL", "E2E_BASE_URL", "E2E_BACKEND_URL"]) {
  const value = process.env[name];
  if (value !== undefined && !isLoopbackHttpUrl(value)) {
    throw new Error(`${name} must be an http(s) URL on this machine, got ${value}.`);
  }
}
// A server started outside Playwright without `--var URL_BACKEND:...` uses the production API from wrangler.jsonc.
if (externalBaseURL && process.env.E2E_EXTERNAL_SERVER_IS_LOCAL !== "1") {
  throw new Error(
    `PLAYWRIGHT_BASE_URL/E2E_BASE_URL is set to ${externalBaseURL}. Start that server with ` +
      "`--var URL_BACKEND:http://127.0.0.1:1` and set E2E_EXTERNAL_SERVER_IS_LOCAL=1, or unset it so Playwright starts its own server.",
  );
}

const isWin = process.platform === "win32";
const wranglerCmd = isWin ? "cmd /c npx wrangler" : "npx wrangler";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: {
    timeout: 15_000,
  },
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    serviceWorkers: "block",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "warmup", testMatch: /warmup\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["warmup"],
      testMatch: /(smoke|redirects|auth-student|dock-navigation|issue-.*|.*-workflow)\.spec\.ts/,
    },
  ],
  webServer: externalBaseURL
    ? undefined
    : {
        command: `${wranglerCmd} dev dist/server/entry.mjs --assets dist/client --port ${PORT} --ip 127.0.0.1 -c wrangler.jsonc --var URL_BACKEND:${backendURL}`,
        env: {
          ...process.env,
          PORT: String(PORT),
          HOST: "127.0.0.1",
          HOSTNAME: "127.0.0.1",
          URL_BACKEND: backendURL,
        },
        url: baseURL,
        // Never reuse a server already on the port: it may have been started with the production URL_BACKEND.
        reuseExistingServer: false,
        timeout: 120_000,
      },
});
