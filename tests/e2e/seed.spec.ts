import { test, expect } from "./fixtures";

test.describe("Ambiente Inicial", () => {
  test("seed app-supletivo", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toBeVisible();
  });
});
