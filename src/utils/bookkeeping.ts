import { JournalEntry, BookkeepingReport, ACCOUNT_LIST, AccountType } from '../types';
import * as XLSX from 'xlsx';

export function calculateReport(entries: JournalEntry[]): BookkeepingReport {
  // 1. Initialize trial balance object for each account
  const trialBalances: { [accountName: string]: { debit: number; credit: number } } = {};

  // Preset all known accounts so they are present in the trial balance
  for (const acc of ACCOUNT_LIST) {
    trialBalances[acc.name] = { debit: 0, credit: 0 };
  }

  // 2. Accumulate all debit and credit sums
  for (const entry of entries) {
    // Ensure the trialBalances key exists (in case of dynamic/unmapped account strings)
    if (!trialBalances[entry.debitAccount]) {
      trialBalances[entry.debitAccount] = { debit: 0, credit: 0 };
    }
    if (!trialBalances[entry.creditAccount]) {
      trialBalances[entry.creditAccount] = { debit: 0, credit: 0 };
    }

    trialBalances[entry.debitAccount].debit += Number(entry.debitAmount);
    trialBalances[entry.creditAccount].credit += Number(entry.creditAmount);
  }

  // 3. Helper function to find account type
  const getAccountType = (name: string): AccountType => {
    const found = ACCOUNT_LIST.find(a => a.name === name);
    return found ? found.type : 'expense'; // Default to expense if not found
  };

  const revenues: { account: string; amount: number }[] = [];
  const expenses: { account: string; amount: number }[] = [];
  const assets: { account: string; amount: number }[] = [];
  const liabilities: { account: string; amount: number }[] = [];
  const equity: { account: string; amount: number }[] = [];

  let totalAssets = 0;
  let totalLiabilities = 0;

  // Track equity parts
  let motonirekin = 0;   // 元入金 (Credited +)
  let jigyounushikari = 0;  // 事業主借 (Credited +)
  let jigyounushikashi = 0; // 事業主貸 (Debited +)

  // Calculate balances based on type rules
  for (const [name, balance] of Object.entries(trialBalances)) {
    const type = getAccountType(name);

    if (type === 'revenue') {
      // Revenue increases on Credit
      const bal = balance.credit - balance.debit;
      if (bal !== 0 || ACCOUNT_LIST.some(a => a.name === name)) {
        revenues.push({ account: name, amount: bal });
      }
    } else if (type === 'expense') {
      // Expense increases on Debit
      const bal = balance.debit - balance.credit;
      if (bal !== 0 || ACCOUNT_LIST.some(a => a.name === name)) {
        expenses.push({ account: name, amount: bal });
      }
    } else if (type === 'asset') {
      // Asset increases on Debit
      const bal = balance.debit - balance.credit;
      if (bal !== 0 || ACCOUNT_LIST.some(a => a.name === name)) {
        assets.push({ account: name, amount: bal });
        totalAssets += bal;
      }
    } else if (type === 'liability') {
      // Liability increases on Credit
      const bal = balance.credit - balance.debit;
      if (bal !== 0 || ACCOUNT_LIST.some(a => a.name === name)) {
        liabilities.push({ account: name, amount: bal });
        totalLiabilities += bal;
      }
    } else if (type === 'equity') {
      // Track separate balances dynamically
      if (name === '元入金') {
        motonirekin = balance.credit - balance.debit;
      } else if (name === '事業主借') {
        jigyounushikari = balance.credit - balance.debit;
      } else if (name === '事業主貸') {
        jigyounushikashi = balance.debit - balance.credit;
      } else {
        const bal = balance.credit - balance.debit;
        equity.push({ account: name, amount: bal });
      }
    }
  }

  // Calculate Net Income (当期純利益) = Revenues - Expenses
  const totalRevenues = revenues.reduce((sum, item) => sum + item.amount, 0);
  const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
  const netIncome = totalRevenues - totalExpenses;

  // Group equity items to present under BS
  equity.push({ account: '元入金', amount: motonirekin });
  equity.push({ account: '事業主借', amount: jigyounushikari });
  equity.push({ account: '事業主貸', amount: -jigyounushikashi }); // In BS, jigyounushikashi serves as a deduction from equity, so normally it has opposite sign. Let's list positive for presentation or actual calculations.

  // Total Equity = 元入金 + 事業主借 - 事業主貸 + 当期純利益
  const totalEquity = motonirekin + jigyounushikari - jigyounushikashi + netIncome;

  return {
    netIncome,
    totalAssets,
    totalLiabilities,
    totalEquity,
    trialBalances,
    revenues: revenues.filter(v => v.amount !== 0),
    expenses: expenses.filter(v => v.amount !== 0),
    assets: assets.filter(v => v.amount !== 0),
    liabilities: liabilities.filter(v => v.amount !== 0),
    equity: [
      { account: '元入金', amount: motonirekin },
      { account: '事業主借', amount: jigyounushikari },
      { account: '事業主貸', amount: jigyounushikashi }, // show positive balance for list
    ],
  };
}

/**
 * Generate standard CSV file contents of the journal entries
 * Matches Yayoi or general accounting soft format for easy copy-paste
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

  // Return with BOM for Excel Japanese encoding safety
  return '\uFEFF' + csvContent;
}

/**
 * Generate complete combined CSV containing Journal Entries + P/L + B/S
 */
export function exportAllToCSV(entries: JournalEntry[]): string {
  const report = calculateReport(entries);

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
  report.revenues.forEach(r => {
    output += `売上,${r.account},${r.amount}\r\n`;
  });
  output += `売上（収入）合計,,${report.revenues.reduce((s, r) => s + r.amount, 0)}\r\n\r\n`;

  output += '【必要経費（支出）の部】\r\n';
  report.expenses.forEach(x => {
    output += `必要経費,${x.account},${x.amount}\r\n`;
  });
  output += `必要経費合計,,${report.expenses.reduce((s, x) => s + x.amount, 0)}\r\n\r\n`;
  output += `当期純利益（差引儲け）,,${report.netIncome}\r\n\r\n`;

  output += '\r\n';

  // 3. 貸借対照表 (B/S) セクション
  output += '=== 3. 貸借対照表 (Balance Sheet) ===\r\n';
  output += '資産の部,金額(円),負債・純資産の部,金額(円)\r\n';
  
  const maxBsRows = Math.max(
    report.assets.length,
    report.liabilities.length + report.equity.length + 1
  );

  const rightSide: { name: string; amount: number }[] = [
    ...report.liabilities.map(l => ({ name: l.account, amount: l.amount })),
    ...report.equity.map(e => ({ name: e.account, amount: e.amount })),
    { name: '当期純利益', amount: report.netIncome }
  ];

  for (let i = 0; i < maxBsRows; i++) {
    const leftAsset = report.assets[i];
    const rightItem = rightSide[i];

    const leftStr = leftAsset ? `"${leftAsset.account}",${leftAsset.amount}` : ',';
    const rightStr = rightItem ? `"${rightItem.name}",${rightItem.amount}` : ',';

    output += `${leftStr},${rightStr}\r\n`;
  }

  output += `資産合計,${report.totalAssets},負債・純資産合計,${report.totalLiabilities + report.totalEquity}\r\n`;

  return output;
}

/**
 * Generate and download multi-sheet Excel Workbook (.xlsx)
 * Containing: Cover Summary, Journal Entries (仕訳帳), Profit & Loss (損益計算書),
 * Balance Sheet (貸借対照表), and General Ledger (総勘定元帳)
 */
export function exportToExcelWorkbook(entries: JournalEntry[], fiscalYear: string = '2026'): void {
  const report = calculateReport(entries);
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
    ['■ 決算要約 (損益サマリー)', ''],
    ['総売上高 (収入金額)', report.revenues.reduce((s, r) => s + r.amount, 0)],
    ['必要経費 合計', report.expenses.reduce((s, x) => s + x.amount, 0)],
    ['当期純利益 (所得金額)', report.netIncome],
    ['資産合計', report.totalAssets],
    ['負債・純資産合計', report.totalLiabilities + report.totalEquity],
    ['貸借一致判定', (report.totalAssets === (report.totalLiabilities + report.totalEquity)) ? '完全一致 (正常)' : '不一致あり']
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
  report.revenues.forEach(r => plData.push(['売上', r.account, r.amount]));
  plData.push(['売上高 合計', '', report.revenues.reduce((s, r) => s + r.amount, 0)]);
  plData.push(['', '', '']);
  plData.push(['【必要経費（支出）の部】', '', '']);
  report.expenses.forEach(x => plData.push(['必要経費', x.account, x.amount]));
  plData.push(['必要経費 合計', '', report.expenses.reduce((s, x) => s + x.amount, 0)]);
  plData.push(['', '', '']);
  plData.push(['【当期純利益（所得金額）】', '', report.netIncome]);

  const wsPL = XLSX.utils.aoa_to_sheet(plData);
  XLSX.utils.book_append_sheet(wb, wsPL, '3.損益計算書(PL)');

  // 4. Balance Sheet (貸借対照表 B/S)
  const bsData: (string | number)[][] = [
    ['資産の部', '金額(円)', '', '負債・純資産の部', '金額(円)'],
  ];

  const rightItems: { name: string; amount: number }[] = [
    ...report.liabilities.map(l => ({ name: l.account, amount: l.amount })),
    ...report.equity.map(e => ({ name: e.account, amount: e.amount })),
    { name: '当期純利益', amount: report.netIncome }
  ];

  const maxLen = Math.max(report.assets.length, rightItems.length);
  for (let i = 0; i < maxLen; i++) {
    const asset = report.assets[i];
    const right = rightItems[i];
    bsData.push([
      asset ? asset.account : '',
      asset ? asset.amount : '',
      '',
      right ? right.name : '',
      right ? right.amount : ''
    ]);
  }
  bsData.push([
    '資産合計',
    report.totalAssets,
    '',
    '負債・純資産合計',
    report.totalLiabilities + report.totalEquity
  ]);

  const wsBS = XLSX.utils.aoa_to_sheet(bsData);
  XLSX.utils.book_append_sheet(wb, wsBS, '4.貸借対照表(BS)');

  // 5. General Ledger (総勘定元帳 G/L)
  const usedAccounts = Array.from(new Set([
    ...entries.map(e => e.debitAccount),
    ...entries.map(e => e.creditAccount)
  ])).sort();

  const glData: (string | number)[][] = [
    ['【総勘定元帳 (General Ledger) 明細】', '', '', '', '', '', '']
  ];

  for (const acc of usedAccounts) {
    glData.push(['', '', '', '', '', '', '']);
    glData.push([`■ 勘定科目：${acc}`, '', '', '', '', '', '']);
    glData.push(['取引日', '相手勘定科目', '摘要・取引内容', '借方金額(円)', '貸方金額(円)', '差引残高(円)']);

    const accEntries = entries
      .filter(e => e.debitAccount === acc || e.creditAccount === acc)
      .sort((a, b) => a.date.localeCompare(b.date));

    const accTypeInfo = ACCOUNT_LIST.find(a => a.name === acc);
    const isDebitBalance = !accTypeInfo || accTypeInfo.type === 'asset' || accTypeInfo.type === 'expense';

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

  // Trigger download
  const fileName = `青色申告_確定申告全帳簿(総勘定元帳付き)_${fiscalYear}年度.xlsx`;
  XLSX.writeFile(wb, fileName);
}

/**
 * Dummy initial data for Japanese solo-proprietors showing typical start of year
 * plus standard transactions so they are motivated immediately on initial load.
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
    explanation: '売上がメイン口座に振り込まれました。借方が普通預金、貸方が売上となります。源泉徴収されている場合は「事業主貸」か「仮払税金」として一部を分けて計上することも可能です。'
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
    explanation: '事業用の口座から個人用の生活費などを引き落としたときは「事業主貸」勘定を使います。これは経費ではなく、純資産を減額する勘定科目です。'
  }
];
