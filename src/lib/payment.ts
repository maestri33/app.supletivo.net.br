export interface CardPricing {
  installments: number;
  installment: string;
  total: string;
}

/** Shape of GET /api/v1/catalog/pricing. */
export interface Pricing {
  pix: string;
  card?: CardPricing | null;
  promo_pix?: string | null;
  promo_card?: CardPricing | null;
  anchor_full?: string | null;
  has_discount?: boolean;
  updated_at?: string;
}

function nonEmpty(value: string | null | undefined): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed || null;
}

/**
 * The one place that turns the catalog payload into what the page shows.
 * `pix` becomes the price the student pays (the promotion when there is one).
 * Returns null when the catalog carries no price, so callers show the empty
 * state instead of a number the API never sent.
 */
export function normalizeCatalogPricing(data: Pricing | null | undefined): Pricing | null {
  if (!data) return null;
  const pix = nonEmpty(data.promo_pix) ?? nonEmpty(data.pix);
  if (!pix) return null;
  return {
    ...data,
    pix,
    card: data.promo_card ?? null,
  };
}

/** True only when the catalog itself reports a promotion. */
export function hasPromotion(pricing: Pricing | null | undefined): boolean {
  return Boolean(nonEmpty(pricing?.promo_pix)) || pricing?.has_discount === true;
}
