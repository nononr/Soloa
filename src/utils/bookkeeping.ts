import { JournalEntry, BookkeepingReport, ACCOUNT_LIST, AccountType, BalanceDiagnostics, BookkeepingIssue } from '../types';
import * as XLSX from 'xlsx';

const KNOWN_ACCOUNT_SET = new Set<string>([...ACCOUNT_LIST.map(a => a.name), '売上高']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Resolve the accounting category of an account name.
 * Handles legacy/alias names (e.g. '売上高') and tax suspense accounts accurately.
 */
export function getAccountType(name: string): AccountType {
  const found = ACCOUNT_LIST.find(a => a.name === name);
  if (found) return found.type;
  if (name === '売上高') return 'revenue';
  if (name === '仮払消費税') return 'asset';
  if (name === '仮受消費税' || name === '預り金') return 'liability';
  return 'expense';
}

/**
 * Determine whether an account normally carries a debit balance (借方増).
 * In Japanese sole-proprietor bookkeeping, 事業主貸 is a debit-normal equity/drawings account.
 */
export function isDebitBalanceAccount(name: string): boolean {
  if (name === '事業主貸') return true;
  const type = getAccountType(name);
  return type === 'asset' || type === 'expense';
}

/**
 * Check if an account name represents revenue (売上・売上高・雑収入 etc.).
 */
export function isRevenueAccount(name: string): boolean {
  return getAccountType(name) === 'revenue';
}

/**
 * Check if an account name represents an expense.
 */
export function isExpenseAccount(name: string): boolean {
  return getAccountType(name) === 'expense';
}

/**
 * Calculate P/L, B/S (official Blue Return layout), Trial Balance, and real double-entry balance check.
 */
export function calculateReport(entries: JournalEntry[]): BookkeepingReport {
  const trialBalances: { [accountName: string]: { debit: number; credit: number } } = {};

  for (const acc of ACCOUNT_LIST) {
    trialBalances[acc.name] = { debit: 0, credit: 0 };
  }

  let totalDebitSum = 0;
  let totalCreditSum = 0;

  for (const entry of entries) {
    const dAmt = Number(entry.debitAmount) || 0;
    const cAmt = Number(entry.creditAmount) || 0;
    totalDebitSum += dAmt;
    totalCreditSum += cAmt;

    if (!trialBalances[entry.debitAccount]) {
      trialBalances[entry.debitAccount] = { debit: 0, credit: 0 };
    }
    if (!trialBalances[entry.creditAccount]) {
      trialBalances[entry.creditAccount] = { debit: 0, credit: 0 };
    }

    trialBalances[entry.debitAccount].debit += dAmt;
    trialBalances[entry.creditAccount].credit += cAmt;
  }

  const revenues: { account: string; amount: number }[] = [];
  const expenses: { account: string; amount: number }[] = [];
  const assets: { account: string; amount: number }[] = [];
  const liabilities: { account: string; amount: number }[] = [];
  const otherEquity: { account: string; amount: number }[] = [];

  let totalAssets = 0;
  let totalLiabilities = 0;

  let motonirekin = 0;      // 元入金 (Credit +)
  let jigyounushikari = 0;  // 事業主借 (Credit +)
  let jigyounushikashi = 0; // 事業主貸 (Debit +)
  let otherEquityTotal = 0;

  for (const [name, balance] of Object.entries(trialBalances)) {
    const type = getAccountType(name);

    if (type === 'revenue') {
      const bal = balance.credit - balance.debit;
      if (bal !== 0) {
        revenues.push({ account: name, amount: bal });
      }
    } else if (type === 'expense') {
      const bal = balance.debit - balance.credit;
      if (bal !== 0) {
        expenses.push({ account: name, amount: bal });
      }
    } else if (type === 'asset') {
      const bal = balance.debit - balance.credit;
      if (bal !== 0) {
        assets.push({ account: name, amount: bal });
        totalAssets += bal;
      }
    } else if (type === 'liability') {
      const bal = balance.credit - balance.debit;
      if (bal !== 0) {
        liabilities.push({ account: name, amount: bal });
        totalLiabilities += bal;
      }
    } else if (type === 'equity') {
      if (name === '元入金') {
        motonirekin = balance.credit - balance.debit;
      } else if (name === '事業主借') {
        jigyounushikari = balance.credit - balance.debit;
      } else if (name === '事業主貸') {
        jigyounushikashi = balance.debit - balance.credit;
      } else {
        const bal = balance.credit - balance.debit;
        if (bal !== 0) {
          otherEquity.push({ account: name, amount: bal });
          otherEquityTotal += bal;
        }
      }
    }
  }

  const totalRevenues = revenues.reduce((sum, item) => sum + item.amount, 0);
  const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
  const netIncome = totalRevenues - totalExpenses;

  // Net Equity = 元入金 + 事業主借 - 事業主貸 + その他純資産 + 当期純利益
  const totalEquity = motonirekin + jigyounushikari - jigyounushikashi + otherEquityTotal + netIncome;

  // 国税庁 青色申告決算書（4面：貸借対照表）の正式様式
  // 左側（資産の部）：純資産以外の全資産 + 事業主貸
  // 右側（負債・資本の部）：全負債 + 事業主借 + 元入金 + その他純資産 + 青色申告特別控除前の所得金額（当期純利益）
  const bsLeftTotal = totalAssets + jigyounushikashi;
  const bsRightTotal = totalLiabilities + jigyounushikari + motonirekin + otherEquityTotal + netIncome;
  const balanceDiff = bsLeftTotal - bsRightTotal;
  const isBalanced = balanceDiff === 0 && totalDebitSum === totalCreditSum;

  return {
    netIncome,
    totalRevenues,
    totalExpenses,
    totalAssets,
    totalLiabilities,
    totalEquity,
    ownerDrawings: jigyounushikashi,
    ownerContributions: jigyounushikari,
    openingCapital: motonirekin,
    bsLeftTotal,
    bsRightTotal,
    totalDebitSum,
    totalCreditSum,
    balanceDiff,
    isBalanced,
    trialBalances,
    revenues,
    expenses,
    assets,
    liabilities,
    equity: [
      { account: '元入金', amount: motonirekin },
      { account: '事業主借', amount: jigyounushikari },
      { account: '事業主貸', amount: jigyounushikashi },
      ...otherEquity,
    ],
  };
}

/**
 * Diagnose exact locations and causes of any double-entry imbalance or invalid journal entries.
 */
export function diagnoseBookkeepingIssues(
  entries: JournalEntry[],
  precomputedReport?: BookkeepingReport
): BalanceDiagnostics {
  const report = precomputedReport ?? calculateReport(entries);
  const issues: BookkeepingIssue[] = [];
  const errorEntryIdSet = new Set<string>();
  const warningEntryIdSet = new Set<string>();

  entries.forEach((entry, idx) => {
    const dAmt = Number(entry.debitAmount);
    const cAmt = Number(entry.creditAmount);
    const debitValidNum = Number.isFinite(dAmt);
    const creditValidNum = Number.isFinite(cAmt);

    // 1. Debit vs Credit amount mismatch
    if (debitValidNum && creditValidNum && dAmt !== cAmt) {
      errorEntryIdSet.add(entry.id);
      issues.push({
        id: `mismatch-${entry.id}`,
        type: 'debit_credit_mismatch',
        severity: 'error',
        entryId: entry.id,
        entryIndex: idx + 1,
        date: entry.date,
        description: entry.description,
        debitAccount: entry.debitAccount,
        creditAccount: entry.creditAccount,
        debitAmount: dAmt,
        creditAmount: cAmt,
        diff: dAmt - cAmt,
      });
    }

    // 2. Non-positive or NaN amount
    if (!debitValidNum || !creditValidNum || dAmt <= 0 || cAmt <= 0) {
      errorEntryIdSet.add(entry.id);
      issues.push({
        id: `amount-${entry.id}`,
        type: 'invalid_amount',
        severity: 'error',
        entryId: entry.id,
        entryIndex: idx + 1,
        date: entry.date,
        description: entry.description,
        debitAccount: entry.debitAccount,
        creditAccount: entry.creditAccount,
        debitAmount: debitValidNum ? dAmt : 0,
        creditAmount: creditValidNum ? cAmt : 0,
      });
    }

    // 3. Unknown or missing account names
    const debitUnknown = !entry.debitAccount || !KNOWN_ACCOUNT_SET.has(entry.debitAccount);
    const creditUnknown = !entry.creditAccount || !KNOWN_ACCOUNT_SET.has(entry.creditAccount);
    if (debitUnknown || creditUnknown) {
      errorEntryIdSet.add(entry.id);
      issues.push({
        id: `account-${entry.id}`,
        type: 'unknown_account',
        severity: 'error',
        entryId: entry.id,
        entryIndex: idx + 1,
        date: entry.date,
        description: entry.description,
        debitAccount: entry.debitAccount,
        creditAccount: entry.creditAccount,
        debitAmount: debitValidNum ? dAmt : 0,
        creditAmount: creditValidNum ? cAmt : 0,
        invalidField: debitUnknown && creditUnknown ? 'both' : debitUnknown ? 'debit' : 'credit',
      });
    }

    // 4. Same debit & credit account (warning)
    if (entry.debitAccount && entry.creditAccount && entry.debitAccount === entry.creditAccount) {
      warningEntryIdSet.add(entry.id);
      issues.push({
        id: `same-${entry.id}`,
        type: 'same_account',
        severity: 'warning',
        entryId: entry.id,
        entryIndex: idx + 1,
        date: entry.date,
        description: entry.description,
        debitAccount: entry.debitAccount,
        creditAccount: entry.creditAccount,
        debitAmount: debitValidNum ? dAmt : 0,
        creditAmount: creditValidNum ? cAmt : 0,
      });
    }

    // 5. Missing or malformed date (warning)
    if (!entry.date || !ISO_DATE_RE.test(entry.date)) {
      warningEntryIdSet.add(entry.id);
      issues.push({
        id: `date-${entry.id}`,
        type: 'invalid_date',
        severity: 'warning',
        entryId: entry.id,
        entryIndex: idx + 1,
        date: entry.date,
        description: entry.description,
        debitAccount: entry.debitAccount,
        creditAccount: entry.creditAccount,
        debitAmount: debitValidNum ? dAmt : 0,
        creditAmount: creditValidNum ? cAmt : 0,
      });
    }
  });

  const trialBalanceDiff = report.totalDebitSum - report.totalCreditSum;

  // 6. Top-level B/S or trial balance mismatch summary
  if (!report.isBalanced || report.balanceDiff !== 0 || trialBalanceDiff !== 0) {
    issues.unshift({
      id: 'bs-overall-mismatch',
      type: 'bs_mismatch',
      severity: 'error',
      debitAmount: report.bsLeftTotal,
      creditAmount: report.bsRightTotal,
      diff: report.balanceDiff !== 0 ? report.balanceDiff : trialBalanceDiff,
    });
  }

  const errorCount = issues.filter(i => i.severity === 'error').length;
  const warningCount = issues.filter(i => i.severity === 'warning').length;

  return {
    isHealthy: errorCount === 0 && warningCount === 0 && report.isBalanced,
    hasErrors: errorCount > 0 || !report.isBalanced,
    hasWarnings: warningCount > 0,
    issues,
    errorCount,
    warningCount,
    errorEntryIds: Array.from(errorEntryIdSet),
    warningEntryIds: Array.from(warningEntryIdSet),
    bsLeftTotal: report.bsLeftTotal,
    bsRightTotal: report.bsRightTotal,
    bsDiff: report.balanceDiff,
    totalDebitSum: report.totalDebitSum,
    totalCreditSum: report.totalCreditSum,
    trialBalanceDiff,
  };
}

export interface CashflowBucket {
  key: string;         // '01'..'12' or '2024', '2025', ...
  label: string;       // Display label (e.g. '1', '2' or '2026')
  revenues: number;
  expenses: number;
  netIncome: number;
  cumRevenues: number;
  cumExpenses: number;
  cumNetIncome: number;
  entryCount: number;
}

/**
 * Build chronological revenue / expense / net-income buckets for charts.
 * - Specific fiscal year -> 12 monthly buckets ('01'..'12')
 * - 'all' fiscal years -> yearly buckets sorted ascending
 */
export function buildCashflowSeries(
  allActiveEntries: JournalEntry[],
  fiscalYear: string
): CashflowBucket[] {
  const buckets: { key: string; label: string; revenues: number; expenses: number; entryCount: number }[] = [];

  if (fiscalYear !== 'all') {
    for (let m = 1; m <= 12; m++) {
      const mm = String(m).padStart(2, '0');
      buckets.push({ key: mm, label: String(m), revenues: 0, expenses: 0, entryCount: 0 });
    }
    for (const e of allActiveEntries) {
      if (!e.date || !e.date.startsWith(fiscalYear)) continue;
      const monthIdx = Number(e.date.substring(5, 7)) - 1;
      if (monthIdx < 0 || monthIdx > 11) continue;
      const b = buckets[monthIdx];
      b.entryCount += 1;
      const dAmt = Number(e.debitAmount) || 0;
      const cAmt = Number(e.creditAmount) || 0;
      if (isRevenueAccount(e.creditAccount)) b.revenues += cAmt;
      if (isRevenueAccount(e.debitAccount)) b.revenues -= dAmt;
      if (isExpenseAccount(e.debitAccount)) b.expenses += dAmt;
      if (isExpenseAccount(e.creditAccount)) b.expenses -= cAmt;
    }
  } else {
    const map = new Map<string, { revenues: number; expenses: number; entryCount: number }>();
    for (const e of allActiveEntries) {
      if (!e.date || e.date.length < 4) continue;
      const y = e.date.substring(0, 4);
      if (!map.has(y)) map.set(y, { revenues: 0, expenses: 0, entryCount: 0 });
      const b = map.get(y)!;
      b.entryCount += 1;
      const dAmt = Number(e.debitAmount) || 0;
      const cAmt = Number(e.creditAmount) || 0;
      if (isRevenueAccount(e.creditAccount)) b.revenues += cAmt;
      if (isRevenueAccount(e.debitAccount)) b.revenues -= dAmt;
      if (isExpenseAccount(e.debitAccount)) b.expenses += dAmt;
      if (isExpenseAccount(e.creditAccount)) b.expenses -= cAmt;
    }
    const years = Array.from(map.keys()).sort();
    for (const y of years) {
      const b = map.get(y)!;
      buckets.push({ key: y, label: y, revenues: b.revenues, expenses: b.expenses, entryCount: b.entryCount });
    }
  }

  let cumRev = 0;
  let cumExp = 0;
  return buckets.map(b => {
    const net = b.revenues - b.expenses;
    cumRev += b.revenues;
    cumExp += b.expenses;
    return {
      ...b,
      netIncome: net,
      cumRevenues: cumRev,
      cumExpenses: cumExp,
      cumNetIncome: cumRev - cumExp,
    };
  });
}

/**
 * Build official Blue Return Balance Sheet left (資産の部) and right (負債・資本の部) line items.
 * Both columns sum cleanly to bsLeftTotal and bsRightTotal respectively.
 */
export function buildBlueReturnBsRows(report: BookkeepingReport): {
  leftItems: { account: string; amount: number; tag?: string }[];
  rightItems: { account: string; amount: number; tag?: string }[];
} {
  const leftItems: { account: string; amount: number; tag?: string }[] = [
    ...report.assets.map(a => ({ account: a.account, amount: a.amount })),
  ];
  if (report.ownerDrawings !== 0) {
    leftItems.push({
      account: '事業主貸',
      amount: report.ownerDrawings,
      tag: '個人生活費等への引出',
    });
  }

  const rightItems: { account: string; amount: number; tag?: string }[] = [
    ...report.liabilities.map(l => ({ account: l.account, amount: l.amount, tag: '負債' })),
  ];
  if (report.ownerContributions !== 0) {
    rightItems.push({
      account: '事業主借',
      amount: report.ownerContributions,
      tag: '個人資金の預入',
    });
  }
  rightItems.push({
    account: '元入金',
    amount: report.openingCapital,
    tag: '期首資本',
  });
  rightItems.push({
    account: '青色申告特別控除前の所得金額',
    amount: report.netIncome,
    tag: 'P/Lより転記',
  });

  return { leftItems, rightItems };
}

/**
 * Generate full Blue Return year-end carry-forward entries for ALL asset and liability accounts.
 * Ensures next year's opening 元入金 = 期末資産合計 - 期末負債合計
 * (= 前期首元入金 + 事業主借 - 事業主貸 + 当期純利益).
 */
export function generateYearEndClosingEntries(
  fromYearEntries: JournalEntry[],
  fromYear: string,
  nextYear: string
): {
  entries: JournalEntry[];
  nextOpeningCapital: number;
  assetTotal: number;
  liabilityTotal: number;
} {
  const report = calculateReport(fromYearEntries);
  const openingDate = `${nextYear}-01-01`;
  const stamp = Date.now();
  const entries: JournalEntry[] = [];
  let seq = 1;

  // 1. Carry forward ALL asset accounts (資産の部すべて)
  for (const asset of report.assets) {
    if (asset.amount === 0) continue;
    if (asset.amount > 0) {
      entries.push({
        id: `closing-asset-${stamp}-${seq++}`,
        date: openingDate,
        debitAccount: asset.account,
        debitAmount: asset.amount,
        creditAccount: '元入金',
        creditAmount: asset.amount,
        description: `${fromYear}年度からの繰越${asset.account}（期首残高）`,
        explanation: `${fromYear}年度末の${asset.account}残高を${nextYear}年度の期首残高・元入金へ自動繰越`,
      });
    } else {
      const absAmt = Math.abs(asset.amount);
      entries.push({
        id: `closing-asset-neg-${stamp}-${seq++}`,
        date: openingDate,
        debitAccount: '元入金',
        debitAmount: absAmt,
        creditAccount: asset.account,
        creditAmount: absAmt,
        description: `${fromYear}年度からの繰越${asset.account}（期首マイナス残高）`,
        explanation: `${fromYear}年度末の${asset.account}マイナス残高を${nextYear}年度へ自動繰越`,
      });
    }
  }

  // 2. Carry forward ALL liability accounts (買掛金・未払金・借入金・預り金・仮受消費税など)
  for (const liab of report.liabilities) {
    if (liab.amount === 0) continue;
    if (liab.amount > 0) {
      entries.push({
        id: `closing-liab-${stamp}-${seq++}`,
        date: openingDate,
        debitAccount: '元入金',
        debitAmount: liab.amount,
        creditAccount: liab.account,
        creditAmount: liab.amount,
        description: `${fromYear}年度からの繰越${liab.account}（期首負債残高）`,
        explanation: `${fromYear}年度末の${liab.account}残高を${nextYear}年度の期首負債として自動繰越`,
      });
    } else {
      const absAmt = Math.abs(liab.amount);
      entries.push({
        id: `closing-liab-neg-${stamp}-${seq++}`,
        date: openingDate,
        debitAccount: liab.account,
        debitAmount: absAmt,
        creditAccount: '元入金',
        creditAmount: absAmt,
        description: `${fromYear}年度からの繰越${liab.account}（期首過払残高）`,
        explanation: `${fromYear}年度末の${liab.account}過払残高を${nextYear}年度へ自動繰越`,
      });
    }
  }

  const nextOpeningCapital = report.totalAssets - report.totalLiabilities;
  return {
    entries,
    nextOpeningCapital,
    assetTotal: report.totalAssets,
    liabilityTotal: report.totalLiabilities,
  };
}

/**
 * Generate standard CSV file contents of the journal entries.
 */
export function exportToCSV(entries: JournalEntry[]): string {
  const headers = [
    '取引日',
    '借方勘定科目',
    '借方金額',
    '貸方勘定科目',
    '貸方金額',
    '摘要',
    'AI税務メモ'
  ];

  const rows = entries.map(entry => [
    entry.date,
    entry.debitAccount,
    entry.debitAmount,
    entry.creditAccount,
    entry.creditAmount,
    entry.description.replace(/"/g, '""'),
    (entry.explanation || '').replace(/"/g, '""')
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(r => r.map(cell => `"${cell}"`).join(','))
  ].join('\r\n');

  return '\uFEFF' + csvContent;
}

/**
 * Generate complete combined CSV containing Journal Entries + P/L + B/S (Blue Return official format).
 */
export function exportAllToCSV(entries: JournalEntry[], bsSourceEntries?: JournalEntry[]): string {
  const plReport = calculateReport(entries);
  const bsReport = bsSourceEntries ? calculateReport(bsSourceEntries) : plReport;
  const { leftItems, rightItems } = buildBlueReturnBsRows(bsReport);

  let output = '\uFEFF';

  // 1. 仕訳帳セクション
  output += '=== 1. 複式仕訳帳 (Journal Entries) ===\r\n';
  output += '取引日,借方勘定科目,借方金額,貸方勘定科目,貸方金額,摘要,AI税務メモ\r\n';
  entries.forEach(e => {
    output += `"${e.date}","${e.debitAccount}",${e.debitAmount},"${e.creditAccount}",${e.creditAmount},"${e.description.replace(/"/g, '""')}","${(e.explanation || '').replace(/"/g, '""')}"\r\n`;
  });

  output += '\r\n\r\n';

  // 2. 損益計算書 (P/L) セクション
  output += '=== 2. 青色・白色申告 損益計算書 (Profit & Loss Statement) ===\r\n';
  output += '区分,勘定科目,金額(円)\r\n';
  output += '【売上（収入）の部】\r\n';
  plReport.revenues.forEach(r => {
    output += `売上,"${r.account}",${r.amount}\r\n`;
  });
  output += `売上（収入）合計,,${plReport.totalRevenues}\r\n\r\n`;

  output += '【必要経費（支出）の部】\r\n';
  plReport.expenses.forEach(x => {
    output += `必要経費,"${x.account}",${x.amount}\r\n`;
  });
  output += `必要経費合計,,${plReport.totalExpenses}\r\n\r\n`;
  output += `青色申告特別控除前の所得金額（当期純利益）,,${plReport.netIncome}\r\n\r\n`;

  output += '\r\n';

  // 3. 貸借対照表 (B/S) セクション（国税庁青色申告決算書 正式様式：左＝資産+事業主貸 / 右＝負債+事業主借+元入金+所得）
  output += '=== 3. 貸借対照表 (Balance Sheet・青色申告決算書様式) ===\r\n';
  output += '資産の部,金額(円),負債・資本の部,金額(円)\r\n';

  const maxBsRows = Math.max(leftItems.length, rightItems.length);
  for (let i = 0; i < maxBsRows; i++) {
    const left = leftItems[i];
    const right = rightItems[i];
    const leftStr = left ? `"${left.account}",${left.amount}` : ',';
    const rightStr = right ? `"${right.account}",${right.amount}` : ',';
    output += `${leftStr},${rightStr}\r\n`;
  }

  output += `資産の部 合計,${bsReport.bsLeftTotal},負債・資本の部 合計,${bsReport.bsRightTotal}\r\n`;
  output += `貸借差額,${bsReport.balanceDiff},判定,"${bsReport.isBalanced ? '完全一致 (正常)' : '不一致あり'}"\r\n`;

  return output;
}

/**
 * Generate and download multi-sheet Excel Workbook (.xlsx)
 * Containing: Cover Summary, Journal Entries (仕訳帳), Profit & Loss (損益計算書),
 * Balance Sheet (貸借対照表・青色申告決算書様式), and General Ledger (総勘定元帳).
 */
export function exportToExcelWorkbook(
  entries: JournalEntry[],
  fiscalYear: string = '2026',
  bsSourceEntries?: JournalEntry[]
): void {
  const plReport = calculateReport(entries);
  const bsReport = bsSourceEntries ? calculateReport(bsSourceEntries) : plReport;
  const { leftItems, rightItems } = buildBlueReturnBsRows(bsReport);
  const wb = XLSX.utils.book_new();

  // 1. Cover & Summary Sheet (表紙・決算概要)
  const coverData = [
    ['【確定申告・決算用帳簿データ】', ''],
    ['申告区分', '青色申告 65万円/55万円特別控除・白色申告 適合様式'],
    ['対象年度', fiscalYear === 'all' ? '全年度' : `${fiscalYear}年度`],
    ['発行日時', new Date().toLocaleString('ja-JP')],
    ['記帳方式', '複式簿記 (正規の簿記の原則)'],
    ['総仕訳件数', `${entries.length} 件`],
    ['法定帳簿保存義務期間', '7年間 (国税通則法・所得税法)'],
    ['', ''],
    ['■ 決算要約 (損益・貸借サマリー)', ''],
    ['総売上高 (収入金額)', plReport.totalRevenues],
    ['必要経費 合計', plReport.totalExpenses],
    ['青色申告特別控除前の所得金額 (当期純利益)', plReport.netIncome],
    ['B/S 資産の部合計 (資産＋事業主貸)', bsReport.bsLeftTotal],
    ['B/S 負債・資本の部合計 (負債＋元入金＋事業主借＋所得)', bsReport.bsRightTotal],
    ['貸借一致判定', bsReport.isBalanced ? '完全一致 (差額 0円)' : `不一致あり (差額 ${bsReport.balanceDiff.toLocaleString()}円)`]
  ];
  const wsCover = XLSX.utils.aoa_to_sheet(coverData);
  XLSX.utils.book_append_sheet(wb, wsCover, '1.表紙・決算概要');

  // 2. Journal Entries Sheet (複式仕訳帳)
  const journalRows = entries.map((e, index) => ({
    'No.': index + 1,
    '取引日': e.date,
    '借方勘定科目': e.debitAccount,
    '借方金額(円)': Number(e.debitAmount),
    '貸方勘定科目': e.creditAccount,
    '貸方金額(円)': Number(e.creditAmount),
    '摘要 (取引内容・取引先)': e.description,
    'AI税務注記・補足': e.explanation || ''
  }));
  const wsJournal = XLSX.utils.json_to_sheet(journalRows);
  XLSX.utils.book_append_sheet(wb, wsJournal, '2.複式仕訳帳');

  // 3. Profit & Loss Sheet (損益計算書 P/L)
  const plData: (string | number)[][] = [
    ['区分', '勘定科目', '金額 (円)'],
    ['【売上（収入）の部】', '', '']
  ];
  plReport.revenues.forEach(r => plData.push(['売上', r.account, r.amount]));
  plData.push(['売上高 合計', '', plReport.totalRevenues]);
  plData.push(['', '', '']);
  plData.push(['【必要経費（支出）の部】', '', '']);
  plReport.expenses.forEach(x => plData.push(['必要経費', x.account, x.amount]));
  plData.push(['必要経費 合計', '', plReport.totalExpenses]);
  plData.push(['', '', '']);
  plData.push(['【青色申告特別控除前の所得金額（当期純利益）】', '', plReport.netIncome]);

  const wsPL = XLSX.utils.aoa_to_sheet(plData);
  XLSX.utils.book_append_sheet(wb, wsPL, '3.損益計算書(PL)');

  // 4. Balance Sheet (貸借対照表 B/S・青色申告決算書 正式様式)
  const bsData: (string | number)[][] = [
    ['資産の部', '金額(円)', '', '負債・資本の部', '金額(円)'],
  ];

  const maxLen = Math.max(leftItems.length, rightItems.length);
  for (let i = 0; i < maxLen; i++) {
    const left = leftItems[i];
    const right = rightItems[i];
    bsData.push([
      left ? left.account : '',
      left ? left.amount : '',
      '',
      right ? right.account : '',
      right ? right.amount : ''
    ]);
  }
  bsData.push([
    '資産の部 合計',
    bsReport.bsLeftTotal,
    '',
    '負債・資本の部 合計',
    bsReport.bsRightTotal
  ]);

  const wsBS = XLSX.utils.aoa_to_sheet(bsData);
  XLSX.utils.book_append_sheet(wb, wsBS, '4.貸借対照表(BS)');

  // 5. General Ledger (総勘定元帳 G/L)
  const glSource = bsSourceEntries || entries;
  const usedAccounts = Array.from(new Set([
    ...glSource.map(e => e.debitAccount),
    ...glSource.map(e => e.creditAccount)
  ])).sort();

  const glData: (string | number)[][] = [
    ['【総勘定元帳 (General Ledger) 明細】', '', '', '', '', '']
  ];

  for (const acc of usedAccounts) {
    glData.push(['', '', '', '', '', '']);
    glData.push([`■ 勘定科目：${acc}`, '', '', '', '', '']);
    glData.push(['取引日', '相手勘定科目', '摘要・取引内容', '借方金額(円)', '貸方金額(円)', '差引残高(円)']);

    const accEntries = glSource
      .filter(e => e.debitAccount === acc || e.creditAccount === acc)
      .sort((a, b) => a.date.localeCompare(b.date));

    // 事業主貸も含め、借方残高科目を画面と完全に一致させる
    const isDebitBalance = isDebitBalanceAccount(acc);

    let runningBalance = 0;
    for (const e of accEntries) {
      const isDebit = e.debitAccount === acc;
      const counterAccount = isDebit ? e.creditAccount : e.debitAccount;
      const debitAmt = isDebit ? Number(e.debitAmount) : 0;
      const creditAmt = !isDebit ? Number(e.creditAmount) : 0;

      if (isDebitBalance) {
        runningBalance += (debitAmt - creditAmt);
      } else {
        runningBalance += (creditAmt - debitAmt);
      }

      glData.push([
        e.date,
        counterAccount,
        e.description,
        debitAmt || '',
        creditAmt || '',
        runningBalance
      ]);
    }
  }

  const wsGL = XLSX.utils.aoa_to_sheet(glData);
  XLSX.utils.book_append_sheet(wb, wsGL, '5.総勘定元帳(GL)');

  const fileName = `青色申告_確定申告全帳簿(総勘定元帳付き)_${fiscalYear}年度.xlsx`;
  XLSX.writeFile(wb, fileName);
}

/**
 * Initial sample entries for Japanese solo-proprietors.
 */
export const INITIAL_ENTRIES: JournalEntry[] = [
  {
    id: 'init-1',
    date: '2026-01-01',
    debitAccount: '現金',
    debitAmount: 100000,
    creditAccount: '元入金',
    creditAmount: 100000,
    description: '期首元入金（手元現金）として事業用の資金を登録',
    explanation: '事業開始日、または年の開始時の手元現金元手を計上します。青色申告では元入金として期首を設定します。'
  },
  {
    id: 'init-2',
    date: '2026-01-01',
    debitAccount: '普通預金',
    debitAmount: 500000,
    creditAccount: '元入金',
    creditAmount: 500000,
    description: '期首元入金（普通預金預け入れ）',
    explanation: '年のはじめに事業専用口座にある残高を「元入金」として計上します。'
  },
  {
    id: 'tx-3',
    date: '2026-05-15',
    debitAccount: '旅費交通費',
    debitAmount: 1250,
    creditAccount: '現金',
    creditAmount: 1250,
    description: '新宿〜渋谷間・往復電車賃（打ち合わせ移動）',
    explanation: '旅費交通費は打ち合わせや仕事関連の出張での移動を記録します。交通系ICカードから支払った場合は、領収書がなくてもルートを記録しておけば経費になります。'
  },
  {
    id: 'tx-4',
    date: '2026-05-20',
    debitAccount: '普通預金',
    debitAmount: 350000,
    creditAccount: '売上',
    creditAmount: 350000,
    description: '4月分システム開発案件・報酬振込',
    explanation: '売上がメイン口座に振り込まれました。借方が普通預金、貸方が売上となります。源泉徴収されている場合は「事業主貸」として源泉徴収税額を分けて計上します。'
  },
  {
    id: 'tx-5',
    date: '2026-05-25',
    debitAccount: '通信費',
    debitAmount: 8800,
    creditAccount: '普通預金',
    creditAmount: 8800,
    description: 'インターネットプロバイダ料・クラウドサーバー代',
    explanation: '通信費はスマホや光回線、仕事でつかうSaaS、サーバーレンタル費などが該当します。自宅兼オフィスの場合、仕事での使用比率（例：50%）を年末に家事按分します。'
  },
  {
    id: 'tx-6',
    date: '2026-06-01',
    debitAccount: '地代家賃',
    debitAmount: 85000,
    creditAccount: '普通預金',
    creditAmount: 85000,
    description: 'コワーキングオフィス賃料 6月分',
    explanation: 'コワーキングオフィスの家賃や駐車場、レンタルオフィスの費用は「地代家賃」です。プライベートではないため、100%経費に計上可能です。'
  },
  {
    id: 'tx-7',
    date: '2026-06-10',
    debitAccount: '消耗品費',
    debitAmount: 42000,
    creditAccount: '未払金',
    creditAmount: 42000,
    description: '仕事用モニター購入（クレジットカード払い）',
    explanation: 'クレジットカードで10万円未満の備品を購入した場合、購入日時点では「未払金」を計上し、後日口座から引き落とされた際に「未払金 / 普通預金」で消去します。'
  },
  {
    id: 'tx-8',
    date: '2026-06-15',
    debitAccount: '未払金',
    debitAmount: 42000,
    creditAccount: '普通預金',
    creditAmount: 42000,
    description: 'クレジットカード代金（モニター購入分）引き落とし',
    explanation: 'モニター購入で計上した未払金が、銀行口座から引き落とされました。これにより未払金が消去され、普通預金が減少します。'
  },
  {
    id: 'tx-9',
    date: '2026-06-16',
    debitAccount: '事業主貸',
    debitAmount: 60000,
    creditAccount: '普通預金',
    creditAmount: 60000,
    description: '生活費として個人の財布への引き出し',
    explanation: '事業用の口座から個人用の生活費などを引き落としたときは「事業主貸」勘定を使います。これは経費ではなく、貸借対照表の資産の部（事業主貸）に計上されます。'
  }
];
