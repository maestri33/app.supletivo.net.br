import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPromotion, normalizeCatalogPricing } from '../../src/lib/payment.ts';

test('the promotion price wins over the list price', () => {
  const out = normalizeCatalogPricing({ pix: '1615.00', promo_pix: '999.00', promo_card: null });
  assert.equal(out?.pix, '999.00');
  assert.equal(out?.card, null);
});

test('the list price is kept as is when there is no promotion', () => {
  assert.equal(normalizeCatalogPricing({ pix: '1615.00' })?.pix, '1615.00');
  assert.equal(normalizeCatalogPricing({ pix: '1615.00', promo_pix: null })?.pix, '1615.00');
  assert.equal(normalizeCatalogPricing({ pix: '1615.00', promo_pix: '  ' })?.pix, '1615.00');
});

test('a catalog without any price yields null instead of a fixed number', () => {
  assert.equal(normalizeCatalogPricing(null), null);
  assert.equal(normalizeCatalogPricing(undefined), null);
  assert.equal(normalizeCatalogPricing({ pix: '' }), null);
  assert.equal(normalizeCatalogPricing({ pix: '', promo_pix: null }), null);
  assert.equal(normalizeCatalogPricing({} as never), null);
});

test('the card price comes from the promotional card entry only', () => {
  const card = { installments: 12, installment: '100.00', total: '1200.00' };
  assert.deepEqual(normalizeCatalogPricing({ pix: '1.00', card, promo_card: card })?.card, card);
  assert.equal(normalizeCatalogPricing({ pix: '1.00', card })?.card, null);
});

test('hasPromotion follows the catalog and nothing else', () => {
  assert.equal(hasPromotion(null), false);
  assert.equal(hasPromotion({ pix: '1615.00' }), false);
  assert.equal(hasPromotion({ pix: '1615.00', promo_pix: null }), false);
  assert.equal(hasPromotion({ pix: '1615.00', promo_pix: '' }), false);
  assert.equal(hasPromotion({ pix: '1615.00', has_discount: false }), false);
  assert.equal(hasPromotion({ pix: '1615.00', promo_pix: '999.00' }), true);
  assert.equal(hasPromotion({ pix: '1615.00', has_discount: true }), true);
});
