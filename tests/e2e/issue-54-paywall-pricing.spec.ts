import { test, expect, type Page } from "./fixtures";

const CHECKOUT_URL = "https://pay.infinitepay.io/controlled-order";

async function mockLead(page: Page, pricing: { status?: number; json?: unknown }) {
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(
      "supletivo.login",
      JSON.stringify({
        access_token: "controlled-token",
        refresh_token: "controlled-refresh",
        roles: ["client"],
        role_statuses: { client: "lead" },
      }),
    );
  });
  await page.route("**/api/v1/catalog/pricing", (route) =>
    route.fulfill({ status: pricing.status ?? 200, json: pricing.json ?? {} }),
  );
  await page.route("**/api/v1/catalog/contact", (route) =>
    route.fulfill({ json: { email: "contato@supletivo.net.br", legal_name: "Supletivo Brasil" } }),
  );
  await page.route("**/api/v1/student/payment/current", (route) =>
    route.fulfill({ status: 404, json: { error: "none" } }),
  );
  await page.route("**/api/v1/auth/whoami", (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        id: "u-lead",
        external_id: "u-lead",
        phone: "5511999999999",
        cpf: "11144477735",
        email: "aluno@example.test",
        name: "Lead",
        roles: ["client"],
        active_role: "client",
        role_statuses: { client: "lead" },
        status: "lead",
      },
    }),
  );
  await page.route("**/api/v1/checkout", (route) =>
    route.fulfill({
      json: {
        success: true,
        mode: "pending",
        payment_id: "pay-1",
        payment_attempt_id: "pay-1",
        order_nsu: "ord-1",
        checkout_url: CHECKOUT_URL,
        amount_cents: 99900,
        amount: "999.00",
        provider: "infinitepay",
        payment_method: null,
        status: "pending",
        expires_at: null,
        receipt_url: null,
        paid_at: null,
        renewed: false,
        role_status: "lead",
      },
    }),
  );
  await page.route("**/pay.infinitepay.io/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>InfinitePay Mock</h1>" }),
  );
}

test.describe("Pagamento do lead: preço e métodos sem decoração (issue #54)", () => {
  test("catálogo com promoção mostra o rótulo promocional e nenhuma caixa de método", async ({ page }) => {
    await mockLead(page, { json: { pix: "1615.00", promo_pix: "999.00", card: null, promo_card: null } });
    await page.goto("/student/lead/payment");

    await expect(page.getByText("Valor promocional no Pix", { exact: true })).toBeVisible();
    await expect(page.getByText("R$ 999,00", { exact: true })).toBeVisible();
    await expect(page.getByText("Valor no Pix", { exact: true })).toHaveCount(0);

    // Only the single checkout button remains: no Pix or card choice on our side.
    await expect(page.getByRole("button", { name: /Pix à vista|Cartão de crédito/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /InfinitePay/i })).toBeVisible();
    await expect(page.getByText(/na página da InfinitePay/i)).toBeVisible();
  });

  test("catálogo sem promoção usa o rótulo sem a palavra promocional e não troca o preço", async ({ page }) => {
    await mockLead(page, { json: { pix: "1615.00", card: null, promo_card: null } });
    await page.goto("/student/lead/payment");

    await expect(page.getByText("Valor no Pix", { exact: true })).toBeVisible();
    await expect(page.getByText("R$ 1.615,00", { exact: true })).toBeVisible();
    await expect(page.getByText(/promocional/i)).toHaveCount(0);
    await expect(page.getByText(/999/)).toHaveCount(0);
  });

  test("has_discount sozinho também habilita o rótulo promocional", async ({ page }) => {
    await mockLead(page, { json: { pix: "1200.00", has_discount: true, card: null, promo_card: null } });
    await page.goto("/student/lead/payment");

    await expect(page.getByText("Valor promocional no Pix", { exact: true })).toBeVisible();
    await expect(page.getByText("R$ 1.200,00", { exact: true })).toBeVisible();
  });

  test("catálogo indisponível não mostra número fixo e mantém o estado vazio", async ({ page }) => {
    await mockLead(page, { status: 503, json: { error: "backend_unavailable" } });
    await page.goto("/student/lead/payment");

    await expect(page.getByText("Consulte valores no checkout seguro")).toBeVisible();
    await expect(page.getByText(/R\$\s*\d/)).toHaveCount(0);
    await expect(page.getByText(/999|1\.615/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /InfinitePay/i })).toBeVisible();
  });

  test("catálogo sem nenhum preço também cai no estado vazio", async ({ page }) => {
    await mockLead(page, { json: { pix: "", promo_pix: null, card: null, promo_card: null } });
    await page.goto("/student/lead/payment");

    await expect(page.getByText("Consulte valores no checkout seguro")).toBeVisible();
    await expect(page.getByText(/R\$\s*\d/)).toHaveCount(0);
  });

  test("?method= é ignorado e o cache local do checkout não guarda método", async ({ page }) => {
    await mockLead(page, { json: { pix: "1615.00", promo_pix: "999.00", card: null, promo_card: null } });
    // The page leaves for InfinitePay, so record the cache writes outside the page.
    const writes: string[] = [];
    await page.exposeFunction("__recordCheckoutWrite", (value: string) => writes.push(value));
    await page.addInitScript(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === "supletivo.checkout") {
          (window as unknown as { __recordCheckoutWrite: (v: string) => void }).__recordCheckoutWrite(value);
        }
        return original.call(this, key, value);
      };
    });
    await page.goto("/student/lead/payment?method=card");

    await page.getByRole("button", { name: /InfinitePay/i }).click();
    await page.waitForURL(CHECKOUT_URL);

    expect(writes.map((value) => JSON.parse(value))).toEqual([{ payment_id: "pay-1", checkout_url: CHECKOUT_URL }]);
  });
});
