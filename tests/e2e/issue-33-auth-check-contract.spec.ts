import { test, expect, type Page } from "@playwright/test";

/**
 * Issue #33: `POST /v1/auth/check` answers with `exists` (not `found`/`roles`/`external_id`).
 * All phone numbers below are fictitious fixtures.
 */
const EXISTING_PHONE = "11999990001";
const UNKNOWN_PHONE = "11999990002";
const NO_WHATSAPP_PHONE = "11999990003";

async function mockAnonymousSession(page: Page) {
  await page.route("**/api/v1/auth/whoami", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "Não autenticado." }),
    });
  });
  await page.route("**/api/v1/auth/refresh", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "Não autenticado." }),
    });
  });
}

async function typePhone(page: Page, digits: string) {
  await page.goto("/");
  const phoneInput = page.locator("#phone");
  await expect(phoneInput).toBeVisible();
  await expect(phoneInput).toHaveAttribute("data-hydrated", "true");
  await phoneInput.fill(digits);
  await expect(page.getByRole("status")).toContainText("Número completo");
  await phoneInput.press("Enter");
}

test.describe("issue #33 · auth check contract", () => {
  test.beforeEach(async ({ page, context }) => {
    await context.clearCookies();
    await mockAnonymousSession(page);
  });

  test("existing account (exists: true) reaches the code screen with a single check", async ({ page }) => {
    const checkBodies: unknown[] = [];
    await page.route("**/api/v1/auth/check", async (route) => {
      checkBodies.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          exists: true,
          otp_sent: true,
          otp_wait: null,
          masked_phone: "+55 (11) 9****-0001",
          masked_email: null,
          channels: { whatsapp: true, email: false },
        }),
      });
    });

    await typePhone(page, EXISTING_PHONE);

    await page.waitForURL("**/autenticacao/otp**", { timeout: 15000 });
    expect(page.url()).toContain(`tel=${EXISTING_PHONE}`);
    await expect(page.locator("h1")).toHaveText("Digite seu código");
    await expect(page.locator("#otp-0")).toHaveAttribute("data-hydrated", "true", { timeout: 15000 });
    await expect(page.locator("#otp-0")).toBeEnabled();

    // The code screen must not ask the API to send a second code.
    await page.waitForTimeout(1500);
    expect(checkBodies).toEqual([{ phone: EXISTING_PHONE, send_otp: true }]);
  });

  test("unknown number (exists: false) stays on login with the landing link", async ({ page }) => {
    await page.route("**/api/v1/auth/check", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          exists: false,
          otp_sent: false,
          whatsapp: true,
          masked_phone: "+55 (11) 9****-0002",
        }),
      });
    });

    await typePhone(page, UNKNOWN_PHONE);

    await expect(page.getByText("Não encontramos um cadastro vinculado a este número.")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Conheça o curso e inicie sua inscrição/ })
    ).toHaveAttribute("href", "https://supletivo.net.br");
    expect(new URL(page.url()).pathname).toBe("/");

    await expect(page.getByText(/Basta digitar seu WhatsApp acima/)).toHaveCount(0);
    await expect(page.getByTestId("signup-hint")).toContainText("A matrícula começa pelo site");
  });

  test("422 WHATSAPP_INVALID opens the no-WhatsApp notice", async ({ page }) => {
    await page.route("**/api/v1/auth/check", async (route) => {
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({
          exists: false,
          whatsapp: false,
          otp_sent: false,
          error: "Este número não possui WhatsApp ativo.",
          code: "WHATSAPP_INVALID",
        }),
      });
    });

    await typePhone(page, NO_WHATSAPP_PHONE);

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("WhatsApp Não Localizado");
    const confirm = dialog.getByRole("button", { name: "Corrigir Telefone" });
    await expect(confirm).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name: "Fechar" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(confirm).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#phone")).toBeFocused();
    expect(new URL(page.url()).pathname).toBe("/");
    await expect(page.getByText("Não encontramos um cadastro vinculado a este número.")).toHaveCount(0);
  });
});
