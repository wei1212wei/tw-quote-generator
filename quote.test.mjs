import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTwd,
  addDaysIso,
  calculateQuoteTotals,
  buildLineQuoteMessage
} from './quote.js';

test('untaxed mode computes line totals, discount, and 50% deposit accurately', () => {
  const res = calculateQuoteTotals({
    items: [
      { name: '品牌一頁式官網設計', qty: 1, unitPrice: 28000 },
      { name: 'RWD 前端切版與表單串接', qty: 1, unitPrice: 18000 }
    ],
    discountAmt: 2000,
    taxMode: 'untaxed',
    depositPct: 50
  });
  assert.equal(res.rawSubtotal, 46000);
  assert.equal(res.discount, 2000);
  assert.equal(res.netSubtotal, 44000);
  assert.equal(res.vatTax, 0);
  assert.equal(res.grandTotal, 44000);
  assert.equal(res.depositAmt, 22000);
  assert.equal(res.balanceAmt, 22000);
  assert.equal(formatTwd(res.grandTotal), 'NT$ 44,000');
});

test('vat_add adds 5% Taiwan business tax and splits 30/70 deposit without rounding drift', () => {
  const res = calculateQuoteTotals({
    items: [{ name: '企業識別設計', qty: 1, unitPrice: 50000 }],
    taxMode: 'vat_add',
    depositPct: 30
  });
  assert.equal(res.netSubtotal, 50000);
  assert.equal(res.vatTax, 2500);
  assert.equal(res.grandTotal, 52500);
  assert.equal(res.depositAmt, 15750);
  assert.equal(res.balanceAmt, 36750);
  assert.equal(res.depositAmt + res.balanceAmt, res.grandTotal);
});

test('vat_inc back-calculates untaxed subtotal and 5% VAT so net + tax === total', () => {
  const res = calculateQuoteTotals({
    items: [{ name: '專案顧問包月', qty: 1, unitPrice: 31500 }],
    taxMode: 'vat_inc',
    depositPct: 50
  });
  assert.equal(res.netSubtotal, 30000);
  assert.equal(res.vatTax, 1500);
  assert.equal(res.grandTotal, 31500);
  assert.equal(res.netSubtotal + res.vatTax, res.grandTotal);
});

test('addDaysIso and buildLineQuoteMessage output clean Taiwan quote summary', () => {
  assert.equal(addDaysIso('2026-12-21', 14), '2027-01-04');
  const totals = calculateQuoteTotals({
    items: [{ name: '短影音剪輯', qty: 4, unitPrice: 3500 }],
    taxMode: 'untaxed',
    depositPct: 50
  });
  const msg = buildLineQuoteMessage({
    clientName: '林經理',
    projectName: '1月社群短影音',
    quoteNo: 'Q-202612-08',
    validUntil: '2027-01-04',
    totals
  });
  assert.ok(msg.includes('林經理 您好'));
  assert.ok(msg.includes('NT$ 14,000（未稅）'));
  assert.ok(msg.includes('NT$ 7,000'));
  assert.ok(msg.includes('2027-01-04'));
});
