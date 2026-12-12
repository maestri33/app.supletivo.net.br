import { test as base, expect } from "@playwright/test";
import { isAppBackendCall, isProductionApi } from "./hermetic-policy";

export * from "@playwright/test";

// The body the app's /api proxy returns when the backend is unreachable. Unmocked /media calls get it too.
const UNMOCKED_RESPONSE = {
  status: 502,
  json: { error: "backend_unavailable", message: "Serviço temporariamente indisponível. Tente novamente em instantes." },
};

/**
 * Runs in every test that uses the default browser context.
 * Calls to /api/v1 and /media on the app's origin that the test did not mock get a fixed 502 and fail the test.
 * Any request to the production API host fails the test, even when a page mock answers it.
 * When no mock answers it, it is aborted before it leaves the browser.
 */
export const test = base.extend<{ hermeticApi: void }>({
  hermeticApi: [
    async ({ context, baseURL }, use) => {
      const appOrigin = new URL(baseURL!).origin;
      const unmocked: string[] = [];
      const production: string[] = [];

      context.on("request", (request) => {
        if (isProductionApi(new URL(request.url()))) production.push(`${request.method()} ${request.url()}`);
      });
      await context.route(isProductionApi, (route) => route.abort("blockedbyclient"));
      await context.route(
        (url) => isAppBackendCall(url, appOrigin),
        (route) => {
          const url = new URL(route.request().url());
          unmocked.push(`${route.request().method()} ${url.pathname}`);
          return route.fulfill(UNMOCKED_RESPONSE);
        },
      );

      await use();

      expect(production, "requests to the production API").toEqual([]);
      expect([...new Set(unmocked)], "backend calls this test did not mock").toEqual([]);
    },
    { auto: true },
  ],
});
