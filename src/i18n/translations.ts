import React, { createContext, useContext } from 'react';
import { AppLanguage, AppTheme } from '../types';
import {
  getLocalizedAccountDesc,
  getLocalizedAccountGroupLabel,
  getLocalizedAccountName,
} from './accounts';

export const LANGUAGE_OPTIONS: { id: AppLanguage; nativeLabel: string; shortLabel: string }[] = [
  { id: 'ja', nativeLabel: '日本語', shortLabel: 'JA' },
  { id: 'en', nativeLabel: 'English', shortLabel: 'EN' },
  { id: 'ko', nativeLabel: '한국어', shortLabel: 'KO' },
  { id: 'zh', nativeLabel: '中文', shortLabel: 'ZH' },
];

export interface TranslationDict {
  documentTitle: string;
  headerSubtitle: string;
  autoSaveOn: string;
  savedAt: string;
  lastEntry: string;
  settingsBtn: string;
  scrollTopTitle: string;

  // KPI & Period
  netIncomeLabel: string;
  balancedBadge: string;
  balancedFull: string;
  unbalancedBadge: (diff: string) => string;
  unbalancedFull: (diff: string) => string;
  salesShort: string;
  expensesShort: string;
  journalCountLabel: string;
  periodJournalCountLabel: string;
  countUnit: string;
  totalAssetsShort: string;
  totalAssetsEnding: string;
  balanceCheckTitle: string;
  bsTotalLabel: string;
  allPeriods: string;
  fiscalYearSuffix: (y: string) => string;
  fullYearOption: string;
  monthLabel: (m: number) => string;
  yearAria: string;
  monthAria: string;

  // Navigation
  navJournal: string;
  navReport: string;
  navReportMobile: string;
  navLedger: string;
  navLedgerMobile: string;
  navDocuments: string;
  navDocumentsMobile: string;
  addEntryBtn: string;

  // Journal Tab
  searchPlaceholder: string;
  filterBtn: string;
  filterAccount: string;
  allAccounts: string;
  startDate: string;
  endDate: string;
  sortLabel: string;
  sortDesc: string;
  sortAsc: string;
  sortDescInline: string;
  sortAscInline: string;
  groupLabel: string;
  groupNone: string;
  groupMonth: string;
  groupYear: string;
  resetFilters: string;
  matchingEntriesPrefix: string;
  emptyJournalMobile: string;
  firstEntryBtn: string;
  emptyJournalDesktop: string;
  thDate: string;
  thDebit: string;
  thCredit: string;
  thAmount: string;
  thDescription: string;
  thActions: string;
  editLabel: string;
  moveToTrashLabel: string;
  balancedFooterNote: string;
  unbalancedFooterNote: (diff: string) => string;
  clearAllBtn: string;
  clearAllConfirm: string;
  groupRevenueSubtotal: string;
  groupExpenseSubtotal: string;
  movedToTrashToast: string;
  undoBtn: string;

  // Report Tab
  monthlyBsBanner: (year: string, month: number) => string;
  plSummaryTitle: string;
  totalSalesLabel: string;
  totalExpensesLabel: string;
  preDeductionIncome: string;
  preDeductionHint: string;
  bsLeftSummaryTitle: string;
  bsLeftAssetsSub: string;
  ownerDrawingsLabel: string;
  bsLeftTotalLabel: string;
  bsRightSummaryTitle: string;
  externalLiabilitiesLabel: string;
  equityAndIncomeLabel: string;
  bsRightTotalLabel: string;
  topExpensesCategory: string;
  topExpensesTitle: string;
  noExpenseEntries: string;
  plTitle: string;
  revenueSection: string;
  expenseSection: string;
  amountYen: string;
  noRevenue: string;
  noExpense: string;
  bsTitle: string;
  endingBalanceLabel: string;
  assetsSectionBs: string;
  liabilitiesEquitySectionBs: string;
  balanceYen: string;
  noAssets: string;
  balanceCheckCard: string;
  balanceCheckOk: string;
  balanceCheckNg: (diff: string) => string;
  bsTagDrawings: string;
  bsTagLiability: string;
  bsTagContribution: string;
  bsTagOpeningCapital: string;
  bsTagFromPl: string;

  // Ledger Tab
  ledgerTitle: string;
  ledgerSubtitle: string;
  ledgerGeneral: string;
  ledgerSales: string;
  ledgerExpense: string;
  ledgerBank: string;
  ledgerCash: string;
  blueAuxBook: string;
  salesLedgerTitle: string;
  salesLedgerDesc: string;
  salesLedgerTotalLabel: string;
  salesLedgerCount: (n: number) => string;
  salesDateCol: string;
  salesAccountCol: string;
  salesSettlementCol: string;
  salesAmountCol: string;
  salesEmpty: string;
  expenseLedgerTitle: string;
  expenseLedgerDesc: string;
  expenseLedgerTotalLabel: string;
  expenseLedgerCount: (n: number) => string;
  expenseDateCol: string;
  expenseAccountCol: string;
  expensePaymentCol: string;
  expenseEmpty: string;
  bankBookTitle: string;
  cashBookTitle: string;
  generalLedgerTitle: string;
  generalLedgerDesc: string;
  targetAccountLabel: string;
  ledgerDetailHeader: (acc: string) => string;
  finalBalanceLabel: string;
  counterAccountCol: string;
  debitCol: string;
  creditCol: string;
  changeCol: string;
  runningBalanceCol: string;
  ledgerEmpty: (acc: string) => string;

  // Documents Tab
  docsRetentionBadge: string;
  docsTitle: string;
  docsSubtitle: string;
  docsAddBtn: string;
  docsEmptyTitle: string;
  docsEmptyDesc: string;
  docsRetentionShort: string;
  docsExtractedLabel: string;
  docsPreviewBtn: string;
  docsMetadataOnly: string;
  docsDownloadAria: string;

  // QuickEntrySheet
  qeEditTitle: string;
  qeNewTitle: string;
  qeEditSubtitle: string;
  qeNewSubtitle: string;
  qeTabManual: string;
  qeTabAi: string;
  qeTabFile: string;
  qePresetsLabel: string;
  qePresetExpenseCash: string;
  qePresetExpenseBank: string;
  qePresetSales: string;
  qePresetDrawings: string;
  qeAmountLabel: string;
  qeDateLabel: string;
  qeDoubleEntryLabel: string;
  qeSwapBtn: string;
  qeDebitLabel: string;
  qeCreditLabel: string;
  qeDescLabel: string;
  qeDescPlaceholder: string;
  qeTaxSectionLabel: string;
  qeTaxInclHint: string;
  qeTaxExclHint: string;
  qeTaxNone: string;
  qeTax10: string;
  qeTax8: string;
  qeTaxBreakdown: (base: string, tax: string, total: string) => string;
  qeDeleteBtn: string;
  qeSaveBtn: string;
  qeRegisterBtn: string;
  qeAiPromptLabel: string;
  qeAiPromptPlaceholder: string;
  qeAiAnalyzeBtn: string;
  qeAiLoadingBtn: string;
  qeAiDraftHeader: string;
  qeAiTaxOptionsLabel: string;
  qeAiTaxMemo10: string;
  qeAiTaxSplit10: string;
  qeAiTaxSplit8: string;
  qeAiRegisterBtn: string;
  qeFileDropTitle: string;
  qeFileDropSub: string;
  qeFileVaultBadge: string;
  qeFileAnalyzing: (name: string) => string;
  qeFileAnalyzingSub: string;
  samplePrompts: { title: string; text: string }[];

  // SettingsSheet
  settingsHeader: string;
  settingsLanguageSection: string;
  settingsThemeSection: string;
  themeNames: Record<AppTheme, string>;
  themeSelected: string;
  settingsSoundSection: string;
  soundLabel: string;
  soundDesc: string;
  volumeLabel: string;
  previewSoundBtn: string;
  vibrationLabel: string;
  vibrationDesc: string;
  settingsManageSection: string;
  trashTitle: string;
  trashDesc: string;
  contactTitle: string;
  contactDesc: string;
  settingsExportSection: string;
  exportExcelTitle: string;
  exportExcelSub: string;
  exportPdfTitle: string;
  exportPdfSub: string;
  exportCsvTitle: string;
  exportCsvSub: string;
  exportJsonTitle: string;
  exportJsonSub: string;
  settingsImportSection: string;
  importDocTitle: string;
  importDocSub: string;
  importJsonTitle: string;
  importJsonSub: string;
  settingsClosingSection: string;
  closingDesc: string;
  closingRunBtn: (year: string) => string;
  closingConfirmBtn: (nextYear: number) => string;
  cancelBtn: string;
  carriedYearsLabel: string;
  undoClosingBtn: (year: string, prevYear: number) => string;
  undoAllClosingBtn: (baseYear: number) => string;
  aoShiroGuideBtn: string;
  resetSampleBtn: string;

  // TrashSheet
  trashHeader: string;
  trashSub: string;
  trashEmptyTitle: string;
  trashEmptyDesc: string;
  trashEntriesSection: (n: number) => string;
  trashDocsSection: (n: number) => string;
  trashDaysLeft: (d: number) => string;
  restoreBtn: string;
  permanentDeleteBtn: string;
  emptyTrashBtn: (n: number) => string;
  confirmEmptyTitle: string;
  confirmDeleteTitle: string;
  confirmEmptyDesc: (n: number) => string;
  confirmDeleteDesc: (label: string) => string;

  // ContactSheet
  contactHeader: string;
  contactIntro: string;
  contactNameLabel: string;
  contactOptional: string;
  contactNamePlaceholder: string;
  contactEmailLabel: string;
  contactRequired: string;
  contactCategoryLabel: string;
  contactCatBug: string;
  contactCatRequest: string;
  contactCatOther: string;
  contactMessageLabel: string;
  contactMessagePlaceholder: string;
  contactSubmitBtn: string;
  contactSubmittingBtn: string;
  contactDoneTitle: string;
  contactDoneDesc: string;
  contactRefLabel: string;
  contactBackBtn: string;
  contactErrEmailReq: string;
  contactErrEmailInvalid: string;
  contactErrCatReq: string;
  contactErrMsgReq: string;
  contactErrMsgShort: string;
  contactErrMsgLong: string;
  contactErrGeneric: string;

  // FileReviewModal
  fileModalTitle: string;
  selectAllBtn: string;
  deselectAllBtn: string;
  batchTaxMemo10: string;
  batchTaxSplit10: string;
  batchTaxSplit8: string;
  selectedLabel: string;
  totalLabel: string;
  fileModalHint: string;
  selectCol: string;
  batchConfirmBtn: (n: number) => string;

  // Footer & Legal
  footerTaxTitle: string;
  footerTaxDesc: string;
  footerEtax: string;
  footerNta: string;
  footerCopyright: string;
  legalTerms: string;
  legalDisclaimer: string;
  legalPrivacy: string;
  legalCloseBtn: string;
  aoShiroCloseBtn: string;

  // Toasts
  toastRegistered: string;
  toastUpdated: string;
  toastRestoredEntry: string;
  toastRestoredDoc: string;
  toastPermDelEntry: string;
  toastPermDelDoc: string;
  toastTrashEmptied: string;
  toastClearedAll: string;
  toastResetSample: string;
  toastResetConfirm: string;
  toastJsonDownloaded: string;
  toastJsonRestored: string;
  toastJsonInvalid: string;
  toastJsonParseErr: string;
  toastJsonImportConfirm: (n: number) => string;
  toastExcelExported: string;
  toastCsvExported: (period: string) => string;
  toastPrintOpening: string;
}

const JA: TranslationDict = {
  documentTitle: 'KAKUTEI｜AIでかんたん青色申告・複式簿記',
  headerSubtitle: '青色申告対応 複式簿記帳簿',
  autoSaveOn: '自動保存ON',
  savedAt: '保存',
  lastEntry: '最終計上',
  settingsBtn: '設定・出力',
  scrollTopTitle: 'TOPへ戻る',

  netIncomeLabel: '当期純利益（控除前所得）',
  balancedBadge: '貸借一致',
  balancedFull: '完全一致（差額 ¥0）',
  unbalancedBadge: (d) => `差額 ¥${d}`,
  unbalancedFull: (d) => `不一致（差額 ¥${d}）`,
  salesShort: '売上',
  expensesShort: '経費',
  journalCountLabel: '仕訳件数',
  periodJournalCountLabel: '対象期間の仕訳数',
  countUnit: '件',
  totalAssetsShort: '資産合計',
  totalAssetsEnding: '総資産残高',
  balanceCheckTitle: '複式簿記 貸借一致検証',
  bsTotalLabel: 'B/S合計',
  allPeriods: '全期間',
  fiscalYearSuffix: (y) => `${y}年度`,
  fullYearOption: '通年（1〜12月）',
  monthLabel: (m) => `${m}月`,
  yearAria: '対象年度',
  monthAria: '対象月',

  navJournal: '仕訳帳',
  navReport: '決算書 (PL / BS)',
  navReportMobile: '決算書',
  navLedger: '元帳・補助簿',
  navLedgerMobile: '元帳',
  navDocuments: '証憑保管庫',
  navDocumentsMobile: '証憑',
  addEntryBtn: '記帳する',

  searchPlaceholder: '摘要・勘定科目で検索...',
  filterBtn: '絞り込み',
  filterAccount: '勘定科目',
  allAccounts: 'すべての科目',
  startDate: '開始日',
  endDate: '終了日',
  sortLabel: '並び替え',
  sortDesc: '新しい順 (降順)',
  sortAsc: '古い順 (昇順)',
  sortDescInline: '日付：新しい順 ↓',
  sortAscInline: '日付：古い順 ↑',
  groupLabel: 'グループ表示',
  groupNone: '区切りなし',
  groupMonth: '月別グループ',
  groupYear: '年別グループ',
  resetFilters: '条件をリセット',
  matchingEntriesPrefix: '該当仕訳',
  emptyJournalMobile: '該当する仕訳が見つかりません。',
  firstEntryBtn: '最初の仕訳を記帳する',
  emptyJournalDesktop: '該当する仕訳が見つかりません。右下の「＋記帳する」から新しい仕訳を登録してください。',
  thDate: '取引日',
  thDebit: '借方科目',
  thCredit: '貸方科目',
  thAmount: '金額',
  thDescription: '摘要・メモ',
  thActions: '操作',
  editLabel: '編集',
  moveToTrashLabel: 'ゴミ箱へ移動',
  balancedFooterNote: '複式簿記の貸借バランスは正常に一致しています。',
  unbalancedFooterNote: (d) => `警告：貸借差額 ¥${d} が検出されています。`,
  clearAllBtn: 'すべての取引を初期化',
  clearAllConfirm: '登録済みのすべての仕訳を消去しますか？事前にJSONバックアップを推奨します。',
  groupRevenueSubtotal: '売上',
  groupExpenseSubtotal: '経費',
  movedToTrashToast: 'ゴミ箱に移動しました',
  undoBtn: '元に戻す',

  monthlyBsBanner: (year, month) =>
    `損益計算書(P/L)は ${year}年${month}月単月、貸借対照表(B/S)は期首（1月1日）〜${month}月末までの累積残高で算出しています。`,
  plSummaryTitle: '損益計算書サマリー · P/L',
  totalSalesLabel: '当期売上合計',
  totalExpensesLabel: '必要経費合計',
  preDeductionIncome: '青色申告特別控除前の所得金額',
  preDeductionHint: 'ここから青色申告特別控除（最高65万円）を控除',
  bsLeftSummaryTitle: '資産の部（青色B/S左）',
  bsLeftAssetsSub: '現金・預金・売掛金等',
  ownerDrawingsLabel: '事業主貸',
  bsLeftTotalLabel: '資産の部 合計',
  bsRightSummaryTitle: '負債・資本の部（青色B/S右）',
  externalLiabilitiesLabel: '外部負債合計',
  equityAndIncomeLabel: '元入金・事業主借・所得',
  bsRightTotalLabel: '負債・資本の部 合計',
  topExpensesCategory: '経費カテゴリ構成 · Top 5 Expenses',
  topExpensesTitle: '支出トップ科目の割合と金額',
  noExpenseEntries: '対象期間の経費仕訳がありません。',
  plTitle: '損益計算書 (P/L)',
  revenueSection: '売上（収入）の部',
  expenseSection: '必要経費の部',
  amountYen: '金額 (円)',
  noRevenue: '売上なし',
  noExpense: '経費計上なし',
  bsTitle: '貸借対照表 (B/S・青色様式)',
  endingBalanceLabel: '期末残高',
  assetsSectionBs: '資産の部（事業主貸を含む）',
  liabilitiesEquitySectionBs: '負債・資本の部',
  balanceYen: '残高 (円)',
  noAssets: '資産なし',
  balanceCheckCard: '貸借一致検証',
  balanceCheckOk: '差額 ¥0（完全一致）',
  balanceCheckNg: (d) => `差額 ¥${d}（要確認）`,
  bsTagDrawings: '個人生活費等への引出',
  bsTagLiability: '負債',
  bsTagContribution: '個人資金の預入',
  bsTagOpeningCapital: '期首資本',
  bsTagFromPl: 'P/Lより転記',

  ledgerTitle: '元帳・補助簿',
  ledgerSubtitle: '青色申告に必要な総勘定元帳・売上帳・経費帳・預金/現金出納帳を確認できます。',
  ledgerGeneral: '総勘定元帳',
  ledgerSales: '売上帳',
  ledgerExpense: '経費帳',
  ledgerBank: '預金出納帳',
  ledgerCash: '現金出納帳',
  blueAuxBook: '青色申告 補助簿',
  salesLedgerTitle: '売上帳 (Sales Ledger)',
  salesLedgerDesc: '売上・雑収入の発生日、決済口座、金額を時系列で集計します（売上戻し・値引も自動控除）。',
  salesLedgerTotalLabel: '対象期間 累計売上',
  salesLedgerCount: (n) => `${n} 件の売上取引`,
  salesDateCol: '売上日',
  salesAccountCol: '勘定科目',
  salesSettlementCol: '回収・決済先',
  salesAmountCol: '金額 (円)',
  salesEmpty: '対象期間の売上・雑収入仕訳はまだありません。',
  expenseLedgerTitle: '経費帳 (Expense Ledger)',
  expenseLedgerDesc: 'すべての必要経費を時系列で集計します（返金・家事按分戻しも自動控除）。',
  expenseLedgerTotalLabel: '対象期間 経費合計',
  expenseLedgerCount: (n) => `${n} 件の経費明細`,
  expenseDateCol: '発生日',
  expenseAccountCol: '経費科目',
  expensePaymentCol: '支払手段',
  expenseEmpty: '対象期間の経費仕訳はまだありません。',
  bankBookTitle: '預金出納帳（普通預金）',
  cashBookTitle: '現金出納帳（現金）',
  generalLedgerTitle: '総勘定元帳（科目別明細）',
  generalLedgerDesc: '勘定科目ごとの増減と残高推移を確認できます。',
  targetAccountLabel: '対象科目',
  ledgerDetailHeader: (acc) => `元帳記帳明細（${acc}）`,
  finalBalanceLabel: '最終残高',
  counterAccountCol: '相手勘定科目',
  debitCol: '借方',
  creditCol: '貸方',
  changeCol: '増減',
  runningBalanceCol: '残高',
  ledgerEmpty: (acc) => `「${acc}」に関する仕訳はまだありません。`,

  docsRetentionBadge: '電子帳簿保存法・所得税法 法定保存期間 原則7年間',
  docsTitle: '証憑データ保管庫',
  docsSubtitle: '読み込んだ領収書画像・請求書PDF・Excelファイルを一覧保管します。',
  docsAddBtn: '書類を追加',
  docsEmptyTitle: '保管されている証憑書類はありません',
  docsEmptyDesc: '領収書写真やPDFを読み込むと自動でここに保管されます。',
  docsRetentionShort: '7年保管',
  docsExtractedLabel: '抽出された仕訳',
  docsPreviewBtn: 'プレビュー',
  docsMetadataOnly: 'メタデータ保管中',
  docsDownloadAria: 'ダウンロード',

  qeEditTitle: '仕訳を編集',
  qeNewTitle: '記帳する',
  qeEditSubtitle: '日付・金額・科目・摘要を修正できます',
  qeNewSubtitle: '手入力・AI文章・書類読込を切り替え',
  qeTabManual: '手入力',
  qeTabAi: 'AI文章',
  qeTabFile: '書類読込',
  qePresetsLabel: 'よく使うパターン',
  qePresetExpenseCash: '経費（現金）',
  qePresetExpenseBank: '経費（口座）',
  qePresetSales: '売上入金',
  qePresetDrawings: '生活費引出',
  qeAmountLabel: '金額 (円)',
  qeDateLabel: '取引日付',
  qeDoubleEntryLabel: '借方・貸方（複式仕訳）',
  qeSwapBtn: '左右入替',
  qeDebitLabel: '借方（費用・入金先）',
  qeCreditLabel: '貸方（支払元・売上）',
  qeDescLabel: '摘要・取引先メモ',
  qeDescPlaceholder: '例：文具購入、カフェ打合せ、デザイン売上など',
  qeTaxSectionLabel: '消費税の経理方式',
  qeTaxInclHint: '税込1行で記帳',
  qeTaxExclHint: '本体＋仮払消費税の2行記帳',
  qeTaxNone: '税込（標準）',
  qeTax10: '税抜 10%',
  qeTax8: '税抜 8%',
  qeTaxBreakdown: (b, t, tot) => `本体 ¥${b} ＋ 仮払消費税 ¥${t} ＝ 合計 ¥${tot}`,
  qeDeleteBtn: '削除',
  qeSaveBtn: '変更を保存する',
  qeRegisterBtn: '仕訳を登録する',
  qeAiPromptLabel: '取引メモを自然な日本語で入力',
  qeAiPromptPlaceholder: '例：6月18日、カフェで取引先と打ち合わせ。現金で1,320円支払った。',
  qeAiAnalyzeBtn: '文章から仕訳を作成する',
  qeAiLoadingBtn: 'AIが仕訳を解析中...',
  qeAiDraftHeader: 'AI仕訳候補（編集して登録できます）',
  qeAiTaxOptionsLabel: '消費税オプション（残高ズレ防止対応）',
  qeAiTaxMemo10: '税込メモ追記 (10%)',
  qeAiTaxSplit10: '税抜10%で2行記帳',
  qeAiTaxSplit8: '税抜8%で2行記帳',
  qeAiRegisterBtn: 'この仕訳を帳簿に登録する',
  qeFileDropTitle: 'タップして領収書・書類を選択',
  qeFileDropSub: '写真 (.jpg / .png) ・ 請求書PDF ・ Excel (.xlsx) ・ CSV',
  qeFileVaultBadge: '証憑保管庫（7年保存）にも同時保存',
  qeFileAnalyzing: (name) => `「${name}」をAI解析中...`,
  qeFileAnalyzingSub: '金額・日付・店舗名を自動で読み取っています',
  samplePrompts: [
    { title: '消耗品購入', text: '2026/06/18 セブンイレブンでノートとペンを合計350円、個人の財布から自己負担で購入。' },
    { title: '売上入金', text: 'システム開発案件の報酬として、株式会社ABCより450,000円が事業用の普通預金口座に振り込まれました。' },
    { title: '通信費・サーバー', text: '2026年6月10日、クラウドサーバー費用5,500円が事業用の普通預金から引き落とされました。' },
    { title: '打ち合わせ交通費', text: '客先打ち合わせの往復電車賃1,180円を現金で支払いました。' },
  ],

  settingsHeader: 'KAKUTEI 設定・メニュー',
  settingsLanguageSection: '言語 / Language',
  settingsThemeSection: 'テーマカラー（5色）',
  themeNames: {
    greige: 'グレージュ',
    'cool-gray': 'クールグレー',
    light: 'シンプルホワイト',
    'muted-green': 'くすみグリーン',
    dark: 'ダークモード',
  },
  themeSelected: '選択中',
  settingsSoundSection: 'サウンド・フィードバック',
  soundLabel: '効果音',
  soundDesc: 'タップ・完了・削除などの操作音',
  volumeLabel: '音量',
  previewSoundBtn: '試聴',
  vibrationLabel: 'バイブレーション',
  vibrationDesc: '対応端末での軽い触覚フィードバック',
  settingsManageSection: '管理・サポート',
  trashTitle: 'ゴミ箱',
  trashDesc: '削除から30日以内の仕訳・証憑を復元',
  contactTitle: 'お問い合わせ',
  contactDesc: '不具合報告・機能のご要望を送る',
  settingsExportSection: '帳簿データ保存・出力',
  exportExcelTitle: 'Excel保存',
  exportExcelSub: '.xlsx 完全版',
  exportPdfTitle: '印刷・PDF保存',
  exportPdfSub: '確定申告用',
  exportCsvTitle: 'CSV一括出力',
  exportCsvSub: '仕訳・PL・BS',
  exportJsonTitle: 'JSON保存',
  exportJsonSub: 'バックアップ',
  settingsImportSection: 'ファイル読込',
  importDocTitle: '書類・領収書',
  importDocSub: '写真/PDF/Excel',
  importJsonTitle: 'JSON復元',
  importJsonSub: 'バックアップ読込',
  settingsClosingSection: '年度繰越処理',
  closingDesc: '年度末の全資産（現金・普通預金・売掛金・仮払消費税・備品等）と全負債（買掛金・未払金・借入金・預り金等）の残高を集計し、翌年度の期首残高および新元入金へ正確に繰り越します。',
  closingRunBtn: (y) => `${y}年度を繰越`,
  closingConfirmBtn: (ny) => `${ny}年度へ実行`,
  cancelBtn: 'やめる',
  carriedYearsLabel: '繰越済みの年度',
  undoClosingBtn: (y, py) => `${y}年度の繰越を元に戻す（${py}年度へ）`,
  undoAllClosingBtn: (by) => `繰越をすべて取り消して${by}年度へ戻す`,
  aoShiroGuideBtn: '青色・白色の違い',
  resetSampleBtn: 'サンプルへ戻す',

  trashHeader: 'ゴミ箱',
  trashSub: '削除から30日経過した項目は自動で完全削除されます',
  trashEmptyTitle: 'ゴミ箱は空です',
  trashEmptyDesc: '削除した仕訳や証憑書類はここに30日間保管され、いつでも元に戻せます。',
  trashEntriesSection: (n) => `削除された仕訳 (${n}件)`,
  trashDocsSection: (n) => `削除された証憑書類 (${n}件)`,
  trashDaysLeft: (d) => `あと${d}日で削除`,
  restoreBtn: '復元',
  permanentDeleteBtn: '完全に削除',
  emptyTrashBtn: (n) => `ゴミ箱を空にする (${n}件)`,
  confirmEmptyTitle: 'ゴミ箱を空にしますか？',
  confirmDeleteTitle: '完全に削除しますか？',
  confirmEmptyDesc: (n) => `ゴミ箱内の ${n} 件のデータをすべて完全に削除します。この操作は取り消せません。`,
  confirmDeleteDesc: (l) => `${l} を完全に削除します。この操作は取り消せません。`,

  contactHeader: 'お問い合わせ',
  contactIntro: '不具合のご報告や機能のご要望など、お気軽にお送りください。',
  contactNameLabel: 'お名前',
  contactOptional: '（任意）',
  contactNamePlaceholder: '例：山田 太郎',
  contactEmailLabel: 'メールアドレス',
  contactRequired: '必須',
  contactCategoryLabel: 'お問い合わせの種類',
  contactCatBug: '不具合の報告',
  contactCatRequest: '機能のご要望',
  contactCatOther: 'その他のお問い合わせ',
  contactMessageLabel: 'お問い合わせ内容',
  contactMessagePlaceholder: '発生した状況やご要望をできるだけ詳しくご記入ください。',
  contactSubmitBtn: '送信する',
  contactSubmittingBtn: '送信中...',
  contactDoneTitle: 'お問い合わせを受け付けました',
  contactDoneDesc: 'ご連絡ありがとうございます。内容を確認のうえ、入力いただいたメールアドレス宛にご返信いたします。',
  contactRefLabel: '受付番号',
  contactBackBtn: 'アプリに戻る',
  contactErrEmailReq: 'メールアドレスを入力してください。',
  contactErrEmailInvalid: '正しいメールアドレスの形式で入力してください。',
  contactErrCatReq: 'お問い合わせの種類を選択してください。',
  contactErrMsgReq: 'お問い合わせ内容を入力してください。',
  contactErrMsgShort: 'お問い合わせ内容は5文字以上で入力してください。',
  contactErrMsgLong: 'お問い合わせ内容は3,000文字以内で入力してください。',
  contactErrGeneric: '送信に失敗しました。時間をおいて再度お試しください。',

  fileModalTitle: 'ファイル読み取り仕訳の確認',
  selectAllBtn: 'すべて選択',
  deselectAllBtn: '全選択を解除',
  batchTaxMemo10: '内税10%メモ追記',
  batchTaxSplit10: '税抜10%（2行分離）',
  batchTaxSplit8: '税抜8%（2行分離）',
  selectedLabel: '選択',
  totalLabel: '合計',
  fileModalHint: 'AIが抽出した仕訳候補です。日付・勘定科目・金額・摘要を確認・修正して一括登録してください。',
  selectCol: '選択',
  batchConfirmBtn: (n) => `選択した ${n} 件を帳簿に一括登録`,

  footerTaxTitle: '確定申告の提出先・作成窓口',
  footerTaxDesc: '右上の設定メニューから Excel（.xlsx）・CSV・PDF・JSON バックアップをいつでも出力できます。',
  footerEtax: '国税庁 e-Tax',
  footerNta: '確定申告書等作成コーナー',
  footerCopyright: '© 2026 KAKUTEI. 青色申告（最大65万円控除）・白色申告対応 複式簿記アプリ',
  legalTerms: '利用規約',
  legalDisclaimer: '免責事項',
  legalPrivacy: 'プライバシーポリシー',
  legalCloseBtn: '確認して閉じる',
  aoShiroCloseBtn: '理解しました（閉じる）',

  toastRegistered: '仕訳を帳簿に登録しました！',
  toastUpdated: '仕訳を更新しました。',
  toastRestoredEntry: '仕訳をゴミ箱から復元しました。',
  toastRestoredDoc: '証憑書類をゴミ箱から復元しました。',
  toastPermDelEntry: '仕訳を完全に削除しました。',
  toastPermDelDoc: '証憑書類を完全に削除しました。',
  toastTrashEmptied: 'ゴミ箱を空にしました。',
  toastClearedAll: 'すべての仕訳データをクリアしました。',
  toastResetSample: '初期サンプルデータにリセットしました。',
  toastResetConfirm: 'すべての仕訳データを初期サンプルデータ（9件）に戻しますか？現在の作業内容は失われます。',
  toastJsonDownloaded: 'JSONバックアップファイルをダウンロードしました。',
  toastJsonRestored: 'バックアップデータから復元されました！',
  toastJsonInvalid: 'フォーマットが不正か、借方・貸方金額が不一致の仕訳が含まれています。',
  toastJsonParseErr: 'ファイルの解析に失敗しました。正しいJSONファイルかご確認ください。',
  toastJsonImportConfirm: (n) => `${n}件の仕訳データを読み込みます。既存のデータは置き換えられますがよろしいですか？`,
  toastExcelExported: '表紙・仕訳帳・PL・BS・総勘定元帳を含むExcelワークブックを出力しました！',
  toastCsvExported: (p) => `${p}の仕訳帳・PL・BS一括CSVを出力しました！`,
  toastPrintOpening: '印刷・PDF保存のプレビュー画面を開きます。',
};

const EN: TranslationDict = {
  documentTitle: 'KAKUTEI | Blue Return Double-Entry Bookkeeping',
  headerSubtitle: 'Blue Return Double-Entry Ledger',
  autoSaveOn: 'Auto-Save ON',
  savedAt: 'Saved',
  lastEntry: 'Latest',
  settingsBtn: 'Settings',
  scrollTopTitle: 'Back to top',

  netIncomeLabel: 'Net Income (Pre-Deduction)',
  balancedBadge: 'Balanced',
  balancedFull: 'Balanced (Diff ¥0)',
  unbalancedBadge: (d) => `Diff ¥${d}`,
  unbalancedFull: (d) => `Unbalanced (Diff ¥${d})`,
  salesShort: 'Sales',
  expensesShort: 'Expenses',
  journalCountLabel: 'Entries',
  periodJournalCountLabel: 'Entries in Period',
  countUnit: '',
  totalAssetsShort: 'Assets',
  totalAssetsEnding: 'Ending Assets',
  balanceCheckTitle: 'Double-Entry Balance Check',
  bsTotalLabel: 'B/S Total',
  allPeriods: 'All Years',
  fiscalYearSuffix: (y) => `FY ${y}`,
  fullYearOption: 'Full Year (Jan–Dec)',
  monthLabel: (m) => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] || `M${m}`,
  yearAria: 'Fiscal Year',
  monthAria: 'Month',

  navJournal: 'Journal',
  navReport: 'Statements (P/L · B/S)',
  navReportMobile: 'Reports',
  navLedger: 'Ledgers',
  navLedgerMobile: 'Ledgers',
  navDocuments: 'Receipts Vault',
  navDocumentsMobile: 'Vault',
  addEntryBtn: 'New Entry',

  searchPlaceholder: 'Search description or account...',
  filterBtn: 'Filter',
  filterAccount: 'Account',
  allAccounts: 'All Accounts',
  startDate: 'Start Date',
  endDate: 'End Date',
  sortLabel: 'Sort By',
  sortDesc: 'Newest First',
  sortAsc: 'Oldest First',
  sortDescInline: 'Date: Newest ↓',
  sortAscInline: 'Date: Oldest ↑',
  groupLabel: 'Group By',
  groupNone: 'No Grouping',
  groupMonth: 'By Month',
  groupYear: 'By Year',
  resetFilters: 'Reset Filters',
  matchingEntriesPrefix: 'Showing',
  emptyJournalMobile: 'No matching journal entries found.',
  firstEntryBtn: 'Record First Entry',
  emptyJournalDesktop: 'No matching entries. Click "+ New Entry" at bottom-right to add a transaction.',
  thDate: 'Date',
  thDebit: 'Debit',
  thCredit: 'Credit',
  thAmount: 'Amount',
  thDescription: 'Description',
  thActions: 'Actions',
  editLabel: 'Edit',
  moveToTrashLabel: 'Move to Trash',
  balancedFooterNote: 'Double-entry debits and credits are fully balanced.',
  unbalancedFooterNote: (d) => `Warning: Balance discrepancy of ¥${d} detected.`,
  clearAllBtn: 'Clear All Entries',
  clearAllConfirm: 'Delete all journal entries? We recommend saving a JSON backup first.',
  groupRevenueSubtotal: 'Sales',
  groupExpenseSubtotal: 'Expenses',
  movedToTrashToast: 'Moved to Trash',
  undoBtn: 'Undo',

  monthlyBsBanner: (year, month) =>
    `P/L shows ${year}-${String(month).padStart(2, '0')} only; B/S calculates cumulative balances from Jan 1 through month-end.`,
  plSummaryTitle: 'Profit & Loss Summary · P/L',
  totalSalesLabel: 'Total Revenue',
  totalExpensesLabel: 'Total Expenses',
  preDeductionIncome: 'Pre-Deduction Net Income',
  preDeductionHint: 'Before Blue Return Special Deduction (up to ¥650,000)',
  bsLeftSummaryTitle: 'Assets Side (Blue Return B/S Left)',
  bsLeftAssetsSub: 'Cash, Bank, Receivables, etc.',
  ownerDrawingsLabel: 'Owner Drawings',
  bsLeftTotalLabel: 'Total Assets Side',
  bsRightSummaryTitle: 'Liabilities & Equity (B/S Right)',
  externalLiabilitiesLabel: 'Total Liabilities',
  equityAndIncomeLabel: 'Capital, Contributions & Income',
  bsRightTotalLabel: 'Total Liabilities & Equity',
  topExpensesCategory: 'Expense Breakdown · Top 5',
  topExpensesTitle: 'Top Spending Categories',
  noExpenseEntries: 'No expenses recorded in this period.',
  plTitle: 'Profit & Loss Statement (P/L)',
  revenueSection: 'Revenue',
  expenseSection: 'Expenses',
  amountYen: 'Amount (JPY)',
  noRevenue: 'No revenue',
  noExpense: 'No expenses',
  bsTitle: 'Balance Sheet (Blue Return Format)',
  endingBalanceLabel: 'Ending Balance',
  assetsSectionBs: 'Assets (incl. Owner Drawings)',
  liabilitiesEquitySectionBs: 'Liabilities & Equity',
  balanceYen: 'Balance (JPY)',
  noAssets: 'No assets',
  balanceCheckCard: 'Balance Verification',
  balanceCheckOk: 'Diff ¥0 (Balanced)',
  balanceCheckNg: (d) => `Diff ¥${d} (Check Entries)`,
  bsTagDrawings: 'Personal Withdrawals',
  bsTagLiability: 'Liability',
  bsTagContribution: 'Personal Funds In',
  bsTagOpeningCapital: 'Start of Year',
  bsTagFromPl: 'From P/L',

  ledgerTitle: 'General & Subsidiary Ledgers',
  ledgerSubtitle: 'Inspect General Ledger, Sales Ledger, Expense Ledger, Bank Book, and Cash Book.',
  ledgerGeneral: 'General Ledger',
  ledgerSales: 'Sales Ledger',
  ledgerExpense: 'Expense Ledger',
  ledgerBank: 'Bank Book',
  ledgerCash: 'Cash Book',
  blueAuxBook: 'Subsidiary Book',
  salesLedgerTitle: 'Sales Ledger',
  salesLedgerDesc: 'Chronological log of all sales and miscellaneous income (net of returns/allowances).',
  salesLedgerTotalLabel: 'Period Total Sales',
  salesLedgerCount: (n) => `${n} sales transactions`,
  salesDateCol: 'Date',
  salesAccountCol: 'Account',
  salesSettlementCol: 'Settlement',
  salesAmountCol: 'Amount (JPY)',
  salesEmpty: 'No revenue entries in this period.',
  expenseLedgerTitle: 'Expense Ledger',
  expenseLedgerDesc: 'Chronological log of all business expenses (net of refunds/adjustments).',
  expenseLedgerTotalLabel: 'Period Total Expenses',
  expenseLedgerCount: (n) => `${n} expense items`,
  expenseDateCol: 'Date',
  expenseAccountCol: 'Expense Account',
  expensePaymentCol: 'Paid Via',
  expenseEmpty: 'No expense entries in this period.',
  bankBookTitle: 'Bank Book (Bank Account)',
  cashBookTitle: 'Cash Book (Cash)',
  generalLedgerTitle: 'General Ledger (By Account)',
  generalLedgerDesc: 'Track debits, credits, and running balances for any account.',
  targetAccountLabel: 'Account',
  ledgerDetailHeader: (acc) => `Ledger Detail (${acc})`,
  finalBalanceLabel: 'Ending Balance',
  counterAccountCol: 'Counter Account',
  debitCol: 'Debit',
  creditCol: 'Credit',
  changeCol: 'Change',
  runningBalanceCol: 'Balance',
  ledgerEmpty: (acc) => `No entries found for "${acc}".`,

  docsRetentionBadge: 'Electronic Bookkeeping Act · 7-Year Statutory Retention',
  docsTitle: 'Receipt & Document Vault',
  docsSubtitle: 'Store uploaded receipt photos, PDF invoices, and Excel spreadsheets securely.',
  docsAddBtn: 'Upload Document',
  docsEmptyTitle: 'No stored documents yet',
  docsEmptyDesc: 'Uploaded receipt photos and PDFs will automatically appear here.',
  docsRetentionShort: '7-Yr Keep',
  docsExtractedLabel: 'Extracted Entries',
  docsPreviewBtn: 'Preview',
  docsMetadataOnly: 'Metadata Only',
  docsDownloadAria: 'Download',

  qeEditTitle: 'Edit Entry',
  qeNewTitle: 'New Entry',
  qeEditSubtitle: 'Modify date, amount, accounts, or memo',
  qeNewSubtitle: 'Switch between Manual, AI Text, or Document Scan',
  qeTabManual: 'Manual',
  qeTabAi: 'AI Text',
  qeTabFile: 'Scan File',
  qePresetsLabel: 'Quick Presets',
  qePresetExpenseCash: 'Expense (Cash)',
  qePresetExpenseBank: 'Expense (Bank)',
  qePresetSales: 'Sales Deposit',
  qePresetDrawings: 'Living Expense',
  qeAmountLabel: 'Amount (JPY)',
  qeDateLabel: 'Transaction Date',
  qeDoubleEntryLabel: 'Debit / Credit (Double Entry)',
  qeSwapBtn: 'Swap',
  qeDebitLabel: 'Debit (Expense / Inflow)',
  qeCreditLabel: 'Credit (Payment / Revenue)',
  qeDescLabel: 'Description / Vendor',
  qeDescPlaceholder: 'e.g., Stationery, client coffee meeting, design fee',
  qeTaxSectionLabel: 'Consumption Tax Method',
  qeTaxInclHint: 'Tax-inclusive (1 row)',
  qeTaxExclHint: 'Tax-exclusive (2 rows w/ Input Tax)',
  qeTaxNone: 'Tax Incl.',
  qeTax10: 'Excl. 10%',
  qeTax8: 'Excl. 8%',
  qeTaxBreakdown: (b, t, tot) => `Base ¥${b} + Input Tax ¥${t} = Total ¥${tot}`,
  qeDeleteBtn: 'Delete',
  qeSaveBtn: 'Save Changes',
  qeRegisterBtn: 'Record Entry',
  qeAiPromptLabel: 'Describe the transaction naturally',
  qeAiPromptPlaceholder: 'e.g., June 18, paid ¥1,320 cash at cafe for client meeting.',
  qeAiAnalyzeBtn: 'Generate Entry with AI',
  qeAiLoadingBtn: 'AI is analyzing...',
  qeAiDraftHeader: 'AI Suggested Entry (Editable)',
  qeAiTaxOptionsLabel: 'Tax Options (Zero Balance Drift)',
  qeAiTaxMemo10: 'Add 10% Tax Memo',
  qeAiTaxSplit10: 'Split 10% (2 Rows)',
  qeAiTaxSplit8: 'Split 8% (2 Rows)',
  qeAiRegisterBtn: 'Add Entry to Ledger',
  qeFileDropTitle: 'Tap to Select Receipt or Document',
  qeFileDropSub: 'Photo (.jpg / .png) · PDF Invoice · Excel (.xlsx) · CSV',
  qeFileVaultBadge: 'Also saved to 7-Year Receipt Vault',
  qeFileAnalyzing: (name) => `Analyzing "${name}"...`,
  qeFileAnalyzingSub: 'Extracting total amount, date, and vendor name',
  samplePrompts: [
    { title: 'Supplies', text: '2026/06/18 Bought notebooks and pens at 7-Eleven for ¥350 using personal cash.' },
    { title: 'Sales Deposit', text: 'Received ¥450,000 bank transfer from ABC Corp into business bank account for software development.' },
    { title: 'Cloud Server', text: '2026-06-10 Paid ¥5,500 from business bank account for cloud server hosting.' },
    { title: 'Train Fare', text: 'Paid ¥1,180 cash for round-trip train fare to client office.' },
  ],

  settingsHeader: 'KAKUTEI Settings',
  settingsLanguageSection: 'Language / 言語',
  settingsThemeSection: 'Theme Color (5 Themes)',
  themeNames: {
    greige: 'Greige',
    'cool-gray': 'Cool Gray',
    light: 'Simple White',
    'muted-green': 'Muted Green',
    dark: 'Dark Mode',
  },
  themeSelected: 'Active',
  settingsSoundSection: 'Sound & Haptics',
  soundLabel: 'Sound Effects',
  soundDesc: 'Tap, success, and delete feedback sounds',
  volumeLabel: 'Volume',
  previewSoundBtn: 'Test',
  vibrationLabel: 'Vibration',
  vibrationDesc: 'Subtle haptic feedback on supported devices',
  settingsManageSection: 'Manage & Support',
  trashTitle: 'Trash',
  trashDesc: 'Restore deleted entries or receipts within 30 days',
  contactTitle: 'Contact Us',
  contactDesc: 'Report bugs or request features',
  settingsExportSection: 'Export & Backup',
  exportExcelTitle: 'Export Excel',
  exportExcelSub: '.xlsx Full Workbook',
  exportPdfTitle: 'Print / PDF',
  exportPdfSub: 'Tax Filing Format',
  exportCsvTitle: 'Export CSV',
  exportCsvSub: 'Journal · P/L · B/S',
  exportJsonTitle: 'Save JSON',
  exportJsonSub: 'Backup File',
  settingsImportSection: 'Import Files',
  importDocTitle: 'Receipt / Doc',
  importDocSub: 'Photo / PDF / Excel',
  importJsonTitle: 'Restore JSON',
  importJsonSub: 'Load Backup',
  settingsClosingSection: 'Year-End Carry-Forward',
  closingDesc: 'Calculates ending balances of all assets and liabilities and carries them forward as opening balances and Opening Capital for the next fiscal year.',
  closingRunBtn: (y) => `Close FY ${y}`,
  closingConfirmBtn: (ny) => `Carry to FY ${ny}`,
  cancelBtn: 'Cancel',
  carriedYearsLabel: 'Carried-over years',
  undoClosingBtn: (y, py) => `Undo FY ${y} Carry-Over (Back to ${py})`,
  undoAllClosingBtn: (by) => `Undo All Carry-Overs (Back to ${by})`,
  aoShiroGuideBtn: 'Blue vs White Return',
  resetSampleBtn: 'Reset Sample Data',

  trashHeader: 'Trash',
  trashSub: 'Items are permanently deleted 30 days after removal',
  trashEmptyTitle: 'Trash is empty',
  trashEmptyDesc: 'Deleted journal entries and documents are kept here for 30 days.',
  trashEntriesSection: (n) => `Deleted Entries (${n})`,
  trashDocsSection: (n) => `Deleted Documents (${n})`,
  trashDaysLeft: (d) => `${d}d left`,
  restoreBtn: 'Restore',
  permanentDeleteBtn: 'Delete Forever',
  emptyTrashBtn: (n) => `Empty Trash (${n})`,
  confirmEmptyTitle: 'Empty Trash?',
  confirmDeleteTitle: 'Permanently delete?',
  confirmEmptyDesc: (n) => `Permanently delete all ${n} items in Trash. This cannot be undone.`,
  confirmDeleteDesc: (l) => `Permanently delete ${l}. This action cannot be undone.`,

  contactHeader: 'Contact Us',
  contactIntro: 'Feel free to send bug reports, feedback, or feature requests.',
  contactNameLabel: 'Name',
  contactOptional: '(Optional)',
  contactNamePlaceholder: 'e.g., Taro Yamada',
  contactEmailLabel: 'Email',
  contactRequired: 'Required',
  contactCategoryLabel: 'Category',
  contactCatBug: 'Bug Report',
  contactCatRequest: 'Feature Request',
  contactCatOther: 'Other Inquiry',
  contactMessageLabel: 'Message',
  contactMessagePlaceholder: 'Please describe your issue or request in detail.',
  contactSubmitBtn: 'Send',
  contactSubmittingBtn: 'Sending...',
  contactDoneTitle: 'Inquiry Received',
  contactDoneDesc: 'Thank you for contacting us. We will review your message and reply to your email.',
  contactRefLabel: 'Reference ID',
  contactBackBtn: 'Back to App',
  contactErrEmailReq: 'Please enter your email address.',
  contactErrEmailInvalid: 'Please enter a valid email address.',
  contactErrCatReq: 'Please select a category.',
  contactErrMsgReq: 'Please enter your message.',
  contactErrMsgShort: 'Please enter at least 5 characters.',
  contactErrMsgLong: 'Message must be 3,000 characters or less.',
  contactErrGeneric: 'Failed to send. Please try again later.',

  fileModalTitle: 'Review Extracted Entries',
  selectAllBtn: 'Select All',
  deselectAllBtn: 'Deselect All',
  batchTaxMemo10: 'Add 10% Tax Memo',
  batchTaxSplit10: 'Split 10% (2 Rows)',
  batchTaxSplit8: 'Split 8% (2 Rows)',
  selectedLabel: 'Selected',
  totalLabel: 'Total',
  fileModalHint: 'Review and edit the AI-extracted entries before batch-recording them into your ledger.',
  selectCol: 'Pick',
  batchConfirmBtn: (n) => `Record ${n} Selected Entries`,

  footerTaxTitle: 'Japan Tax Filing Portals',
  footerTaxDesc: 'Export Excel (.xlsx), CSV, PDF, or JSON backups anytime from Settings.',
  footerEtax: 'NTA e-Tax Portal',
  footerNta: 'NTA Tax Return Corner',
  footerCopyright: '© 2026 KAKUTEI. Double-Entry Bookkeeping for Japan Blue & White Tax Returns',
  legalTerms: 'Terms',
  legalDisclaimer: 'Disclaimer',
  legalPrivacy: 'Privacy Policy',
  legalCloseBtn: 'Close',
  aoShiroCloseBtn: 'Got it (Close)',

  toastRegistered: 'Journal entry recorded!',
  toastUpdated: 'Journal entry updated.',
  toastRestoredEntry: 'Entry restored from Trash.',
  toastRestoredDoc: 'Document restored from Trash.',
  toastPermDelEntry: 'Entry permanently deleted.',
  toastPermDelDoc: 'Document permanently deleted.',
  toastTrashEmptied: 'Trash emptied.',
  toastClearedAll: 'All journal entries cleared.',
  toastResetSample: 'Reset to initial sample entries.',
  toastResetConfirm: 'Reset all entries back to the 9 initial sample entries? Current entries will be lost.',
  toastJsonDownloaded: 'JSON backup downloaded.',
  toastJsonRestored: 'Restored from JSON backup!',
  toastJsonInvalid: 'Invalid format or unbalanced debit/credit amounts found.',
  toastJsonParseErr: 'Failed to parse JSON file. Please check the file.',
  toastJsonImportConfirm: (n) => `Load ${n} entries? Existing entries will be replaced.`,
  toastExcelExported: 'Exported full Excel workbook (Cover, Journal, P/L, B/S, General Ledger)!',
  toastCsvExported: (p) => `Exported combined CSV for ${p}!`,
  toastPrintOpening: 'Opening Print / Save as PDF preview...',
};

const KO: TranslationDict = {
  documentTitle: 'KAKUTEI | AI 청색신고 · 복식부기 장부',
  headerSubtitle: '청색신고 대응 복식부기 장부',
  autoSaveOn: '자동저장 ON',
  savedAt: '저장',
  lastEntry: '최근기장',
  settingsBtn: '설정 · 출력',
  scrollTopTitle: '맨 위로',

  netIncomeLabel: '당기순이익 (공제 전 소득)',
  balancedBadge: '대차일치',
  balancedFull: '완전 일치 (차액 ¥0)',
  unbalancedBadge: (d) => `차액 ¥${d}`,
  unbalancedFull: (d) => `불일치 (차액 ¥${d})`,
  salesShort: '매출',
  expensesShort: '경비',
  journalCountLabel: '분개 건수',
  periodJournalCountLabel: '해당 기간 분개 수',
  countUnit: '건',
  totalAssetsShort: '자산 합계',
  totalAssetsEnding: '총자산 잔액',
  balanceCheckTitle: '복식부기 대차일치 검증',
  bsTotalLabel: 'B/S 합계',
  allPeriods: '전체 기간',
  fiscalYearSuffix: (y) => `${y}년도`,
  fullYearOption: '연간 (1~12월)',
  monthLabel: (m) => `${m}월`,
  yearAria: '대상 연도',
  monthAria: '대상 월',

  navJournal: '분개장',
  navReport: '결산서 (PL / BS)',
  navReportMobile: '결산서',
  navLedger: '원장 · 보조부',
  navLedgerMobile: '원장',
  navDocuments: '증빙 보관함',
  navDocumentsMobile: '증빙',
  addEntryBtn: '기장하기',

  searchPlaceholder: '적요 또는 계정과목 검색...',
  filterBtn: '필터',
  filterAccount: '계정과목',
  allAccounts: '모든 과목',
  startDate: '시작일',
  endDate: '종료일',
  sortLabel: '정렬',
  sortDesc: '최신순 (내림차순)',
  sortAsc: '오래된순 (오름차순)',
  sortDescInline: '날짜: 최신순 ↓',
  sortAscInline: '날짜: 오래된순 ↑',
  groupLabel: '그룹 표시',
  groupNone: '구분 없음',
  groupMonth: '월별 그룹',
  groupYear: '연별 그룹',
  resetFilters: '조건 초기화',
  matchingEntriesPrefix: '검색 분개',
  emptyJournalMobile: '해당하는 분개가 없습니다.',
  firstEntryBtn: '첫 번째 분개 기장하기',
  emptyJournalDesktop: '해당하는 분개가 없습니다. 우측 하단의 "+ 기장하기" 버튼으로 새 거래를 등록하세요.',
  thDate: '거래일',
  thDebit: '차변 과목',
  thCredit: '대변 과목',
  thAmount: '금액',
  thDescription: '적요 · 메모',
  thActions: '작업',
  editLabel: '수정',
  moveToTrashLabel: '휴지통으로 이동',
  balancedFooterNote: '복식부기의 차변·대변 균형이 정상적으로 일치합니다.',
  unbalancedFooterNote: (d) => `경고: 대차 차액 ¥${d} 이 감지되었습니다.`,
  clearAllBtn: '모든 거래 초기화',
  clearAllConfirm: '등록된 모든 분개를 삭제하시겠습니까? 사전에 JSON 백업을 권장합니다.',
  groupRevenueSubtotal: '매출',
  groupExpenseSubtotal: '경비',
  movedToTrashToast: '휴지통으로 이동했습니다',
  undoBtn: '되돌리기',

  monthlyBsBanner: (year, month) =>
    `손익계산서(P/L)는 ${year}년 ${month}월 단월, 대차대조표(B/S)는 기초(1월 1일)~${month}월 말 누적 잔액으로 산출합니다.`,
  plSummaryTitle: '손익계산서 요약 · P/L',
  totalSalesLabel: '당기 매출 합계',
  totalExpensesLabel: '필요경비 합계',
  preDeductionIncome: '청색신고 특별공제 전 소득금액',
  preDeductionHint: '여기서 청색신고 특별공제(최대 65만 엔)를 공제합니다',
  bsLeftSummaryTitle: '자산의 부 (청색 B/S 좌측)',
  bsLeftAssetsSub: '현금 · 예금 · 외상매출금 등',
  ownerDrawingsLabel: '사업주대여',
  bsLeftTotalLabel: '자산의 부 합계',
  bsRightSummaryTitle: '부채 · 자본의 부 (청색 B/S 우측)',
  externalLiabilitiesLabel: '외부 부채 합계',
  equityAndIncomeLabel: '기초자본 · 사업주차입 · 소득',
  bsRightTotalLabel: '부채 · 자본의 부 합계',
  topExpensesCategory: '경비 구성 · Top 5 Expenses',
  topExpensesTitle: '지출 상위 과목 비율 및 금액',
  noExpenseEntries: '해당 기간의 경비 분개가 없습니다.',
  plTitle: '손익계산서 (P/L)',
  revenueSection: '매출 (수입)',
  expenseSection: '필요경비',
  amountYen: '금액 (엔)',
  noRevenue: '매출 없음',
  noExpense: '경비 없음',
  bsTitle: '대차대조표 (B/S · 청색신고 양식)',
  endingBalanceLabel: '기말 잔액',
  assetsSectionBs: '자산의 부 (사업주대여 포함)',
  liabilitiesEquitySectionBs: '부채 · 자본의 부',
  balanceYen: '잔액 (엔)',
  noAssets: '자산 없음',
  balanceCheckCard: '대차일치 검증',
  balanceCheckOk: '차액 ¥0 (완전 일치)',
  balanceCheckNg: (d) => `차액 ¥${d} (확인 필요)`,
  bsTagDrawings: '개인 생활비 인출',
  bsTagLiability: '부채',
  bsTagContribution: '개인 자금 입금',
  bsTagOpeningCapital: '기초 자본',
  bsTagFromPl: 'P/L에서 이기',

  ledgerTitle: '원장 · 보조부',
  ledgerSubtitle: '청색신고에 필요한 총계정원장, 매출장, 경비장, 예금/현금출납장을 확인합니다.',
  ledgerGeneral: '총계정원장',
  ledgerSales: '매출장',
  ledgerExpense: '경비장',
  ledgerBank: '예금출납장',
  ledgerCash: '현금출납장',
  blueAuxBook: '청색신고 보조부',
  salesLedgerTitle: '매출장 (Sales Ledger)',
  salesLedgerDesc: '매출 및 잡수입의 발생일, 결제 계좌, 금액을 시간순으로 집계합니다.',
  salesLedgerTotalLabel: '해당 기간 누적 매출',
  salesLedgerCount: (n) => `총 ${n}건의 매출 거래`,
  salesDateCol: '매출일',
  salesAccountCol: '계정과목',
  salesSettlementCol: '회수 · 결제처',
  salesAmountCol: '금액 (엔)',
  salesEmpty: '해당 기간의 매출 분개가 없습니다.',
  expenseLedgerTitle: '경비장 (Expense Ledger)',
  expenseLedgerDesc: '모든 필요경비를 시간순으로 집계합니다(환불·안분 반환 자동 차감).',
  expenseLedgerTotalLabel: '해당 기간 경비 합계',
  expenseLedgerCount: (n) => `총 ${n}건의 경비 내역`,
  expenseDateCol: '발생일',
  expenseAccountCol: '경비 과목',
  expensePaymentCol: '지급 수단',
  expenseEmpty: '해당 기간의 경비 분개가 없습니다.',
  bankBookTitle: '예금출납장 (보통예금)',
  cashBookTitle: '현금출납장 (현금)',
  generalLedgerTitle: '총계정원장 (과목별 명세)',
  generalLedgerDesc: '계정과목별 증감 및 잔액 추이를 확인할 수 있습니다.',
  targetAccountLabel: '대상 과목',
  ledgerDetailHeader: (acc) => `원장 명세 (${acc})`,
  finalBalanceLabel: '최종 잔액',
  counterAccountCol: '상대 계정과목',
  debitCol: '차변',
  creditCol: '대변',
  changeCol: '증감',
  runningBalanceCol: '잔액',
  ledgerEmpty: (acc) => `"${acc}" 관련 분개가 아직 없습니다.`,

  docsRetentionBadge: '전자장부보존법 · 법정 보존 기간 원칙 7년',
  docsTitle: '증빙 자료 보관함',
  docsSubtitle: '업로드한 영수증 사진, 청구서 PDF, Excel 파일을 한눈에 보관합니다.',
  docsAddBtn: '서류 추가',
  docsEmptyTitle: '보관된 증빙 서류가 없습니다',
  docsEmptyDesc: '영수증 사진이나 PDF를 불러오면 자동으로 이곳에 보관됩니다.',
  docsRetentionShort: '7년 보관',
  docsExtractedLabel: '추출된 분개',
  docsPreviewBtn: '미리보기',
  docsMetadataOnly: '메타데이터 보관 중',
  docsDownloadAria: '다운로드',

  qeEditTitle: '분개 수정',
  qeNewTitle: '기장하기',
  qeEditSubtitle: '날짜 · 금액 · 과목 · 적요를 수정할 수 있습니다',
  qeNewSubtitle: '직접 입력 · AI 문장 · 서류 스캔 전환',
  qeTabManual: '직접 입력',
  qeTabAi: 'AI 문장',
  qeTabFile: '서류 불러오기',
  qePresetsLabel: '자주 쓰는 패턴',
  qePresetExpenseCash: '경비 (현금)',
  qePresetExpenseBank: '경비 (계좌)',
  qePresetSales: '매출 입금',
  qePresetDrawings: '생활비 인출',
  qeAmountLabel: '금액 (엔)',
  qeDateLabel: '거래 날짜',
  qeDoubleEntryLabel: '차변 · 대변 (복식 분개)',
  qeSwapBtn: '좌우 전환',
  qeDebitLabel: '차변 (비용 · 입금처)',
  qeCreditLabel: '대변 (지급처 · 매출)',
  qeDescLabel: '적요 · 거래처 메모',
  qeDescPlaceholder: '예: 문구 구입, 카페 미팅, 디자인 매출 등',
  qeTaxSectionLabel: '소비세 회계 방식',
  qeTaxInclHint: '부가세 포함 1행 기장',
  qeTaxExclHint: '공급가액 + 가지급소비세 2행 기장',
  qeTaxNone: '포함 (기본)',
  qeTax10: '별도 10%',
  qeTax8: '별도 8%',
  qeTaxBreakdown: (b, t, tot) => `공급가액 ¥${b} + 가지급소비세 ¥${t} = 합계 ¥${tot}`,
  qeDeleteBtn: '삭제',
  qeSaveBtn: '변경사항 저장',
  qeRegisterBtn: '분개 등록하기',
  qeAiPromptLabel: '거래 메모를 자연스럽게 입력하세요',
  qeAiPromptPlaceholder: '예: 6월 18일 카페에서 거래처와 미팅. 현금 1,320엔 결제.',
  qeAiAnalyzeBtn: '문장으로 분개 생성',
  qeAiLoadingBtn: 'AI가 분개를 분석 중...',
  qeAiDraftHeader: 'AI 분개 제안 (수정 후 등록 가능)',
  qeAiTaxOptionsLabel: '소비세 옵션 (잔액 오차 방지)',
  qeAiTaxMemo10: '내부 소비세 메모 추가 (10%)',
  qeAiTaxSplit10: '세별 10% 2행 분리',
  qeAiTaxSplit8: '세별 8% 2행 분리',
  qeAiRegisterBtn: '이 분개를 장부에 등록',
  qeFileDropTitle: '탭하여 영수증 · 서류 선택',
  qeFileDropSub: '사진 (.jpg / .png) · 청구서 PDF · Excel (.xlsx) · CSV',
  qeFileVaultBadge: '증빙 보관함(7년 보존)에도 동시 저장',
  qeFileAnalyzing: (name) => `"${name}" AI 분석 중...`,
  qeFileAnalyzingSub: '금액 · 날짜 · 상호명을 자동으로 인식하고 있습니다',
  samplePrompts: [
    { title: '소모품 구입', text: '2026/06/18 편의점에서 노트와 펜을 총 350엔 개인 현금으로 구입.' },
    { title: '매출 입금', text: '시스템 개발 보수로 ABC사로부터 450,000엔이 사업용 보통예금 계좌로 입금됨.' },
    { title: '통신비 · 서버', text: '2026년 6월 10일 클라우드 서버 비용 5,500엔이 보통예금에서 출금됨.' },
    { title: '미팅 교통비', text: '거래처 방문 왕복 전철 요금 1,180엔을 현금으로 지불.' },
  ],

  settingsHeader: 'KAKUTEI 설정 · 메뉴',
  settingsLanguageSection: '언어 / Language',
  settingsThemeSection: '테마 컬러 (5색)',
  themeNames: {
    greige: '그레이지',
    'cool-gray': '쿨 그레이',
    light: '심플 화이트',
    'muted-green': '뮤트 그린',
    dark: '다크 모드',
  },
  themeSelected: '선택됨',
  settingsSoundSection: '사운드 · 진동',
  soundLabel: '효과음',
  soundDesc: '탭 · 완료 · 삭제 시 조작음',
  volumeLabel: '음량',
  previewSoundBtn: '미리듣기',
  vibrationLabel: '진동',
  vibrationDesc: '지원 기기에서의 가벼운 햅틱 피드백',
  settingsManageSection: '관리 · 지원',
  trashTitle: '휴지통',
  trashDesc: '삭제 후 30일 이내 분개 · 증빙 복원',
  contactTitle: '문의하기',
  contactDesc: '버그 제보 및 기능 제안 보내기',
  settingsExportSection: '장부 데이터 저장 · 출력',
  exportExcelTitle: 'Excel 저장',
  exportExcelSub: '.xlsx 전체 장부',
  exportPdfTitle: '인쇄 · PDF 저장',
  exportPdfSub: '확정신고용',
  exportCsvTitle: 'CSV 일괄 출력',
  exportCsvSub: '분개 · PL · BS',
  exportJsonTitle: 'JSON 저장',
  exportJsonSub: '백업 파일',
  settingsImportSection: '파일 불러오기',
  importDocTitle: '서류 · 영수증',
  importDocSub: '사진/PDF/Excel',
  importJsonTitle: 'JSON 복원',
  importJsonSub: '백업 불러오기',
  settingsClosingSection: '연도 이월 처리',
  closingDesc: '연말 시점의 모든 자산과 부채 잔액을 집계하여 다음 연도의 기초 잔액 및 새 기초자본금(元入金)으로 정확히 이월합니다.',
  closingRunBtn: (y) => `${y}년도 이월`,
  closingConfirmBtn: (ny) => `${ny}년도로 실행`,
  cancelBtn: '취소',
  carriedYearsLabel: '이월 완료된 연도',
  undoClosingBtn: (y, py) => `${y}년도 이월 취소 (${py}년도로 복귀)`,
  undoAllClosingBtn: (by) => `모든 이월 취소 (${by}년도로 복귀)`,
  aoShiroGuideBtn: '청색 · 백색신고 차이',
  resetSampleBtn: '샘플로 초기화',

  trashHeader: '휴지통',
  trashSub: '삭제 후 30일이 지난 항목은 자동으로 영구 삭제됩니다',
  trashEmptyTitle: '휴지통이 비어 있습니다',
  trashEmptyDesc: '삭제한 분개와 증빙 서류는 30일간 보관되며 언제든 복원할 수 있습니다.',
  trashEntriesSection: (n) => `삭제된 분개 (${n}건)`,
  trashDocsSection: (n) => `삭제된 증빙 서류 (${n}건)`,
  trashDaysLeft: (d) => `${d}일 후 삭제`,
  restoreBtn: '복원',
  permanentDeleteBtn: '영구 삭제',
  emptyTrashBtn: (n) => `휴지통 비우기 (${n}건)`,
  confirmEmptyTitle: '휴지통을 비우시겠습니까?',
  confirmDeleteTitle: '영구 삭제하시겠습니까?',
  confirmEmptyDesc: (n) => `휴지통의 ${n}개 항목을 모두 영구 삭제합니다. 되돌릴 수 없습니다.`,
  confirmDeleteDesc: (l) => `${l} 항목을 영구 삭제합니다. 되돌릴 수 없습니다.`,

  contactHeader: '문의하기',
  contactIntro: '불편 사항이나 원하시는 기능을 편하게 보내주세요.',
  contactNameLabel: '이름',
  contactOptional: '(선택)',
  contactNamePlaceholder: '예: 홍길동',
  contactEmailLabel: '이메일',
  contactRequired: '필수',
  contactCategoryLabel: '문의 유형',
  contactCatBug: '오류 제보',
  contactCatRequest: '기능 제안',
  contactCatOther: '기타 문의',
  contactMessageLabel: '문의 내용',
  contactMessagePlaceholder: '발생 상황이나 요청 사항을 자세히 입력해 주세요.',
  contactSubmitBtn: '보내기',
  contactSubmittingBtn: '전송 중...',
  contactDoneTitle: '문의가 접수되었습니다',
  contactDoneDesc: '감사합니다. 내용을 확인한 후 입력하신 이메일로 회신드리겠습니다.',
  contactRefLabel: '접수 번호',
  contactBackBtn: '앱으로 돌아가기',
  contactErrEmailReq: '이메일을 입력해 주세요.',
  contactErrEmailInvalid: '올바른 이메일 형식으로 입력해 주세요.',
  contactErrCatReq: '문의 유형을 선택해 주세요.',
  contactErrMsgReq: '문의 내용을 입력해 주세요.',
  contactErrMsgShort: '문의 내용은 5자 이상 입력해 주세요.',
  contactErrMsgLong: '문의 내용은 3,000자 이내로 입력해 주세요.',
  contactErrGeneric: '전송에 실패했습니다. 잠시 후 다시 시도해 주세요.',

  fileModalTitle: '파일 추출 분개 확인',
  selectAllBtn: '전체 선택',
  deselectAllBtn: '전체 해제',
  batchTaxMemo10: '내부 10% 메모 추가',
  batchTaxSplit10: '세별 10% (2행 분리)',
  batchTaxSplit8: '세별 8% (2행 분리)',
  selectedLabel: '선택',
  totalLabel: '합계',
  fileModalHint: 'AI가 추출한 분개 후보입니다. 날짜·과목·금액·적요를 확인한 뒤 일괄 등록하세요.',
  selectCol: '선택',
  batchConfirmBtn: (n) => `선택한 ${n}건을 장부에 일괄 등록`,

  footerTaxTitle: '확정신고 제출 · 작성 포털',
  footerTaxDesc: '우측 상단 설정 메뉴에서 Excel(.xlsx) · CSV · PDF · JSON 백업을 언제든 출력할 수 있습니다.',
  footerEtax: '국세청 e-Tax',
  footerNta: '확정신고서 작성 코너',
  footerCopyright: '© 2026 KAKUTEI. 일본 청색신고(최대 65만 엔 공제) · 백색신고 대응 복식부기 앱',
  legalTerms: '이용약관',
  legalDisclaimer: '면책조항',
  legalPrivacy: '개인정보처리방침',
  legalCloseBtn: '확인 후 닫기',
  aoShiroCloseBtn: '이해했습니다 (닫기)',

  toastRegistered: '분개가 장부에 등록되었습니다!',
  toastUpdated: '분개가 수정되었습니다.',
  toastRestoredEntry: '휴지통에서 분개를 복원했습니다.',
  toastRestoredDoc: '휴지통에서 증빙 서류를 복원했습니다.',
  toastPermDelEntry: '분개를 영구 삭제했습니다.',
  toastPermDelDoc: '증빙 서류를 영구 삭제했습니다.',
  toastTrashEmptied: '휴지통을 비웠습니다.',
  toastClearedAll: '모든 분개 데이터를 초기화했습니다.',
  toastResetSample: '초기 샘플 데이터로 되돌렸습니다.',
  toastResetConfirm: '모든 분개를 초기 샘플(9건)로 되돌리시겠습니까? 현재 데이터는 사라집니다.',
  toastJsonDownloaded: 'JSON 백업 파일을 다운로드했습니다.',
  toastJsonRestored: '백업 데이터에서 복원되었습니다!',
  toastJsonInvalid: '형식이 올바르지 않거나 차변·대변 금액이 일치하지 않습니다.',
  toastJsonParseErr: 'JSON 파일을 해석할 수 없습니다. 파일을 확인해 주세요.',
  toastJsonImportConfirm: (n) => `${n}건의 분개를 불러옵니다. 기존 데이터가 대체됩니다. 계속할까요?`,
  toastExcelExported: '표지·분개장·PL·BS·총계정원장이 포함된 Excel 파일을 출력했습니다!',
  toastCsvExported: (p) => `${p} 분개장·PL·BS 일괄 CSV를 출력했습니다!`,
  toastPrintOpening: '인쇄 · PDF 저장 미리보기를 엽니다.',
};

const ZH: TranslationDict = {
  documentTitle: 'KAKUTEI｜AI智能青色申报·复式记账',
  headerSubtitle: '青色申报专用 复式簿记账簿',
  autoSaveOn: '自动保存开启',
  savedAt: '保存',
  lastEntry: '最近记账',
  settingsBtn: '设置·导出',
  scrollTopTitle: '返回顶部',

  netIncomeLabel: '当期净利润（扣除前所得）',
  balancedBadge: '借贷平衡',
  balancedFull: '完全平衡（差额 ¥0）',
  unbalancedBadge: (d) => `差额 ¥${d}`,
  unbalancedFull: (d) => `不平衡（差额 ¥${d}）`,
  salesShort: '收入',
  expensesShort: '费用',
  journalCountLabel: '凭证笔数',
  periodJournalCountLabel: '本期凭证笔数',
  countUnit: '笔',
  totalAssetsShort: '资产合计',
  totalAssetsEnding: '期末总资产',
  balanceCheckTitle: '复式簿记 借贷平衡校验',
  bsTotalLabel: '资产负债表合计',
  allPeriods: '全部期间',
  fiscalYearSuffix: (y) => `${y}年度`,
  fullYearOption: '全年（1〜12月）',
  monthLabel: (m) => `${m}月`,
  yearAria: '选择年度',
  monthAria: '选择月份',

  navJournal: '日记账',
  navReport: '财务报表 (PL / BS)',
  navReportMobile: '报表',
  navLedger: '总账·明细账',
  navLedgerMobile: '总账',
  navDocuments: '凭证档案库',
  navDocumentsMobile: '凭证',
  addEntryBtn: '记一笔',

  searchPlaceholder: '搜索摘要或会计科目...',
  filterBtn: '筛选',
  filterAccount: '会计科目',
  allAccounts: '全部科目',
  startDate: '开始日期',
  endDate: '结束日期',
  sortLabel: '排序方式',
  sortDesc: '最新优先（降序）',
  sortAsc: '最早优先（升序）',
  sortDescInline: '日期：最新 ↓',
  sortAscInline: '日期：最早 ↑',
  groupLabel: '分组显示',
  groupNone: '不分组',
  groupMonth: '按月分组',
  groupYear: '按年分组',
  resetFilters: '重置筛选',
  matchingEntriesPrefix: '匹配凭证',
  emptyJournalMobile: '未找到符合条件的凭证。',
  firstEntryBtn: '记录第一笔分录',
  emptyJournalDesktop: '未找到符合条件的凭证。请点击右下角「＋记一笔」添加新交易。',
  thDate: '日期',
  thDebit: '借方科目',
  thCredit: '贷方科目',
  thAmount: '金额',
  thDescription: '摘要·备注',
  thActions: '操作',
  editLabel: '编辑',
  moveToTrashLabel: '移至回收站',
  balancedFooterNote: '复式记账借贷双方金额完全一致。',
  unbalancedFooterNote: (d) => `警告：检测到借贷差额 ¥${d}。`,
  clearAllBtn: '清空全部交易',
  clearAllConfirm: '确定要清空所有已登记的分录吗？建议先导出 JSON 备份。',
  groupRevenueSubtotal: '收入',
  groupExpenseSubtotal: '费用',
  movedToTrashToast: '已移至回收站',
  undoBtn: '撤销',

  monthlyBsBanner: (year, month) =>
    `损益表(P/L)按 ${year}年${month}月单月汇总，资产负债表(B/S)按期初（1月1日）至${month}月末累计余额计算。`,
  plSummaryTitle: '损益表摘要 · P/L',
  totalSalesLabel: '本期总收入',
  totalExpensesLabel: '必要经费合计',
  preDeductionIncome: '青色申报特别扣除前所得',
  preDeductionHint: '可在此基础上扣除青色申报特别扣除额（最高65万日元）',
  bsLeftSummaryTitle: '资产类（青色B/S左栏）',
  bsLeftAssetsSub: '现金·存款·应收账款等',
  ownerDrawingsLabel: '业主提款(事业主贷)',
  bsLeftTotalLabel: '资产类合计',
  bsRightSummaryTitle: '负债与资本类（B/S右栏）',
  externalLiabilitiesLabel: '外部负债合计',
  equityAndIncomeLabel: '期初资本·业主垫款·所得',
  bsRightTotalLabel: '负债与资本合计',
  topExpensesCategory: '费用构成 · Top 5 Expenses',
  topExpensesTitle: '支出前五科目占比与金额',
  noExpenseEntries: '本期暂无费用分录。',
  plTitle: '损益表 (P/L)',
  revenueSection: '销售及收入',
  expenseSection: '必要经费',
  amountYen: '金额 (日元)',
  noRevenue: '暂无收入',
  noExpense: '暂无费用',
  bsTitle: '资产负债表 (B/S·青色申报格式)',
  endingBalanceLabel: '期末余额',
  assetsSectionBs: '资产类（含事业主贷）',
  liabilitiesEquitySectionBs: '负债与资本类',
  balanceYen: '余额 (日元)',
  noAssets: '暂无资产',
  balanceCheckCard: '借贷平衡校验',
  balanceCheckOk: '差额 ¥0（完全一致）',
  balanceCheckNg: (d) => `差额 ¥${d}（请核对分录）`,
  bsTagDrawings: '个人生活费提取',
  bsTagLiability: '负债',
  bsTagContribution: '个人资金垫入',
  bsTagOpeningCapital: '期初资本',
  bsTagFromPl: '由P/L结转',

  ledgerTitle: '总账·明细账',
  ledgerSubtitle: '查看青色申报所需的总分类账、销售账、费用账以及银行/现金日记账。',
  ledgerGeneral: '总分类账',
  ledgerSales: '销售账',
  ledgerExpense: '费用账',
  ledgerBank: '银行日记账',
  ledgerCash: '现金日记账',
  blueAuxBook: '青色申报辅助账',
  salesLedgerTitle: '销售账 (Sales Ledger)',
  salesLedgerDesc: '按时间汇总所有销售与杂项收入（自动扣除退货及折让）。',
  salesLedgerTotalLabel: '本期累计收入',
  salesLedgerCount: (n) => `共 ${n} 笔收入记录`,
  salesDateCol: '收入日期',
  salesAccountCol: '会计科目',
  salesSettlementCol: '收款账户',
  salesAmountCol: '金额 (日元)',
  salesEmpty: '本期暂无销售或杂项收入记录。',
  expenseLedgerTitle: '费用账 (Expense Ledger)',
  expenseLedgerDesc: '按时间汇总所有业务必要经费（自动扣除退款及分摊冲回）。',
  expenseLedgerTotalLabel: '本期费用合计',
  expenseLedgerCount: (n) => `共 ${n} 笔费用明细`,
  expenseDateCol: '发生日期',
  expenseAccountCol: '费用科目',
  expensePaymentCol: '支付方式',
  expenseEmpty: '本期暂无费用分录。',
  bankBookTitle: '银行日记账（活期存款）',
  cashBookTitle: '现金日记账（现金）',
  generalLedgerTitle: '总分类账（按科目明细）',
  generalLedgerDesc: '查看各科目的借贷变动与余额走势。',
  targetAccountLabel: '目标科目',
  ledgerDetailHeader: (acc) => `总账明细（${acc}）`,
  finalBalanceLabel: '期末余额',
  counterAccountCol: '对方科目',
  debitCol: '借方',
  creditCol: '贷方',
  changeCol: '变动',
  runningBalanceCol: '余额',
  ledgerEmpty: (acc) => `暂无「${acc}」相关的记账分录。`,

  docsRetentionBadge: '电子账簿保存法·法定保存期限原则 7 年',
  docsTitle: '凭证数据档案库',
  docsSubtitle: '集中保管上传的收据照片、发票 PDF 及 Excel 表格文件。',
  docsAddBtn: '上传凭证',
  docsEmptyTitle: '尚未保管任何凭证文件',
  docsEmptyDesc: '上传收据照片或 PDF 后将自动保存在此处。',
  docsRetentionShort: '保存7年',
  docsExtractedLabel: '已提取分录',
  docsPreviewBtn: '预览',
  docsMetadataOnly: '仅保存元数据',
  docsDownloadAria: '下载',

  qeEditTitle: '编辑分录',
  qeNewTitle: '记一笔',
  qeEditSubtitle: '可修改日期、金额、科目及摘要',
  qeNewSubtitle: '支持手动录入、AI文字记账与凭证扫描',
  qeTabManual: '手动录入',
  qeTabAi: 'AI文字',
  qeTabFile: '导入凭证',
  qePresetsLabel: '常用模板',
  qePresetExpenseCash: '费用（现金）',
  qePresetExpenseBank: '费用（银行）',
  qePresetSales: '收入到账',
  qePresetDrawings: '生活费提取',
  qeAmountLabel: '金额 (日元)',
  qeDateLabel: '交易日期',
  qeDoubleEntryLabel: '借方·贷方（复式分录）',
  qeSwapBtn: '左右互换',
  qeDebitLabel: '借方（费用·入账）',
  qeCreditLabel: '贷方（付款·收入）',
  qeDescLabel: '摘要·交易对象备注',
  qeDescPlaceholder: '例：购买文具、咖啡洽谈、设计项目收入等',
  qeTaxSectionLabel: '消费税记账方式',
  qeTaxInclHint: '含税单行记账',
  qeTaxExclHint: '不含税双行记账（含待抵扣消费税）',
  qeTaxNone: '含税（标准）',
  qeTax10: '不含税 10%',
  qeTax8: '不含税 8%',
  qeTaxBreakdown: (b, t, tot) => `本体 ¥${b} ＋ 待抵扣消费税 ¥${t} ＝ 合计 ¥${tot}`,
  qeDeleteBtn: '删除',
  qeSaveBtn: '保存修改',
  qeRegisterBtn: '保存分录',
  qeAiPromptLabel: '用自然语言输入交易记录',
  qeAiPromptPlaceholder: '例：6月18日与客户在咖啡厅洽谈，用现金支付1,320日元。',
  qeAiAnalyzeBtn: '用 AI 生成复式分录',
  qeAiLoadingBtn: 'AI 正在解析分录...',
  qeAiDraftHeader: 'AI 分录建议（可编辑后保存）',
  qeAiTaxOptionsLabel: '消费税选项（防止余额偏差）',
  qeAiTaxMemo10: '备注内含10%税额',
  qeAiTaxSplit10: '不含税10%双行拆分',
  qeAiTaxSplit8: '不含税8%双行拆分',
  qeAiRegisterBtn: '将该分录记入账簿',
  qeFileDropTitle: '点击选择收据或凭证文件',
  qeFileDropSub: '照片 (.jpg / .png) · PDF发票 · Excel (.xlsx) · CSV',
  qeFileVaultBadge: '同步存入7年凭证档案库',
  qeFileAnalyzing: (name) => `正在用 AI 解析「${name}」...`,
  qeFileAnalyzingSub: '正在自动识别金额、日期与商户名称',
  samplePrompts: [
    { title: '购买耗材', text: '2026/06/18 在便利店用个人现金购买笔记本和笔，共计350日元。' },
    { title: '收入到账', text: '收到ABC公司支付的系统开发报酬450,000日元，已汇入业务活期账户。' },
    { title: '服务器通讯费', text: '2026年6月10日从业务银行账户扣除云服务器费用5,500日元。' },
    { title: '拜访交通费', text: '拜访客户往返电车费1,180日元，现金支付。' },
  ],

  settingsHeader: 'KAKUTEI 设置·菜单',
  settingsLanguageSection: '语言 / Language',
  settingsThemeSection: '主题配色（5色）',
  themeNames: {
    greige: '暖灰米',
    'cool-gray': '冷灰色',
    light: '简约白',
    'muted-green': '莫兰迪绿',
    dark: '深色模式',
  },
  themeSelected: '当前',
  settingsSoundSection: '音效与触感',
  soundLabel: '操作音效',
  soundDesc: '点击、完成、删除时的提示音',
  volumeLabel: '音量',
  previewSoundBtn: '试听',
  vibrationLabel: '震动反馈',
  vibrationDesc: '支持设备上的轻触觉反馈',
  settingsManageSection: '管理与支持',
  trashTitle: '回收站',
  trashDesc: '恢复30天内删除的分录与凭证',
  contactTitle: '联系我们',
  contactDesc: '提交问题反馈或功能建议',
  settingsExportSection: '账簿导出与备份',
  exportExcelTitle: '导出 Excel',
  exportExcelSub: '.xlsx 完整版',
  exportPdfTitle: '打印·PDF',
  exportPdfSub: '报税申报用',
  exportCsvTitle: '导出 CSV',
  exportCsvSub: '日记账·PL·BS',
  exportJsonTitle: '保存 JSON',
  exportJsonSub: '备份文件',
  settingsImportSection: '导入文件',
  importDocTitle: '凭证·收据',
  importDocSub: '照片/PDF/Excel',
  importJsonTitle: '恢复 JSON',
  importJsonSub: '读取备份',
  settingsClosingSection: '年度结转处理',
  closingDesc: '汇总年末所有资产与负债余额，准确结转至下一年度期初余额及新期初资本金（元入金）。',
  closingRunBtn: (y) => `结转 ${y}年度`,
  closingConfirmBtn: (ny) => `结转至 ${ny}年度`,
  cancelBtn: '取消',
  carriedYearsLabel: '已结转年度',
  undoClosingBtn: (y, py) => `撤销 ${y}年度结转（返回 ${py}年度）`,
  undoAllClosingBtn: (by) => `撤销全部结转（返回 ${by}年度）`,
  aoShiroGuideBtn: '青色与白色申报区别',
  resetSampleBtn: '恢复示例数据',

  trashHeader: '回收站',
  trashSub: '删除满30天的项目将自动永久清除',
  trashEmptyTitle: '回收站为空',
  trashEmptyDesc: '已删除的分录和凭证文件将在此保留30天，随时可以恢复。',
  trashEntriesSection: (n) => `已删除的分录 (${n}笔)`,
  trashDocsSection: (n) => `已删除的凭证 (${n}份)`,
  trashDaysLeft: (d) => `剩余 ${d} 天删除`,
  restoreBtn: '恢复',
  permanentDeleteBtn: '永久删除',
  emptyTrashBtn: (n) => `清空回收站 (${n}项)`,
  confirmEmptyTitle: '确定清空回收站？',
  confirmDeleteTitle: '确定永久删除？',
  confirmEmptyDesc: (n) => `将永久删除回收站中的全部 ${n} 项数据，此操作无法撤销。`,
  confirmDeleteDesc: (l) => `将永久删除 ${l}，此操作无法撤销。`,

  contactHeader: '联系我们',
  contactIntro: '欢迎随时向我们反馈问题或提出功能建议。',
  contactNameLabel: '姓名',
  contactOptional: '（选填）',
  contactNamePlaceholder: '例：山田 太郎',
  contactEmailLabel: '电子邮箱',
  contactRequired: '必填',
  contactCategoryLabel: '咨询类型',
  contactCatBug: '问题反馈',
  contactCatRequest: '功能建议',
  contactCatOther: '其他咨询',
  contactMessageLabel: '具体内容',
  contactMessagePlaceholder: '请尽可能详细地描述您遇到的问题或建议。',
  contactSubmitBtn: '提交发送',
  contactSubmittingBtn: '正在发送...',
  contactDoneTitle: '已收到您的反馈',
  contactDoneDesc: '感谢联系我们。确认内容后我们将回复至您填写的电子邮箱。',
  contactRefLabel: '受理编号',
  contactBackBtn: '返回应用',
  contactErrEmailReq: '请输入电子邮箱。',
  contactErrEmailInvalid: '请输入有效的电子邮箱格式。',
  contactErrCatReq: '请选择咨询类型。',
  contactErrMsgReq: '请输入具体内容。',
  contactErrMsgShort: '请输入至少5个字符。',
  contactErrMsgLong: '内容请控制在3,000字以内。',
  contactErrGeneric: '发送失败，请稍后重试。',

  fileModalTitle: '核对文件提取的分录',
  selectAllBtn: '全选',
  deselectAllBtn: '取消全选',
  batchTaxMemo10: '备注内含10%税额',
  batchTaxSplit10: '不含税10%（双行拆分）',
  batchTaxSplit8: '不含税8%（双行拆分）',
  selectedLabel: '已选',
  totalLabel: '合计',
  fileModalHint: '以下为 AI 从文件中自动提取的分录，核对或修改后即可批量记入账簿。',
  selectCol: '选择',
  batchConfirmBtn: (n) => `批量登记已选的 ${n} 笔分录`,

  footerTaxTitle: '日本确定申报官方入口',
  footerTaxDesc: '您可随时在右上角设置菜单中导出 Excel（.xlsx）、CSV、PDF 或 JSON 备份文件。',
  footerEtax: '国税厅 e-Tax',
  footerNta: '确定申报书制作专区',
  footerCopyright: '© 2026 KAKUTEI. 支持日本青色申报（最高65万日元扣除）及白色申报的复式记账应用',
  legalTerms: '使用条款',
  legalDisclaimer: '免责声明',
  legalPrivacy: '隐私政策',
  legalCloseBtn: '确认并关闭',
  aoShiroCloseBtn: '我了解了（关闭）',

  toastRegistered: '分录已成功登记至账簿！',
  toastUpdated: '分录已更新。',
  toastRestoredEntry: '已从回收站恢复分录。',
  toastRestoredDoc: '已从回收站恢复凭证文件。',
  toastPermDelEntry: '已永久删除分录。',
  toastPermDelDoc: '已永久删除凭证文件。',
  toastTrashEmptied: '回收站已清空。',
  toastClearedAll: '已清空所有分录数据。',
  toastResetSample: '已恢复初始示例数据。',
  toastResetConfirm: '确定要将全部数据恢复为初始示例（9笔）吗？当前数据将会丢失。',
  toastJsonDownloaded: 'JSON 备份文件已下载。',
  toastJsonRestored: '已从 JSON 备份恢复数据！',
  toastJsonInvalid: '文件格式无效，或存在借贷金额不一致的分录。',
  toastJsonParseErr: 'JSON 文件解析失败，请检查文件内容。',
  toastJsonImportConfirm: (n) => `即将导入 ${n} 笔分录，现有数据将被覆盖，是否继续？`,
  toastExcelExported: '已导出完整版 Excel 账簿（封面、日记账、PL、BS、总分类账）！',
  toastCsvExported: (p) => `已导出 ${p} 的日记账·PL·BS汇总 CSV！`,
  toastPrintOpening: '正在打开打印与 PDF 保存预览...',
};

export const TRANSLATIONS: Record<AppLanguage, TranslationDict> = {
  ja: JA,
  en: EN,
  ko: KO,
  zh: ZH,
};

interface I18nContextValue {
  lang: AppLanguage;
  t: TranslationDict;
  accountName: (canonicalName: string) => string;
  accountDesc: (canonicalName: string) => string;
  accountGroupLabel: (type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense') => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'ja',
  t: JA,
  accountName: (n) => n,
  accountDesc: (n) => getLocalizedAccountDesc(n, 'ja'),
  accountGroupLabel: (ty) => getLocalizedAccountGroupLabel(ty, 'ja'),
});

export const LanguageProvider: React.FC<{
  language: AppLanguage;
  children: React.ReactNode;
}> = ({ language, children }) => {
  const value = React.useMemo<I18nContextValue>(
    () => ({
      lang: language,
      t: TRANSLATIONS[language] || JA,
      accountName: (name: string) => getLocalizedAccountName(name, language),
      accountDesc: (name: string) => getLocalizedAccountDesc(name, language),
      accountGroupLabel: (type) => getLocalizedAccountGroupLabel(type, language),
    }),
    [language]
  );

  return React.createElement(I18nContext.Provider, { value }, children);
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
