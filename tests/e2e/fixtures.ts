import { test as base, expect } from "@playwright/test";

export * from "@playwright/test";

// Same body the app's /api proxy returns when the backend is unreachable.
const UNMOCKED_RESPONSE = {
  status: 502,
  json: { error: "backend_unavailable", message: "Serviço temporariamente indisponível. Tente novamente em instantes." },
};

/**
 * Keeps every browser request away from a real backend.
 * Calls to /api/v1 and /media that a test did not mock get a fixed 502 and fail the test.
 * Any request to the production API host is aborted and fails the test.
 */
export const test = base.extend<{ hermeticApi: void }>({
  hermeticApi: [
    async ({ context }, use) => {
      const unmocked: string[] = [];
      const production: string[] = [];

      await context.route(/^https?:\/\/api\.supletivo\.net\.br\//, (route) => {
        production.push(`${route.request().method()} ${route.request().url()}`);
        return route.abort("blockedbyclient");
      });
      await context.route(
        (url) => /^\/(api\/v1|media)\//.test(url.pathname) && url.hostname !== "api.supletivo.net.br",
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
