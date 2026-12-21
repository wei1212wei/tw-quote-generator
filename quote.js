// 2026–2027 台灣自由接案正式報價單＆工作說明書 (SOW) 純前端計算核心
// 支援三種台灣標準稅制：未稅報價、外加 5% 營業稅、含稅總價反推（內含 5% 營業稅）

export const TAX_MODES = {
  untaxed: { label: '未稅報價（個人接案／勞務報酬扣繳另計）' },
  vat_add: { label: '外加 5% 營業稅（工作室／公司開立發票）' },
  vat_inc: { label: '內含 5% 營業稅（由含稅總價反推未稅額）' }
};

export const DEFAULT_CLAUSES = [
  { key: 'deposit', checked: true, text: '付款條件：確認報價後開工前預收訂金，餘款於最終交付後依約定期限內付清；排定檔期並啟動製作後，訂金恕不退還。' },
  { key: 'revisions', checked: true, text: '修改次數：本報價包含 2 次整合性修改（請彙整為單次書面回饋）；超出次數或變更原定架構／風格方向，將另行報價後執行。' },
  { key: 'scope', checked: true, text: '範圍界定：服務內容以本報價單所列項目為準；未列及之延伸項目（如付費字型、商用圖庫、第三方雲端月費或額外尺寸）均不含在內。' },
  { key: 'schedule', checked: true, text: '時程配合：請於各階段交付後 5 個工作日內提供確認或修改意見；若因素材提供或回饋延遲，專案交期將自動順延。' },
  { key: 'ip', checked: true, text: '著作權與授權：專案全額款項付清後，最終定稿成品依約移轉或授權予客戶使用；未付清前僅供審閱，不得公開發布或商用，未採用之初稿提案仍歸接案方所有。' }
];

function nonNeg(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function formatTwd(amount) {
  const rounded = Math.round(nonNeg(amount));
  return `NT$ ${rounded.toLocaleString('en-US')}`;
}

export function addDaysIso(isoDate, days = 14) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!m) return '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(dt.getTime())) return '';
  dt.setUTCDate(dt.getUTCDate() + Math.round(nonNeg(days)));
  return dt.toISOString().slice(0, 10);
}

/**
 * 計算明細小計、折扣、營業稅 (5%)、總金額，以及訂金／尾款拆分（全數四捨五入至整數台幣）
 */
export function calculateQuoteTotals({
  items = [],
  discountAmt = 0,
  taxMode = 'untaxed',
  depositPct = 50
} = {}) {
  const normalizedItems = items.map((it) => {
    const qty = nonNeg(it?.qty, 0);
    const unitPrice = nonNeg(it?.unitPrice, 0);
    const lineTotal = Math.round(qty * unitPrice);
    return {
      name: String(it?.name ?? '').trim() || '未命名項目',
      spec: String(it?.spec ?? '').trim(),
      qty,
      unit: String(it?.unit ?? '式').trim() || '式',
      unitPrice: Math.round(unitPrice),
      lineTotal
    };
  });

  const rawSubtotal = normalizedItems.reduce((acc, it) => acc + it.lineTotal, 0);
  const discount = Math.min(Math.round(nonNeg(discountAmt)), rawSubtotal);
  const afterDiscount = Math.max(rawSubtotal - discount, 0);

  let netSubtotal = afterDiscount;
  let vatTax = 0;
  let grandTotal = afterDiscount;

  if (taxMode === 'vat_add') {
    vatTax = Math.round(afterDiscount * 0.05);
    grandTotal = afterDiscount + vatTax;
  } else if (taxMode === 'vat_inc') {
    netSubtotal = Math.round(afterDiscount / 1.05);
    vatTax = afterDiscount - netSubtotal;
    grandTotal = afterDiscount;
  }

  const safeDepositPct = Math.min(Math.max(nonNeg(depositPct, 50), 0), 100);
  const depositAmt = Math.round(grandTotal * (safeDepositPct / 100));
  const balanceAmt = grandTotal - depositAmt;

  return {
    items: normalizedItems,
    rawSubtotal,
    discount,
    netSubtotal,
    vatTax,
    grandTotal,
    depositPct: safeDepositPct,
    depositAmt,
    balanceAmt
  };
}

export function buildLineQuoteMessage({
  clientName = '客戶',
  projectName = '專案合作',
  quoteNo = 'Q-202612-01',
  validUntil = '',
  totals,
  netDays = 14,
  revisionRounds = 2
} = {}) {
  const t = totals || calculateQuoteTotals();
  const lines = [
    `${clientName} 您好，感謝討論！以下為本次「${projectName}」報價摘要（單號 ${quoteNo}）：`,
    `・報價總額：${formatTwd(t.grandTotal)}${t.vatTax > 0 ? `（含 5% 營業稅 ${formatTwd(t.vatTax)}）` : '（未稅）'}`,
    t.depositPct > 0
      ? `・付款方式：開工前預收 ${t.depositPct}% 訂金（${formatTwd(t.depositAmt)}），結案交付後 ${netDays} 日內付清尾款（${formatTwd(t.balanceAmt)}）`
      : `・付款方式：結案交付後 ${netDays} 日內付清全額（${formatTwd(t.grandTotal)}）`,
    `・包含範圍：共 ${t.items.length} 項交付內容，含 ${revisionRounds} 次整合性修改`,
    validUntil ? `・報價有效期限：至 ${validUntil} 止` : '',
    '完整 A4 PDF 報價單已一併附上，確認無誤回覆「同意報價」即可為您保留檔期並啟動專案，謝謝！'
  ].filter(Boolean);
  return lines.join('\n');
}
