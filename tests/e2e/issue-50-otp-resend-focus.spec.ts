import { test, expect, type Page, type Route } from "@playwright/test";

const OTP_PAGE = "/autenticacao/otp?id=u-resend-focus&tel=11987654321";

async function openResendButton(page: Page) {
  await page.clock.install();
  await page.goto(OTP_PAGE);
  await expect(page.locator("#otp-0")).toHaveAttribute("data-hydrated", "true");
  await expect(page.getByTestId("contact-recovery-trigger")).toHaveAttribute("data-hydrated", "true");
  await page.clock.runFor(61_000);

  const resend = page.getByRole("button", { name: /Reenviar código via WhatsApp/ });
  await expect(resend).toBeVisible();
  await expect(page.locator("#otp-0")).toBeFocused();
  for (let i = 0; i < 10 && !(await resend.evaluate((el) => el === document.activeElement)); i += 1) {
    await page.keyboard.press("Tab");
  }
  await expect(resend).toBeFocused();
  return resend;
}

function resendFailure(status: number) {
  return status === 429
    ? { status, json: { error: "Muitas tentativas", code: "RATE_LIMITED", extra: { wait_seconds: 30 } } }
    : { status, json: { error: "Falha no envio", code: "SEND_FAILED" } };
}

test.describe("Issue #50: foco após falha no reenvio do código", () => {
  for (const closeKey of ["Enter", "Escape"] as const) {
    test(`429 no reenvio: fechar o diálogo com ${closeKey} devolve o foco ao primeiro dígito`, async ({ page }) => {
      await page.route("**/api/v1/auth/otp/send", (route) => route.fulfill(resendFailure(429)));
      await openResendButton(page);
      await page.keyboard.press("Enter");

      const dialog = page.getByRole("alertdialog");
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText("Aguarde 30s antes de pedir outro código.");
      await expect(page.locator("#otp-error")).toHaveText("Aguarde 30s antes de pedir outro código.");
      await expect(page.locator("#otp-error")).not.toHaveAttribute("role");

      await page.keyboard.press(closeKey);
      await expect(dialog).toHaveCount(0);
      await expect(page.locator("#otp-0")).toBeFocused();
    });

    test(`falha comum no reenvio: fechar o diálogo com ${closeKey} devolve o foco ao botão de reenvio`, async ({ page }) => {
      await page.route("**/api/v1/auth/otp/send", (route) => route.fulfill(resendFailure(500)));
      const resend = await openResendButton(page);
      await page.keyboard.press("Enter");

      const dialog = page.getByRole("alertdialog");
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText("Não foi possível reenviar o código. Tente novamente em instantes.");
      await expect(page.locator("#otp-error")).not.toHaveAttribute("role");

      await page.keyboard.press(closeKey);
      await expect(dialog).toHaveCount(0);
      await expect(resend).toBeEnabled();
      await expect(resend).toBeFocused();
    });
  }

  for (const status of [429, 500]) {
    test(`falha ${status} no reenvio não puxa o foco de outro controle escolhido durante o pedido`, async ({ page }) => {
      const sendHeld = new Promise<Route>((resolve) => {
        void page.route("**/api/v1/auth/otp/send", (route) => resolve(route));
      });

      await openResendButton(page);
      await page.keyboard.press("Enter");
      const route = await sendHeld;

      const recovery = page.getByTestId("contact-recovery-trigger");
      for (let i = 0; i < 10 && !(await recovery.evaluate((el) => el === document.activeElement)); i += 1) {
        await page.keyboard.press("Tab");
      }
      await expect(recovery).toBeFocused();

      await route.fulfill(resendFailure(status));

      const dialog = page.getByRole("alertdialog");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(recovery).toBeFocused();
    });
  }
});
