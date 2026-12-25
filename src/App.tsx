import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Sparkles,
  FileSpreadsheet,
  BarChart3,
  BookOpen,
  Download,
  Plus,
  Trash2,
  Search,
  ArrowRight,
  AlertCircle,
  CheckCircle,
  FileText,
  FileUp,
  Edit3,
  AlertTriangle,
  Calendar,
  ExternalLink,
  ShieldCheck,
  ChevronDown,
  FolderArchive,
  Eye,
  Paperclip,
  TrendingUp,
  Receipt,
  Landmark,
  Wallet,
  Settings,
  RotateCcw,
  SlidersHorizontal,
  X,
  Check,
  CheckSquare,
  FileSpreadsheet as ExcelIcon,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { JournalEntry, ResetBackupSnapshot, StoredDocument, UserSettings, ACCOUNT_LIST } from './types';
import {
  buildBlueReturnBsRows,
  calculateReport,
  diagnoseBookkeepingIssues,
  exportAllToCSV,
  exportToExcelWorkbook,
  generateYearEndClosingEntries,
  INITIAL_ENTRIES,
  isDebitBalanceAccount,
  isExpenseAccount,
  isRevenueAccount,
} from './utils/bookkeeping';
import { getAccountBadgeTheme, getEntryVisualKind } from './utils/accountStyle';
import { initAudioUnlock, loadUserSettings, playFeedback, saveUserSettings } from './utils/soundEngine';
import { apiUrl, aiRequestHeaders, fetchAiQuota, AiQuotaStatus } from './utils/api';
import { loadStoredDocuments, saveStoredDocuments, prepareDocumentPayload } from './utils/documentStorage';
import { SettingsSheet } from './components/SettingsSheet';
import { TrashSheet, isTrashExpired } from './components/TrashSheet';
import { ContactSheet } from './components/ContactSheet';
import { QuickEntrySheet, QuickEntryMode } from './components/QuickEntrySheet';
import { FileReviewModal, ParsedFileEntryDraft } from './components/FileReviewModal';
import { PrintableReport } from './components/PrintableReport';
import { LegalModal, AoShiroModal } from './components/LegalModals';
import { KakuteiLogo } from './components/KakuteiLogo';
import { IncomeExpenseChart } from './components/IncomeExpenseChart';
import { BalanceErrorPanel } from './components/BalanceErrorPanel';
import { SwipeableMobileRow } from './components/SwipeableMobileRow';
import { LanguageProvider, useI18n } from './i18n/translations';

export default function App() {
  const [userSettings, setUserSettings] = useState<UserSettings>(() => loadUserSettings());

  return (
    <LanguageProvider language={userSettings.language}>
      <AppContent userSettings={userSettings} setUserSettings={setUserSettings} />
    </LanguageProvider>
  );
}

interface AppContentProps {
  userSettings: UserSettings;
  setUserSettings: React.Dispatch<React.SetStateAction<UserSettings>>;
}

function AppContent({ userSettings, setUserSettings }: AppContentProps) {
  const { lang, t, accountName, accountDesc } = useI18n();

  // --- STATE ---
  const [entries, setEntries] = useState<JournalEntry[]>(() => {
    const saved = localStorage.getItem('aoiro_journal_entries');
    if (saved) {
      try {
        const parsed: JournalEntry[] = JSON.parse(saved);
        return parsed.filter((item) => !item.deletedAt || !isTrashExpired(item.deletedAt));
      } catch (e) {
        console.error('Failed to load local storage journal entries', e);
      }
    }
    return INITIAL_ENTRIES;
  });

  const DEFAULT_SAMPLE_DOCS: StoredDocument[] = [
    {
      id: 'doc-sample-1',
      fileName: '2026年01月_事務用品購入領収書.pdf',
      fileType: 'pdf',
      fileSizeText: '245 KB',
      uploadedAt: '2026-01-15 14:30',
      parsedEntriesCount: 1,
      note: '文房具・事務用品（1,200円）',
    },
  ];

  const [storedDocs, setStoredDocs] = useState<StoredDocument[]>(DEFAULT_SAMPLE_DOCS);
  const docsHydratedRef = useRef(false);

  const [sampleBannerDismissed, setSampleBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kakutei_sample_banner_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });

  const [aiQuota, setAiQuota] = useState<AiQuotaStatus | null>(null);

  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [showTrashSheet, setShowTrashSheet] = useState(false);
  const [showContactSheet, setShowContactSheet] = useState(false);

  // Quick Entry Bottom Sheet state (Plan B integration + Edit support)
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [quickSheetMode, setQuickSheetMode] = useState<QuickEntryMode>('manual');
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);

  // In-app preview modal for stored documents
  const [previewDoc, setPreviewDoc] = useState<StoredDocument | null>(null);

  // Persistent pre-reset backup snapshot so accidental clear/reset can always be restored
  const [resetBackup, setResetBackup] = useState<ResetBackupSnapshot | null>(() => {
    try {
      const raw = localStorage.getItem('kakutei_reset_backup_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as ResetBackupSnapshot;
        if (parsed && Array.isArray(parsed.entries) && parsed.entries.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted backup
    }
    return null;
  });

  // Undo toast after soft-delete, batch delete, or reset
  const [undoToast, setUndoToast] = useState<{
    id: string;
    kind: 'entry' | 'doc' | 'reset' | 'batch';
    ids?: string[];
    label: string;
  } | null>(null);

  const activeEntries = React.useMemo(() => entries.filter((e) => !e.deletedAt), [entries]);
  const deletedEntries = React.useMemo(
    () => entries.filter((e) => Boolean(e.deletedAt) && !isTrashExpired(e.deletedAt)),
    [entries]
  );
  const activeDocs = React.useMemo(() => storedDocs.filter((d) => !d.deletedAt), [storedDocs]);
  const deletedDocs = React.useMemo(
    () => storedDocs.filter((d) => Boolean(d.deletedAt) && !isTrashExpired(d.deletedAt)),
    [storedDocs]
  );
  const trashCount = deletedEntries.length + deletedDocs.length;

  // Main navigation tabs (4 balanced views; all entry flows unified into the bottom-sheet '+ 記帳する' button)
  const [activeTab, setActiveTab] = useState<'journal' | 'report' | 'ledger' | 'documents'>('journal');

  // Document (PDF / Excel / Image) Upload states
  const [isFileLoading, setIsFileLoading] = useState(false);
  const [fileParseError, setFileParseError] = useState<string | null>(null);
  const [parsedFileName, setParsedFileName] = useState<string | null>(null);
  const [parsedFileEntries, setParsedFileEntries] = useState<ParsedFileEntryDraft[] | null>(null);
  const [showFileModal, setShowFileModal] = useState(false);

  // Filtering states in Journal list (advanced filters collapsed by default for clean UI)
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAccount, setFilterAccount] = useState('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [groupByMode, setGroupByMode] = useState<'none' | 'month' | 'year'>('none');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(() => new Set());
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);

  // General ledger & subsidiary books filter
  const [ledgerAccount, setLedgerAccount] = useState('普通預金');
  const [ledgerMode, setLedgerMode] = useState<'general' | 'sales' | 'expense' | 'bank' | 'cash'>('general');

  // Period management
  const currentYearStr = String(new Date().getFullYear());
  const [selectedFiscalYear, setSelectedFiscalYear] = useState<string>(currentYearStr);
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [lastSavedTime, setLastSavedTime] = useState<string>(() =>
    new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
  );

  const availableFiscalYears = React.useMemo(() => {
    const yearsSet = new Set<string>([currentYearStr, '2025', '2024']);
    activeEntries.forEach((e) => {
      if (e.date && e.date.length >= 4) {
        yearsSet.add(e.date.substring(0, 4));
      }
    });
    return Array.from(yearsSet).sort().reverse();
  }, [activeEntries, currentYearStr]);

  // Latest entry date (actual chronological max instead of index 0)
  const latestEntryDate = React.useMemo(() => {
    if (activeEntries.length === 0) return '—';
    return activeEntries.reduce((max, e) => (e.date > max ? e.date : max), activeEntries[0].date);
  }, [activeEntries]);

  // P/L & Journal entries for selected fiscal year + month
  const periodFilteredEntries = React.useMemo(() => {
    const list = activeEntries.filter((e) => {
      if (selectedFiscalYear !== 'all' && !e.date.startsWith(selectedFiscalYear)) return false;
      if (selectedMonth !== 'all' && e.date.substring(5, 7) !== selectedMonth) return false;
      return true;
    });
    return list.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }, [activeEntries, selectedFiscalYear, selectedMonth, sortOrder]);

  // B/S cumulative entries (期首〜対象月末までの累計。月単体でB/S残高が崩れるバグを修正)
  const bsSourceEntries = React.useMemo(() => {
    if (selectedMonth === 'all' || selectedFiscalYear === 'all') {
      return periodFilteredEntries;
    }
    return activeEntries.filter((e) => {
      if (!e.date.startsWith(selectedFiscalYear)) return false;
      const monthStr = e.date.substring(5, 7);
      return monthStr <= selectedMonth;
    });
  }, [activeEntries, periodFilteredEntries, selectedFiscalYear, selectedMonth]);

  // Reports & Balance Diagnostics
  const report = React.useMemo(() => calculateReport(periodFilteredEntries), [periodFilteredEntries]);
  const bsReport = React.useMemo(() => calculateReport(bsSourceEntries), [bsSourceEntries]);
  const balanceDiagnostics = React.useMemo(
    () => diagnoseBookkeepingIssues(bsSourceEntries, bsReport),
    [bsSourceEntries, bsReport]
  );
  const errorEntryIdSet = React.useMemo(
    () => new Set(balanceDiagnostics.errorEntryIds),
    [balanceDiagnostics.errorEntryIds]
  );
  const { leftItems: bsLeftItems, rightItems: bsRightItems } = React.useMemo(
    () => buildBlueReturnBsRows(bsReport),
    [bsReport]
  );

  const setShowIncomeChart = (show: boolean) => {
    setUserSettings((prev) => ({ ...prev, showIncomeChart: show }));
  };

  // Toast & Modals
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<'terms' | 'disclaimer' | 'privacy'>('disclaimer');
  const [showAoShiroModal, setShowAoShiroModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const documentFileInputRef = useRef<HTMLInputElement>(null);

  const localizeBsTag = (tag?: string): string | undefined => {
    if (!tag) return undefined;
    switch (tag) {
      case '個人生活費等への引出':
        return t.bsTagDrawings;
      case '負債':
        return t.bsTagLiability;
      case '個人資金の預入':
        return t.bsTagContribution;
      case '期首資本':
        return t.bsTagOpeningCapital;
      case 'P/Lより転記':
        return t.bsTagFromPl;
      default:
        return tag;
    }
  };

  // --- EFFECTS ---
  useEffect(() => initAudioUnlock(), []);

  useEffect(() => {
    saveUserSettings(userSettings);
    const root = document.documentElement;
    root.setAttribute('data-theme', userSettings.theme);
    root.lang = userSettings.language;
    if (userSettings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [userSettings]);

  useEffect(() => {
    document.title = t.documentTitle;
  }, [t.documentTitle]);

  useEffect(() => {
    if (!undoToast) return;
    const duration = undoToast.kind === 'reset' ? 10000 : undoToast.kind === 'batch' ? 7000 : 5000;
    const timer = setTimeout(() => setUndoToast(null), duration);
    return () => clearTimeout(timer);
  }, [undoToast]);

  useEffect(() => {
    if (activeTab !== 'journal') {
      setSelectionMode(false);
      setSelectedEntryIds(new Set());
      setOpenSwipeId(null);
    }
  }, [activeTab]);

  useEffect(() => {
    try {
      if (resetBackup) {
        localStorage.setItem('kakutei_reset_backup_v1', JSON.stringify(resetBackup));
      } else {
        localStorage.removeItem('kakutei_reset_backup_v1');
      }
    } catch {
      // ignore storage quota errors
    }
  }, [resetBackup]);

  useEffect(() => {
    localStorage.setItem('aoiro_journal_entries', JSON.stringify(entries));
    setLastSavedTime(new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }));
  }, [entries]);

  useEffect(() => {
    let active = true;
    loadStoredDocuments().then((loaded) => {
      if (!active) return;
      if (loaded) {
        setStoredDocs(loaded.filter((item) => !item.deletedAt || !isTrashExpired(item.deletedAt)));
      }
      docsHydratedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!docsHydratedRef.current) return;
    void saveStoredDocuments(storedDocs);
  }, [storedDocs]);

  useEffect(() => {
    let active = true;
    fetchAiQuota().then((q) => {
      if (active && q) setAiQuota(q);
    });
    return () => {
      active = false;
    };
  }, [quickSheetOpen]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    if (type === 'success') playFeedback('success');
    else if (type === 'error') playFeedback('error');
    setToast({ message, type });
  };

  // --- CARRY-FORWARD HELPERS (ALL ASSETS & LIABILITIES) ---
  const isCarryForwardEntry = (e: JournalEntry) =>
    e.id.startsWith('closing-') || (e.date.endsWith('-01-01') && e.description.includes('繰越'));

  const carriedOverYears = React.useMemo(() => {
    const years = new Set<string>();
    activeEntries.forEach((e) => {
      if (isCarryForwardEntry(e) && e.date && e.date.length >= 4) {
        years.add(e.date.substring(0, 4));
      }
    });
    return Array.from(years).sort().reverse();
  }, [activeEntries]);

  const handleYearEndClosing = (fromYear: string) => {
    if (fromYear === 'all') {
      const msg =
        lang === 'en'
          ? 'Please select a specific fiscal year (e.g. FY 2026) to carry forward.'
          : lang === 'ko'
            ? '이월 처리를 진행할 특정 회계연도(예: 2026년도)를 선택해 주세요.'
            : lang === 'zh'
              ? '请先选择具体的会计年度（例如 2026年度）再执行结转。'
              : '繰越処理を行う対象年度を個別選択（例: 2026年度）してください。';
      showToast(msg, 'error');
      return;
    }

    const nextYearStr = String(Number(fromYear) + 1);
    const openingDate = `${nextYearStr}-01-01`;
    const fromYearEntries = activeEntries.filter((e) => e.date.startsWith(fromYear));

    if (fromYearEntries.length === 0) {
      const msg =
        lang === 'en'
          ? `No journal entries found for FY ${fromYear}.`
          : lang === 'ko'
            ? `${fromYear}년도의 분개 데이터가 없습니다.`
            : lang === 'zh'
              ? `未找到 ${fromYear} 年度的分录数据。`
              : `${fromYear}年度の仕訳データが存在しません。`;
      showToast(msg, 'error');
      return;
    }

    const { entries: newOpeningEntries, nextOpeningCapital, assetTotal, liabilityTotal } =
      generateYearEndClosingEntries(fromYearEntries, fromYear, nextYearStr);

    if (newOpeningEntries.length === 0) {
      const msg =
        lang === 'en'
          ? `Ending asset and liability balances for FY ${fromYear} were ¥0.`
          : lang === 'ko'
            ? `${fromYear}년도 말 이월 대상 잔액(자산·부채)이 0엔입니다.`
            : lang === 'zh'
              ? `${fromYear} 年度末可结转的资产与负债余额为 0 日元。`
              : `${fromYear}年度末の繰越対象残高（資産・負債）は0円でした。`;
      showToast(msg, 'info');
      return;
    }

    setEntries((prev) => {
      const filtered = prev.filter((e) => !(e.date === openingDate && isCarryForwardEntry(e)));
      return [...newOpeningEntries, ...filtered];
    });

    setSelectedFiscalYear(nextYearStr);
    setSelectedMonth('all');
    const msg =
      lang === 'en'
        ? `Carried forward FY ${fromYear} assets (¥${assetTotal.toLocaleString()}) & liabilities (¥${liabilityTotal.toLocaleString()}) → FY ${nextYearStr} Opening Capital ¥${nextOpeningCapital.toLocaleString()}.`
        : lang === 'ko'
          ? `${fromYear}년도 자산(¥${assetTotal.toLocaleString()})·부채(¥${liabilityTotal.toLocaleString()})를 이월하여 ${nextYearStr}년도 기초자본금 ¥${nextOpeningCapital.toLocaleString()}을 등록했습니다.`
          : lang === 'zh'
            ? `已结转 ${fromYear} 年度全部资产(¥${assetTotal.toLocaleString()})与负债(¥${liabilityTotal.toLocaleString()})，生成 ${nextYearStr} 年度期初资本 ¥${nextOpeningCapital.toLocaleString()}。`
            : `${fromYear}年度の全資産(¥${assetTotal.toLocaleString()})・全負債(¥${liabilityTotal.toLocaleString()})を繰り越し、${nextYearStr}年度の期首元入金 ¥${nextOpeningCapital.toLocaleString()} を登録しました。`;
    showToast(msg, 'success');
  };

  const handleUndoYearEndClosing = (targetYear?: string) => {
    const yearToRemove =
      (targetYear && carriedOverYears.includes(targetYear) ? targetYear : null) ||
      (selectedFiscalYear !== 'all' && carriedOverYears.includes(selectedFiscalYear) ? selectedFiscalYear : null) ||
      carriedOverYears[0];

    if (!yearToRemove) {
      const msg =
        lang === 'en'
          ? 'No carry-forward entries to undo.'
          : lang === 'ko'
            ? '취소할 이월 데이터가 없습니다.'
            : lang === 'zh'
              ? '没有可撤销的结转数据。'
              : '取り消せる繰越データはありません。';
      showToast(msg, 'info');
      return;
    }

    const prevYearStr = String(Number(yearToRemove) - 1);
    setEntries((prev) => prev.filter((e) => !(e.date.startsWith(yearToRemove) && isCarryForwardEntry(e))));
    setSelectedFiscalYear(prevYearStr);
    setSelectedMonth('all');
    playFeedback('restore');
    const msg =
      lang === 'en'
        ? `Undid FY ${yearToRemove} carry-forward and switched back to FY ${prevYearStr}.`
        : lang === 'ko'
          ? `${yearToRemove}년도 이월을 취소하고 ${prevYearStr}년도로 돌아갔습니다.`
          : lang === 'zh'
            ? `已撤销 ${yearToRemove} 年度结转并返回 ${prevYearStr} 年度。`
            : `${yearToRemove}年度の繰越を取り消し、${prevYearStr}年度に戻しました。`;
    showToast(msg, 'success');
  };

  const handleUndoAllCarryForward = () => {
    if (carriedOverYears.length === 0) {
      const msg =
        lang === 'en'
          ? 'No carry-forward entries to undo.'
          : lang === 'ko'
            ? '취소할 이월 데이터가 없습니다.'
            : lang === 'zh'
              ? '没有可撤销的结转数据。'
              : '取り消せる繰越データはありません。';
      showToast(msg, 'info');
      return;
    }
    const earliestCarried = carriedOverYears[carriedOverYears.length - 1];
    const baseYearStr = String(Number(earliestCarried) - 1);
    const carriedSet = new Set(carriedOverYears);

    setEntries((prev) =>
      prev.filter((e) => !(e.date && carriedSet.has(e.date.substring(0, 4)) && isCarryForwardEntry(e)))
    );
    setSelectedFiscalYear(baseYearStr);
    setSelectedMonth('all');
    playFeedback('restore');
    const msg =
      lang === 'en'
        ? `Undid all carry-forwards and returned to FY ${baseYearStr}.`
        : lang === 'ko'
          ? `모든 이월 처리를 취소하고 ${baseYearStr}년도로 돌아갔습니다.`
          : lang === 'zh'
            ? `已撤销全部年度结转并返回 ${baseYearStr} 年度。`
            : `繰越処理をすべて取り消し、${baseYearStr}年度に戻しました。`;
    showToast(msg, 'success');
  };

  // --- CRUD HANDLERS ---
  const registerJournalEntry = (
    date: string,
    debitAccount: string,
    debitAmount: number,
    creditAccount: string,
    creditAmount: number,
    description: string,
    explanation?: string,
    isAi: boolean = false
  ): boolean => {
    if (!debitAccount || !creditAccount) {
      const msg =
        lang === 'en'
          ? 'Please select valid debit and credit accounts.'
          : lang === 'ko'
            ? '차변과 대변 계정과목을 올바르게 선택해 주세요.'
            : lang === 'zh'
              ? '请正确选择借方与贷方科目。'
              : '勘定科目を正しく選択してください。';
      showToast(msg, 'error');
      return false;
    }
    if (debitAmount <= 0 || creditAmount <= 0) {
      const msg =
        lang === 'en'
          ? 'Please enter an amount of at least ¥1.'
          : lang === 'ko'
            ? '금액은 1엔 이상으로 입력해 주세요.'
            : lang === 'zh'
              ? '请输入不少于 1 日元的金额。'
              : '金額には1円以上の数値を指定してください。';
      showToast(msg, 'error');
      return false;
    }
    if (debitAmount !== creditAmount) {
      const msg =
        lang === 'en'
          ? 'Debit and credit amounts must match in double-entry bookkeeping.'
          : lang === 'ko'
            ? '복식부기에서는 차변과 대변 금액이 반드시 일치해야 합니다.'
            : lang === 'zh'
              ? '复式记账中借方与贷方金额必须一致。'
              : '借方・貸方の金額が不一致です。複式簿記では金額が一致する必要があります。';
      showToast(msg, 'error');
      return false;
    }

    const newEntry: JournalEntry = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      debitAccount,
      debitAmount,
      creditAccount,
      creditAmount,
      description: description.trim() || `${accountName(debitAccount)}`,
      explanation,
      isAiGenerated: isAi,
    };

    setEntries((prev) => [newEntry, ...prev]);
    showToast(t.toastRegistered, 'success');
    return true;
  };

  const handleUpdateEntry = (updated: JournalEntry) => {
    if (updated.debitAmount <= 0 || updated.debitAmount !== updated.creditAmount) {
      const msg =
        lang === 'en'
          ? 'Debit and credit amounts must match and be greater than ¥0.'
          : lang === 'ko'
            ? '차변과 대변 금액이 올바르게 일치하지 않습니다.'
            : lang === 'zh'
              ? '借方与贷方金额不一致或无效。'
              : '借方・貸方の金額が正しく一致していません。';
      showToast(msg, 'error');
      return;
    }
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    showToast(t.toastUpdated, 'success');
  };

  const handleDeleteEntry = (id: string) => {
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    const nowIso = new Date().toISOString();
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, deletedAt: nowIso } : e)));
    playFeedback('delete');
    setUndoToast({ id, kind: 'entry', label: target.description || t.navJournal });
  };

  const handleDeleteDoc = (id: string) => {
    const target = storedDocs.find((d) => d.id === id);
    if (!target) return;
    const nowIso = new Date().toISOString();
    setStoredDocs((prev) => prev.map((d) => (d.id === id ? { ...d, deletedAt: nowIso } : d)));
    playFeedback('delete');
    setUndoToast({ id, kind: 'doc', label: target.fileName });
  };

  const handleRestoreEntry = (id: string) => {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e;
        const restored = { ...e };
        delete restored.deletedAt;
        return restored;
      })
    );
    playFeedback('restore');
    setToast({ message: t.toastRestoredEntry, type: 'info' });
  };

  const handleRestoreDoc = (id: string) => {
    setStoredDocs((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const restored = { ...d };
        delete restored.deletedAt;
        return restored;
      })
    );
    playFeedback('restore');
    setToast({ message: t.toastRestoredDoc, type: 'info' });
  };

  const handlePermanentDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    playFeedback('delete');
    setToast({ message: t.toastPermDelEntry, type: 'info' });
  };

  const handlePermanentDeleteDoc = (id: string) => {
    setStoredDocs((prev) => prev.filter((d) => d.id !== id));
    playFeedback('delete');
    setToast({ message: t.toastPermDelDoc, type: 'info' });
  };

  const handleEmptyTrash = () => {
    setEntries((prev) => prev.filter((e) => !e.deletedAt));
    setStoredDocs((prev) => prev.filter((d) => !d.deletedAt));
    playFeedback('delete');
    setToast({ message: t.toastTrashEmptied, type: 'info' });
  };

  const handleBatchDeleteEntries = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const nowIso = new Date().toISOString();
    setEntries((prev) => prev.map((e) => (idSet.has(e.id) ? { ...e, deletedAt: nowIso } : e)));
    setSelectedEntryIds(new Set());
    setSelectionMode(false);
    setExpandedEntryId(null);
    setOpenSwipeId(null);
    playFeedback('delete');
    const label =
      lang === 'en'
        ? `Moved ${ids.length} entries to Trash`
        : lang === 'ko'
          ? `${ids.length}건을 휴지통으로 이동했습니다`
          : lang === 'zh'
            ? `已将 ${ids.length} 笔移至回收站`
            : `${ids.length}件をゴミ箱に移動しました`;
    setUndoToast({ id: `batch-${Date.now()}`, kind: 'batch', ids, label });
  };

  const handleRestoreBatchEntries = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setEntries((prev) =>
      prev.map((e) => {
        if (!idSet.has(e.id)) return e;
        const restored = { ...e };
        delete restored.deletedAt;
        return restored;
      })
    );
    playFeedback('restore');
    const msg =
      lang === 'en'
        ? `Restored ${ids.length} entries from Trash.`
        : lang === 'ko'
          ? `${ids.length}건의 분개를 복원했습니다.`
          : lang === 'zh'
            ? `已恢复 ${ids.length} 笔分录。`
            : `${ids.length}件の仕訳を復元しました。`;
    setToast({ message: msg, type: 'info' });
  };

  const handleUndoDelete = () => {
    if (!undoToast) return;
    if (undoToast.kind === 'entry') handleRestoreEntry(undoToast.id);
    else if (undoToast.kind === 'doc') handleRestoreDoc(undoToast.id);
    else if (undoToast.kind === 'batch' && undoToast.ids) handleRestoreBatchEntries(undoToast.ids);
    else if (undoToast.kind === 'reset') handleRestoreFromResetBackup();
    setUndoToast(null);
  };

  // --- FILE UPLOAD HANDLERS ---
  const processUploadedFile = async (file: File) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      const errMsg =
        lang === 'en'
          ? 'File is too large (max 25MB).'
          : lang === 'ko'
            ? '파일 크기가 너무 큽니다 (최대 25MB 지원).'
            : lang === 'zh'
              ? '文件过大（最大支持 25MB）。'
              : 'ファイルサイズが大きすぎます（最大25MBまで対応）。';
      setFileParseError(errMsg);
      showToast(errMsg, 'error');
      return;
    }

    setIsFileLoading(true);
    setFileParseError(null);
    setParsedFileName(file.name);

    const sizeKB = Math.round(file.size / 1024);
    const fileSizeText = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;
    const nowStr = new Date()
      .toLocaleString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .replace(/\//g, '-');

    const extractedToast = (name: string, count: number) =>
      lang === 'en'
        ? `Extracted ${count} journal draft(s) from "${name}".`
        : lang === 'ko'
          ? `"${name}"에서 ${count}건의 분개를 추출했습니다!`
          : lang === 'zh'
            ? `已从「${name}」提取 ${count} 笔分录！`
            : `「${name}」から ${count} 件の仕訳を抽出しました！`;

    try {
      const fileName = file.name;
      const lowerName = fileName.toLowerCase();

      if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv')) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        let extractedText = '';
        workbook.SheetNames.forEach((sheetName) => {
          const worksheet = workbook.Sheets[sheetName];
          const sheetCsv = XLSX.utils.sheet_to_csv(worksheet);
          if (sheetCsv.trim()) {
            extractedText += `--- Sheet: ${sheetName} ---\n${sheetCsv}\n\n`;
          }
        });
        if (!extractedText.trim()) {
          throw new Error(
            lang === 'en'
              ? 'No data found inside the Excel/CSV file.'
              : lang === 'ko'
                ? 'Excel/CSV 파일에 데이터가 없습니다.'
                : lang === 'zh'
                  ? 'Excel/CSV 文件中未找到有效数据。'
                  : 'Excel/CSVファイル内にデータが見つかりませんでした。'
          );
        }

        const res = await fetch(apiUrl('/api/parse-file-journal'), {
          method: 'POST',
          headers: aiRequestHeaders(),
          body: JSON.stringify({
            textData: extractedText,
            fileName,
            currentDate: new Date().toISOString().split('T')[0],
            language: userSettings.language,
          }),
        });
        const data = await res.json();
        if (data?.quota) setAiQuota(data.quota);
        if (!res.ok || !data.success) {
          throw new Error(
            data.error ||
              (lang === 'en'
                ? 'Failed to analyze spreadsheet.'
                : lang === 'ko'
                  ? '표 파일 분석에 실패했습니다.'
                  : lang === 'zh'
                    ? '表格文件解析失败。'
                    : '表計算ファイルの解析に失敗しました。')
          );
        }

        const mapped: ParsedFileEntryDraft[] = data.entries.map((item: any) => ({
          selected: true,
          date: item.date,
          debitAccount: item.debitAccount,
          debitAmount: item.amount,
          creditAccount: item.creditAccount,
          creditAmount: item.amount,
          description: item.description,
          explanation: item.explanation,
        }));

        setStoredDocs((prev) => [
          {
            id: `doc-${Date.now()}`,
            fileName,
            fileType: 'spreadsheet',
            fileSizeText,
            uploadedAt: nowStr,
            parsedEntriesCount: mapped.length,
            note:
              lang === 'ja'
                ? `表計算ファイル自動解析（${mapped.length}件抽出）`
                : `Excel/CSV (${mapped.length})`,
          },
          ...prev,
        ]);

        setParsedFileEntries(mapped);
        setQuickSheetOpen(false);
        setShowFileModal(true);
        showToast(extractedToast(fileName, mapped.length), 'info');
      } else {
        const prepared = await prepareDocumentPayload(file, lowerName);
        const storedSizeText =
          prepared.sizeBytes < 1024 * 1024
            ? `${Math.max(1, Math.round(prepared.sizeBytes / 1024))} KB`
            : `${(prepared.sizeBytes / (1024 * 1024)).toFixed(1)} MB`;

        const res = await fetch(apiUrl('/api/parse-file-journal'), {
          method: 'POST',
          headers: aiRequestHeaders(),
          body: JSON.stringify({
            fileData: prepared.base64,
            mimeType: prepared.mimeType,
            fileName,
            currentDate: new Date().toISOString().split('T')[0],
            language: userSettings.language,
          }),
        });
        const data = await res.json();
        if (data?.quota) setAiQuota(data.quota);
        if (!res.ok || !data.success) {
          throw new Error(
            data.error ||
              (lang === 'en'
                ? 'Failed to analyze document.'
                : lang === 'ko'
                  ? '서류 분석에 실패했습니다.'
                  : lang === 'zh'
                    ? '凭证解析失败。'
                    : '書類の解析に失敗しました。')
          );
        }

        const mapped: ParsedFileEntryDraft[] = data.entries.map((item: any) => ({
          selected: true,
          date: item.date,
          debitAccount: item.debitAccount,
          debitAmount: item.amount,
          creditAccount: item.creditAccount,
          creditAmount: item.amount,
          description: item.description,
          explanation: item.explanation,
        }));

        const isPdf = lowerName.endsWith('.pdf');
        setStoredDocs((prev) => [
          {
            id: `doc-${Date.now()}`,
            fileName,
            fileType: isPdf ? 'pdf' : 'image',
            fileSizeText: storedSizeText,
            uploadedAt: nowStr,
            fileData: prepared.sizeBytes < 10 * 1024 * 1024 ? prepared.dataUrl : undefined,
            parsedEntriesCount: mapped.length,
            note:
              lang === 'ja'
                ? `${isPdf ? 'PDF書類' : '領収書画像'}（AI抽出 ${mapped.length}件${prepared.wasCompressed ? '・最適化済' : ''}）`
                : `${isPdf ? 'PDF' : 'Image'} (AI ${mapped.length})`,
          },
          ...prev,
        ]);

        setParsedFileEntries(mapped);
        setQuickSheetOpen(false);
        setShowFileModal(true);
        showToast(extractedToast(fileName, mapped.length), 'info');
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : lang === 'ja'
            ? 'ファイル処理中にエラーが発生しました。'
            : 'File processing failed.';
      setFileParseError(msg);
      showToast(msg, 'error');
    } finally {
      setIsFileLoading(false);
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await processUploadedFile(file);
    if (e.target) e.target.value = '';
  };

  const handleBatchRegisterEntries = () => {
    if (!parsedFileEntries) return;
    const selectedItems = parsedFileEntries.filter((item) => item.selected && Number(item.debitAmount) > 0);
    if (selectedItems.length === 0) {
      const msg =
        lang === 'en'
          ? 'No valid entries selected.'
          : lang === 'ko'
            ? '등록할 유효한 분개가 선택되지 않았습니다.'
            : lang === 'zh'
              ? '未选择可登记的有效分录。'
              : '登録する有効な仕訳が選択されていません。';
      showToast(msg, 'error');
      return;
    }

    const newJournalEntries: JournalEntry[] = selectedItems.map((item, index) => ({
      id: `file-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      date: item.date,
      debitAccount: item.debitAccount,
      debitAmount: Number(item.debitAmount),
      creditAccount: item.creditAccount,
      creditAmount: Number(item.debitAmount),
      description: item.description || '書類取り込み取引',
      explanation: item.explanation,
      isAiGenerated: true,
    }));

    setEntries((prev) => [...newJournalEntries, ...prev]);
    setShowFileModal(false);
    setParsedFileEntries(null);
    setActiveTab('journal');
    const msg =
      lang === 'en'
        ? `Registered ${newJournalEntries.length} entries to the journal.`
        : lang === 'ko'
          ? `${newJournalEntries.length}건의 분개를 장부에 일괄 등록했습니다!`
          : lang === 'zh'
            ? `已批量登记 ${newJournalEntries.length} 笔分录到账簿！`
            : `${newJournalEntries.length} 件の仕訳を帳簿に一括登録しました！`;
    showToast(msg, 'success');
  };

  // --- EXPORT & BACKUP ---
  const triggerAllCsvDownload = () => {
    try {
      const csvStr = exportAllToCSV(periodFilteredEntries, bsSourceEntries);
      const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const periodLabel =
        selectedFiscalYear === 'all'
          ? t.allPeriods
          : selectedMonth === 'all'
            ? t.fiscalYearSuffix(selectedFiscalYear)
            : `${selectedFiscalYear}-${selectedMonth}`;
      link.setAttribute('download', `KAKUTEI_ledger_${periodLabel}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast(t.toastCsvExported(periodLabel));
    } catch {
      showToast(lang === 'ja' ? 'CSV出力に失敗しました。' : 'CSV export failed.', 'error');
    }
  };

  const handleExcelExport = () => {
    try {
      exportToExcelWorkbook(periodFilteredEntries, selectedFiscalYear, bsSourceEntries);
      showToast(t.toastExcelExported, 'success');
    } catch (err) {
      console.error('Excel export error:', err);
      showToast(lang === 'ja' ? 'Excel出力に失敗しました。' : 'Excel export failed.', 'error');
    }
  };

  const exportStandalonePrintableHtml = async () => {
    const reportEl = document.getElementById('printable-ledger-report');
    if (!reportEl) {
      showToast(lang === 'ja' ? '印刷用データの生成に失敗しました。' : 'Failed to prepare printable report.', 'error');
      return;
    }
    const htmlContent = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>KAKUTEI 確定申告帳簿 (${selectedFiscalYear})</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Noto Sans JP", sans-serif; color: #0f172a; background: #fff; margin: 24px; line-height: 1.5; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f8fafc; }
  .text-right { text-align: right; }
  .font-bold, .font-black { font-weight: 700; }
  .text-center { text-align: center; }
  .grid { display: grid; gap: 12px; }
  .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media print { body { margin: 0; } }
</style>
</head>
<body>${reportEl.innerHTML}</body>
</html>`;
    const fileName = `KAKUTEI_帳簿レポート_${selectedFiscalYear}.html`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const navAny = navigator as Navigator & { canShare?: (data: ShareData) => boolean };

    try {
      const file = new File([blob], fileName, { type: 'text/html' });
      if (typeof navAny.share === 'function' && (!navAny.canShare || navAny.canShare({ files: [file] }))) {
        await navAny.share({ title: `KAKUTEI (${selectedFiscalYear})`, files: [file] });
        return;
      }
    } catch {
      // Fall through to standard file download if share sheet is cancelled or unsupported
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(
      lang === 'ja'
        ? '印刷・PDF保存用のHTML帳簿を保存しました。ブラウザで開いてPDF出力できます。'
        : 'Saved printable HTML report. Open it in a browser to print or save as PDF.',
      'success'
    );
  };

  const handlePrintPdf = () => {
    const winAny = window as Window & { Capacitor?: { isNativePlatform?: () => boolean } };
    const isAndroidWebView =
      Boolean(winAny.Capacitor?.isNativePlatform?.()) || /; wv\)/i.test(navigator.userAgent);
    if (isAndroidWebView || typeof window.print !== 'function') {
      void exportStandalonePrintableHtml();
      return;
    }
    showToast(t.toastPrintOpening, 'info');
    setTimeout(() => {
      try {
        window.print();
      } catch {
        void exportStandalonePrintableHtml();
      }
    }, 400);
  };

  const triggerJsonBackup = () => {
    try {
      const backupData = JSON.stringify(activeEntries, null, 2);
      const blob = new Blob([backupData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `kakutei_backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast(t.toastJsonDownloaded);
    } catch {
      showToast(lang === 'ja' ? 'バックアップの作成に失敗しました。' : 'Backup failed.', 'error');
    }
  };

  const handleJsonImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(String(event.target?.result || ''));
        if (!Array.isArray(parsed)) {
          showToast(t.toastJsonInvalid, 'error');
          return;
        }

        const errorDetails: string[] = [];
        parsed.forEach((item, idx) => {
          const rowNo = idx + 1;
          const dAmt = Number(item?.debitAmount);
          const cAmt = Number(item?.creditAmount ?? item?.debitAmount);
          const label = [item?.date, item?.description].filter(Boolean).join(' / ') || `#${rowNo}`;
          if (typeof item?.date !== 'string' || typeof item?.debitAccount !== 'string' || typeof item?.creditAccount !== 'string') {
            errorDetails.push(`#${rowNo} (${label})`);
          } else if (!Number.isFinite(dAmt) || !Number.isFinite(cAmt) || dAmt <= 0 || cAmt <= 0) {
            errorDetails.push(`#${rowNo} (${label}: ¥${dAmt || 0})`);
          } else if (dAmt !== cAmt) {
            errorDetails.push(`#${rowNo} (${label}: ¥${dAmt.toLocaleString()} ≠ ¥${cAmt.toLocaleString()})`);
          }
        });

        if (errorDetails.length === 0) {
          const normalized: JournalEntry[] = parsed.map((item, idx) => ({
            ...item,
            id: item.id || `import-${Date.now()}-${idx}`,
            debitAmount: Number(item.debitAmount),
            creditAmount: Number(item.creditAmount ?? item.debitAmount),
            description: item.description || '',
          }));
          if (window.confirm(t.toastJsonImportConfirm(normalized.length))) {
            setEntries(normalized);
            showToast(t.toastJsonRestored, 'success');
            setActiveTab('journal');
          }
        } else {
          const preview = errorDetails.slice(0, 2).join(', ');
          const extra = errorDetails.length > 2 ? ` (+${errorDetails.length - 2})` : '';
          showToast(`${t.toastJsonInvalid} [${preview}${extra}]`, 'error');
        }
      } catch {
        showToast(t.toastJsonParseErr, 'error');
      }
    };
    reader.readAsText(file);
  };

  const saveResetSnapshot = (action: 'clear' | 'sample') => {
    const activeCount = entries.filter((e) => !e.deletedAt).length;
    if (entries.length === 0) return;
    setResetBackup({
      entries,
      savedAt: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
      action,
      count: activeCount,
    });
  };

  const handleClearAllEntries = () => {
    saveResetSnapshot('clear');
    setEntries([]);
    setExpandedEntryId(null);
    playFeedback('delete');
    setUndoToast({
      id: `reset-clear-${Date.now()}`,
      kind: 'reset',
      label: t.toastClearedAll,
    });
  };

  const resetToDefault = () => {
    saveResetSnapshot('sample');
    setEntries(INITIAL_ENTRIES);
    setSelectedFiscalYear('2026');
    setSelectedMonth('all');
    setExpandedEntryId(null);
    playFeedback('tap');
    setUndoToast({
      id: `reset-sample-${Date.now()}`,
      kind: 'reset',
      label: t.toastResetSample,
    });
  };

  const handleRestoreFromResetBackup = () => {
    if (!resetBackup || resetBackup.entries.length === 0) return;
    const restoredCount = resetBackup.count;
    setEntries(resetBackup.entries);
    setResetBackup(null);
    setUndoToast(null);
    playFeedback('restore');
    const msg =
      lang === 'en'
        ? `Restored ${restoredCount} entries from before reset.`
        : lang === 'ko'
          ? `초기화 전 데이터(${restoredCount}건)를 복원했습니다.`
          : lang === 'zh'
            ? `已恢复初始化前的 ${restoredCount} 笔分录数据。`
            : `初期化前のデータ（${restoredCount}件）を復元しました！`;
    setToast({ message: msg, type: 'success' });
  };

  // --- FILTERED & GROUPED ENTRIES ---
  const filteredEntries = React.useMemo(() => {
    return periodFilteredEntries.filter((entry) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesKeyword =
        q === '' ||
        entry.description.toLowerCase().includes(q) ||
        entry.debitAccount.toLowerCase().includes(q) ||
        entry.creditAccount.toLowerCase().includes(q) ||
        accountName(entry.debitAccount).toLowerCase().includes(q) ||
        accountName(entry.creditAccount).toLowerCase().includes(q);
      const matchesAccount =
        filterAccount === 'all' || entry.debitAccount === filterAccount || entry.creditAccount === filterAccount;
      const startMatch = !filterStartDate || entry.date >= filterStartDate;
      const endMatch = !filterEndDate || entry.date <= filterEndDate;
      return matchesKeyword && matchesAccount && startMatch && endMatch;
    });
  }, [periodFilteredEntries, searchQuery, filterAccount, filterStartDate, filterEndDate, accountName]);

  const activeFilterCount =
    (filterAccount !== 'all' ? 1 : 0) +
    (filterStartDate ? 1 : 0) +
    (filterEndDate ? 1 : 0) +
    (groupByMode !== 'none' ? 1 : 0);

  const groupedEntries = React.useMemo(() => {
    if (groupByMode === 'none') return null;
    const groups: { [key: string]: JournalEntry[] } = {};
    filteredEntries.forEach((entry) => {
      let groupKey = '—';
      if (entry.date && entry.date.length >= 7) {
        if (groupByMode === 'month') {
          const parts = entry.date.split('-');
          if (parts.length >= 2) {
            groupKey =
              lang === 'en'
                ? `${parts[0]}-${parts[1]}`
                : lang === 'ko'
                  ? `${parts[0]}년 ${Number(parts[1])}월`
                  : `${parts[0]}年${parts[1]}月`;
          } else {
            groupKey = entry.date.substring(0, 7);
          }
        } else {
          groupKey = t.fiscalYearSuffix(entry.date.substring(0, 4));
        }
      }
      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(entry);
    });

    const sortedKeys = Object.keys(groups).sort((a, b) =>
      sortOrder === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
    );

    return sortedKeys.map((key) => {
      const list = groups[key];
      const groupReport = calculateReport(list);
      return {
        groupTitle: key,
        entries: list,
        totalEntries: list.length,
        totalRevenues: groupReport.totalRevenues,
        totalExpenses: groupReport.totalExpenses,
      };
    });
  }, [filteredEntries, groupByMode, sortOrder, lang, t]);

  // --- LEDGERS & AUXILIARY BOOKS (売上帳バグ修正済) ---
  const ledgerDisplayRows = React.useMemo(() => {
    const matching = bsSourceEntries
      .filter((entry) => entry.debitAccount === ledgerAccount || entry.creditAccount === ledgerAccount)
      .sort((a, b) => a.date.localeCompare(b.date));

    const isDebitNormal = isDebitBalanceAccount(ledgerAccount);
    let balance = 0;

    return matching
      .map((entry) => {
        let change = 0;
        if (entry.debitAccount === ledgerAccount) {
          change += isDebitNormal ? entry.debitAmount : -entry.debitAmount;
        }
        if (entry.creditAccount === ledgerAccount) {
          change += isDebitNormal ? -entry.creditAmount : entry.creditAmount;
        }
        balance += change;
        return { ...entry, change, balance };
      })
      .reverse();
  }, [bsSourceEntries, ledgerAccount]);

  const salesEntries = React.useMemo(
    () =>
      periodFilteredEntries
        .filter((e) => isRevenueAccount(e.creditAccount) || isRevenueAccount(e.debitAccount))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [periodFilteredEntries]
  );

  const salesNetTotal = React.useMemo(
    () =>
      salesEntries.reduce((sum, e) => {
        let delta = 0;
        if (isRevenueAccount(e.creditAccount)) delta += e.creditAmount;
        if (isRevenueAccount(e.debitAccount)) delta -= e.debitAmount;
        return sum + delta;
      }, 0),
    [salesEntries]
  );

  const expenseEntries = React.useMemo(
    () =>
      periodFilteredEntries
        .filter((e) => isExpenseAccount(e.debitAccount) || isExpenseAccount(e.creditAccount))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [periodFilteredEntries]
  );

  const expenseNetTotal = React.useMemo(
    () =>
      expenseEntries.reduce((sum, e) => {
        let delta = 0;
        if (isExpenseAccount(e.debitAccount)) delta += e.debitAmount;
        if (isExpenseAccount(e.creditAccount)) delta -= e.creditAmount;
        return sum + delta;
      }, 0),
    [expenseEntries]
  );

  const topExpensesSorted = React.useMemo(
    () => [...report.expenses].filter((x) => x.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 5),
    [report.expenses]
  );

  const openQuickSheet = (mode: QuickEntryMode = 'manual', entryToEdit: JournalEntry | null = null) => {
    playFeedback('sheetOpen');
    setEditingEntry(entryToEdit);
    setQuickSheetMode(mode);
    setQuickSheetOpen(true);
  };

  const toggleEntryExpanded = (id: string) => {
    playFeedback('tap');
    setOpenSwipeId(null);
    setExpandedEntryId((prev) => (prev === id ? null : id));
  };

  const toggleSelectionMode = () => {
    playFeedback('tap');
    setSelectionMode((prev) => {
      const next = !prev;
      setSelectedEntryIds(new Set());
      setExpandedEntryId(null);
      setOpenSwipeId(null);
      return next;
    });
  };

  const toggleEntrySelection = (id: string) => {
    playFeedback('tap');
    setSelectedEntryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const enterSelectionWithEntry = (id: string) => {
    playFeedback('tap');
    setSelectionMode(true);
    setExpandedEntryId(null);
    setOpenSwipeId(null);
    setSelectedEntryIds(new Set([id]));
  };

  const filteredEntryIds = React.useMemo(() => filteredEntries.map((e) => e.id), [filteredEntries]);
  const selectedInFilterCount = React.useMemo(
    () => filteredEntryIds.filter((id) => selectedEntryIds.has(id)).length,
    [filteredEntryIds, selectedEntryIds]
  );
  const isAllFilteredSelected =
    filteredEntryIds.length > 0 && selectedInFilterCount === filteredEntryIds.length;

  const toggleSelectAllFiltered = () => {
    playFeedback('tap');
    if (isAllFilteredSelected) {
      setSelectedEntryIds(new Set());
    } else {
      setSelectedEntryIds(new Set(filteredEntryIds));
    }
  };

  const jumpToLedgerAccount = (account: string) => {
    playFeedback('tap');
    setLedgerAccount(account);
    setLedgerMode('general');
    setActiveTab('ledger');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const detailLabels = {
    viewLedger: lang === 'en' ? 'Ledger' : lang === 'ko' ? '원장 보기' : lang === 'zh' ? '查看总账' : '元帳を見る',
    memoTitle: lang === 'en' ? 'Note / AI Explanation' : lang === 'ko' ? '메모 · AI 해설' : lang === 'zh' ? '备注 · AI 说明' : '解説・メモ',
    errorTag: lang === 'en' ? 'Error' : lang === 'ko' ? '오류' : lang === 'zh' ? '错误' : '要修正',
    debitDetail: lang === 'en' ? 'Debit' : lang === 'ko' ? '차변' : lang === 'zh' ? '借方' : '借方',
    creditDetail: lang === 'en' ? 'Credit' : lang === 'ko' ? '대변' : lang === 'zh' ? '貸方' : '貸方',
    fullDesc: lang === 'en' ? 'Description' : lang === 'ko' ? '적요' : lang === 'zh' ? '摘要' : '摘要',
    deleteShort: lang === 'en' ? 'Delete' : lang === 'ko' ? '삭제' : lang === 'zh' ? '删除' : '削除',
    selectBtn: lang === 'en' ? 'Select' : lang === 'ko' ? '선택' : lang === 'zh' ? '选择' : '選択',
    doneBtn: lang === 'en' ? 'Done' : lang === 'ko' ? '완료' : lang === 'zh' ? '完成' : '完了',
    selectedCount: (n: number) =>
      lang === 'en'
        ? `${n} selected`
        : lang === 'ko'
          ? `${n}건 선택됨`
          : lang === 'zh'
            ? `已选 ${n} 笔`
            : `${n}件を選択中`,
    deleteSelected: (n: number) =>
      lang === 'en'
        ? `Delete (${n})`
        : lang === 'ko'
          ? `삭제 (${n})`
          : lang === 'zh'
            ? `删除 (${n})`
            : `削除 (${n})`,
  };

  // Compact mobile journal row — left-swipe to delete, tap to expand details, long-press or 'Select' for multi-delete
  const renderMobileJournalCard = (entry: JournalEntry) => {
    const visual = getEntryVisualKind(entry);
    const primaryBadge = getAccountBadgeTheme(visual.primaryAccount);
    const hasMismatch = entry.debitAmount !== entry.creditAmount;
    const hasEntryError = hasMismatch || errorEntryIdSet.has(entry.id);
    const isExpanded = expandedEntryId === entry.id;
    const isSelected = selectedEntryIds.has(entry.id);

    const expandedContent = (
      <div className="px-3.5 pb-3 pt-1 bg-[var(--app-surface-subtle)] border-t border-[var(--app-border)] space-y-2.5 text-xs">
        <div className="grid grid-cols-2 gap-2 pt-1.5">
          <div className="rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] px-2.5 py-1.5">
            <span className="text-[10px] text-[var(--app-text-muted)] block">{detailLabels.debitDetail}</span>
            <span className="font-bold text-[var(--app-text)] block truncate">{accountName(entry.debitAccount)}</span>
            <span className="font-mono tabular-nums text-[11px] text-[var(--app-text-secondary)]">
              ¥{entry.debitAmount.toLocaleString()}
            </span>
          </div>
          <div className="rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] px-2.5 py-1.5">
            <span className="text-[10px] text-[var(--app-text-muted)] block">{detailLabels.creditDetail}</span>
            <span className="font-bold text-[var(--app-text)] block truncate">{accountName(entry.creditAccount)}</span>
            <span
              className="font-mono tabular-nums text-[11px]"
              style={{ color: hasMismatch ? 'var(--app-clay)' : 'var(--app-text-secondary)' }}
            >
              ¥{entry.creditAmount.toLocaleString()}
            </span>
          </div>
        </div>

        {hasMismatch && (
          <div
            className="rounded-lg px-2.5 py-1.5 border text-[11px] font-bold flex items-center gap-1.5"
            style={{
              color: 'var(--app-clay)',
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-clay-border)',
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              ¥{entry.debitAmount.toLocaleString()} ≠ ¥{entry.creditAmount.toLocaleString()}
            </span>
          </div>
        )}

        <div className="space-y-1">
          <span className="text-[10px] text-[var(--app-text-muted)] block">{detailLabels.fullDesc}</span>
          <p className="text-xs text-[var(--app-text)] leading-relaxed break-words">{entry.description}</p>
          {entry.explanation && (
            <p className="text-[11px] text-[var(--app-text-secondary)] leading-relaxed bg-[var(--app-surface)] border border-[var(--app-border)] rounded-lg px-2.5 py-1.5 mt-1">
              {entry.explanation}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => openQuickSheet('manual', entry)}
            className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-[var(--app-accent)] text-[var(--app-accent-text)] font-bold text-xs inline-flex items-center justify-center gap-1.5 tap-scale cursor-pointer whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{t.editLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => jumpToLedgerAccount(visual.primaryAccount)}
            className="min-h-[36px] px-2.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-text-secondary)] hover:text-[var(--app-text)] font-semibold text-xs inline-flex items-center justify-center gap-1 tap-scale cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{detailLabels.viewLedger}</span>
          </button>
          <button
            type="button"
            onClick={() => handleDeleteEntry(entry.id)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-text-muted)] hover:text-[var(--app-clay)] tap-scale cursor-pointer"
            aria-label={t.moveToTrashLabel}
            title={t.moveToTrashLabel}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );

    return (
      <SwipeableMobileRow
        key={entry.id}
        id={entry.id}
        isExpanded={isExpanded}
        isSwipedOpen={openSwipeId === entry.id}
        onSwipeOpenChange={setOpenSwipeId}
        selectionMode={selectionMode}
        isSelected={isSelected}
        onToggleSelect={() => toggleEntrySelection(entry.id)}
        onEnterSelectionWithSelf={() => enterSelectionWithEntry(entry.id)}
        onTapRow={() => toggleEntryExpanded(entry.id)}
        onDelete={() => handleDeleteEntry(entry.id)}
        deleteLabel={detailLabels.deleteShort}
        rowBgStyle={hasEntryError ? { backgroundColor: 'var(--app-clay-bg)' } : undefined}
        expandedContent={expandedContent}
      >
        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap shrink-0"
              style={{
                color: primaryBadge.text,
                backgroundColor: primaryBadge.bg,
                borderColor: primaryBadge.border,
              }}
            >
              {accountName(visual.primaryAccount)}
            </span>
            <span className="text-[13px] font-medium text-[var(--app-text)] truncate">
              {entry.description}
            </span>
            {entry.isAiGenerated && (
              <Sparkles className="w-3 h-3 shrink-0" style={{ color: 'var(--app-ochre)' }} />
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[var(--app-text-muted)] min-w-0">
            <span className="font-mono tabular-nums whitespace-nowrap shrink-0">{entry.date}</span>
            <span className="opacity-50" aria-hidden="true">·</span>
            <span className="truncate">
              {accountName(entry.debitAccount)} → {accountName(entry.creditAccount)}
            </span>
            {hasEntryError && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold shrink-0"
                style={{ color: 'var(--app-clay)', backgroundColor: 'var(--app-surface)' }}
              >
                <AlertTriangle className="w-2.5 h-2.5" />
                {detailLabels.errorTag}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center shrink-0">
          <span
            className="font-mono tabular-nums text-sm font-bold tracking-tight whitespace-nowrap"
            style={{ color: hasEntryError ? 'var(--app-clay)' : visual.amountColor }}
          >
            {visual.sign}¥{entry.debitAmount.toLocaleString()}
          </span>
        </div>
      </SwipeableMobileRow>
    );
  };

  // Compact desktop journal row — hover reveals subtle right-edge trash icon, click expands details, 'Select' enables multi-delete
  const renderDesktopJournalRow = (entry: JournalEntry) => {
    const debitBadge = getAccountBadgeTheme(entry.debitAccount);
    const creditBadge = getAccountBadgeTheme(entry.creditAccount);
    const visual = getEntryVisualKind(entry);
    const hasMismatch = entry.debitAmount !== entry.creditAmount;
    const hasEntryError = hasMismatch || errorEntryIdSet.has(entry.id);
    const isExpanded = !selectionMode && expandedEntryId === entry.id;
    const isSelected = selectedEntryIds.has(entry.id);

    return (
      <React.Fragment key={entry.id}>
        <tr
          onClick={() => (selectionMode ? toggleEntrySelection(entry.id) : toggleEntryExpanded(entry.id))}
          aria-expanded={selectionMode ? undefined : isExpanded}
          aria-selected={selectionMode ? isSelected : undefined}
          className="group hover:bg-[var(--app-surface-subtle)] transition-colors cursor-pointer"
          style={
            isSelected
              ? { backgroundColor: 'var(--app-surface-subtle)' }
              : hasEntryError
                ? { backgroundColor: 'var(--app-clay-bg)' }
                : undefined
          }
        >
          {selectionMode && (
            <td
              className="py-2.5 pl-4 pr-1 w-9 whitespace-nowrap"
              onClick={(e) => {
                e.stopPropagation();
                toggleEntrySelection(entry.id);
              }}
            >
              <span
                role="checkbox"
                aria-checked={isSelected}
                aria-label={entry.description}
                className={`w-[18px] h-[18px] rounded-md border inline-flex items-center justify-center transition-colors ${
                  isSelected
                    ? 'bg-[var(--app-accent)] border-[var(--app-accent)] text-[var(--app-accent-text)]'
                    : 'bg-[var(--app-surface)] border-[var(--app-border-strong)]'
                }`}
              >
                {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
              </span>
            </td>
          )}
          <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[var(--app-text-muted)] whitespace-nowrap">
            {entry.date}
          </td>
          <td className="py-2.5 px-2.5 whitespace-nowrap">
            <span
              className="font-semibold text-[11px] px-2 py-0.5 rounded-md inline-block border"
              style={{ color: debitBadge.text, backgroundColor: debitBadge.bg, borderColor: debitBadge.border }}
            >
              {accountName(entry.debitAccount)}
            </span>
          </td>
          <td className="py-2.5 px-1 text-center text-[var(--app-border-strong)]">
            <ArrowRight className="w-3 h-3 mx-auto" />
          </td>
          <td className="py-2.5 px-2.5 whitespace-nowrap">
            <span
              className="font-semibold text-[11px] px-2 py-0.5 rounded-md inline-block border"
              style={{ color: creditBadge.text, backgroundColor: creditBadge.bg, borderColor: creditBadge.border }}
            >
              {accountName(entry.creditAccount)}
            </span>
          </td>
          <td className="py-2.5 px-3 text-right whitespace-nowrap">
            <div className="flex flex-col items-end">
              <span
                className="font-mono tabular-nums text-[13px] font-bold"
                style={{ color: hasEntryError ? 'var(--app-clay)' : visual.amountColor }}
              >
                {visual.sign}¥{entry.debitAmount.toLocaleString()}
              </span>
              {hasMismatch && (
                <span
                  className="inline-flex items-center gap-0.5 text-[10px] font-mono tabular-nums font-bold"
                  style={{ color: 'var(--app-clay)' }}
                >
                  <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                  <span>≠ ¥{entry.creditAmount.toLocaleString()}</span>
                </span>
              )}
            </div>
          </td>
          <td className="py-2.5 pl-4 pr-3 max-w-md">
            <div className="text-[13px] font-medium text-[var(--app-text)] flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate">{entry.description}</span>
                {entry.isAiGenerated && (
                  <Sparkles className="w-3 h-3 shrink-0" style={{ color: 'var(--app-ochre)' }} />
                )}
                {hasEntryError && (
                  <span
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0"
                    style={{ color: 'var(--app-clay)', backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-clay-border)' }}
                  >
                    <AlertTriangle className="w-2.5 h-2.5" />
                    {hasMismatch ? `${t.thDebit} ≠ ${t.thCredit}` : detailLabels.errorTag}
                  </span>
                )}
              </div>

              {!selectionMode && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteEntry(entry.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity p-1.5 rounded-lg text-[var(--app-text-muted)] hover:text-[var(--app-clay)] hover:bg-[var(--app-clay-bg)] cursor-pointer shrink-0"
                  title={t.moveToTrashLabel}
                  aria-label={t.moveToTrashLabel}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </td>
        </tr>

        {/* Smoothly Expandable Detail Row */}
        <AnimatePresence initial={false}>
          {isExpanded && (
            <tr className="bg-[var(--app-surface-subtle)]">
              <td colSpan={selectionMode ? 7 : 6} className="p-0 border-t border-[var(--app-border)]">
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--app-text-secondary)]">
                        <span>
                          <strong className="text-[var(--app-text)]">{detailLabels.debitDetail}:</strong>{' '}
                          {accountName(entry.debitAccount)}（¥{entry.debitAmount.toLocaleString()}）
                        </span>
                        <span>
                          <strong className="text-[var(--app-text)]">{detailLabels.creditDetail}:</strong>{' '}
                          {accountName(entry.creditAccount)}（¥{entry.creditAmount.toLocaleString()}）
                        </span>
                      </div>
                      <p className="text-xs text-[var(--app-text)] leading-relaxed break-words">
                        <span className="text-[var(--app-text-muted)] mr-1.5">{detailLabels.fullDesc}:</span>
                        {entry.description}
                      </p>
                      {entry.explanation && (
                        <p className="text-[11px] text-[var(--app-text-secondary)] leading-relaxed">
                          <span className="text-[var(--app-text-muted)] mr-1.5">{detailLabels.memoTitle}:</span>
                          {entry.explanation}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openQuickSheet('manual', entry)}
                        className="h-[34px] px-3 rounded-lg bg-[var(--app-accent)] text-[var(--app-accent-text)] font-bold text-xs inline-flex items-center gap-1.5 tap-scale cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t.editLabel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToLedgerAccount(visual.primaryAccount)}
                        className="h-[34px] px-3 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-text-secondary)] hover:text-[var(--app-text)] font-semibold text-xs inline-flex items-center gap-1.5 tap-scale cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{detailLabels.viewLedger}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="h-[34px] w-[34px] rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-text-muted)] hover:text-[var(--app-clay)] hover:bg-[var(--app-clay-bg)] inline-flex items-center justify-center tap-scale cursor-pointer shrink-0"
                        title={t.moveToTrashLabel}
                        aria-label={t.moveToTrashLabel}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </td>
            </tr>
          )}
        </AnimatePresence>
      </React.Fragment>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-[100dvh] overflow-x-clip app-canvas font-sans antialiased flex flex-col">
        {/* Hidden File Inputs */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleJsonImport}
          onClick={(e) => { (e.target as HTMLInputElement).value = ''; }}
          accept=".json"
          className="hidden"
        />
        <input
          type="file"
          ref={documentFileInputRef}
          onChange={handleDocumentUpload}
          onClick={(e) => { (e.target as HTMLInputElement).value = ''; }}
          accept="image/*,application/pdf,.pdf,.xlsx,.xls,.csv"
          className="hidden"
        />

        {/* Top Status Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              id="toast-banner"
              key={toast.message}
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="fixed top-[calc(env(safe-area-inset-top,0px)+58px)] right-3 left-3 sm:left-auto sm:right-4 z-50 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl app-surface border shadow-xl sm:max-w-sm"
            >
              {toast.type === 'success' && <CheckCircle className="w-4 h-4 text-[var(--app-sage)] shrink-0" />}
              {toast.type === 'info' && <Sparkles className="w-4 h-4 text-[var(--app-ochre)] shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-[var(--app-clay)] shrink-0" />}
              <span className="text-xs sm:text-[13px] font-medium text-[var(--app-text)] leading-snug">{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Undo Toast */}
        <AnimatePresence>
          {undoToast && (
            <motion.div
              key={undoToast.id}
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] md:bottom-6 inset-x-3 md:left-1/2 md:right-auto md:-translate-x-1/2 z-50 md:w-full md:max-w-md"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center justify-between gap-2.5 pl-3.5 pr-1.5 py-1.5 rounded-2xl bg-[var(--app-accent)] text-[var(--app-accent-text)] shadow-2xl border border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  {undoToast.kind === 'reset' ? (
                    <RotateCcw className="w-3.5 h-3.5 opacity-85 shrink-0" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5 opacity-80 shrink-0" />
                  )}
                  <span className="text-xs sm:text-sm font-medium truncate">
                    {undoToast.kind === 'reset' || undoToast.kind === 'batch'
                      ? undoToast.label
                      : t.movedToTrashToast}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleUndoDelete}
                  className="min-h-[36px] px-3 rounded-xl bg-[var(--app-surface)] text-[var(--app-text)] font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 tap-scale cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.undoBtn}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sticky Minimal Glass Header */}
        <header id="main-header" className="sticky top-0 z-40 pt-safe app-header-glass border-b">
          <div className="max-w-6xl mx-auto h-[50px] sm:h-[56px] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2 min-w-0 min-h-[38px] text-left tap-scale cursor-pointer shrink-0"
              title={t.scrollTopTitle}
            >
              <KakuteiLogo className="w-7 h-7 sm:w-8 sm:h-8" variant="c" />
              <div className="min-w-0 flex items-baseline gap-2">
                <span className="text-[15px] sm:text-[17px] font-extrabold tracking-[0.04em] text-[var(--app-text)] whitespace-nowrap">
                  KAKUTEI
                </span>
                <span className="hidden lg:inline text-[var(--app-border-strong)] text-xs select-none">｜</span>
                <span className="hidden lg:inline text-xs font-medium text-[var(--app-text-secondary)] whitespace-nowrap">
                  {t.headerSubtitle}
                </span>
              </div>
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Mobile compact auto-save status button */}
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  showToast(`${t.autoSaveOn} · ${t.savedAt} ${lastSavedTime} · ${t.lastEntry} ${latestEntryDate}`, 'info');
                }}
                className="md:hidden h-[36px] px-2 flex items-center gap-1 rounded-xl text-[11px] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
                aria-label={t.autoSaveOn}
              >
                <CheckCircle className="w-3.5 h-3.5 text-[var(--app-sage)] shrink-0" />
                <span className="font-mono tabular-nums font-medium">{lastSavedTime}</span>
              </button>

              {/* Desktop auto-save pill */}
              <div className="hidden md:flex items-center gap-2 text-[11px] text-[var(--app-text-secondary)] px-3 py-1.5 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] whitespace-nowrap">
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--app-sage)]">
                  <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.autoSaveOn}</span>
                </span>
                <span className="text-[var(--app-border-strong)]">·</span>
                <span className="font-mono tabular-nums text-[var(--app-text-muted)]">{t.savedAt} {lastSavedTime}</span>
                <span className="text-[var(--app-border-strong)]">·</span>
                <span className="font-mono tabular-nums text-[var(--app-text-muted)]">{t.lastEntry} {latestEntryDate}</span>
              </div>

              {/* Settings Button */}
              <button
                type="button"
                onClick={() => {
                  playFeedback('sheetOpen');
                  setShowSettingsSheet(true);
                }}
                className="h-[36px] sm:h-[38px] px-2 sm:px-3 flex items-center justify-center gap-1.5 rounded-xl text-[var(--app-text-secondary)] hover:text-[var(--app-text)] bg-[var(--app-surface-subtle)] sm:bg-[var(--app-surface)] border border-[var(--app-border)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer shrink-0"
                aria-label={t.settingsBtn}
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">{t.settingsBtn}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Container (Minimal, compact on mobile, balanced on desktop) */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-24 md:pb-10 flex flex-col gap-3.5 sm:gap-5">
          {/* --- KPI & PERIOD STRIP (Compact, crisp typography, zero awkward line breaks) --- */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="app-card rounded-2xl overflow-hidden"
          >
            {/* Mobile Minimal KPI layout */}
            <div className="md:hidden divide-y divide-[var(--app-border)]">
              <div className="px-3.5 py-3 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[var(--app-text-muted)] whitespace-nowrap">
                    {t.netIncomeLabel}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 whitespace-nowrap"
                    style={
                      bsReport.isBalanced
                        ? { color: 'var(--app-sage)', backgroundColor: 'var(--app-sage-bg)', borderColor: 'var(--app-sage-border)' }
                        : { color: 'var(--app-clay)', backgroundColor: 'var(--app-clay-bg)', borderColor: 'var(--app-clay-border)' }
                    }
                  >
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    {bsReport.isBalanced ? t.balancedBadge : t.unbalancedBadge(bsReport.balanceDiff.toLocaleString())}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <span
                    className="font-mono tabular-nums text-[22px] leading-tight font-extrabold tracking-tight"
                    style={{ color: report.netIncome >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                  >
                    ¥{report.netIncome.toLocaleString()}
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-[var(--app-text-secondary)] whitespace-nowrap">
                      {t.salesShort} <strong className="font-mono tabular-nums text-[var(--app-text)] font-semibold">¥{report.totalRevenues.toLocaleString()}</strong>
                    </span>
                    <span className="text-[var(--app-border-strong)]">/</span>
                    <span className="text-[var(--app-text-secondary)] whitespace-nowrap">
                      {t.expensesShort} <strong className="font-mono tabular-nums text-[var(--app-text)] font-semibold">¥{report.totalExpenses.toLocaleString()}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 divide-x divide-[var(--app-border)]">
                <div className="px-3.5 py-2 flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-medium text-[var(--app-text-muted)] whitespace-nowrap">{t.journalCountLabel}</span>
                  <span className="font-mono tabular-nums text-xs font-bold text-[var(--app-text)] whitespace-nowrap shrink-0">
                    {periodFilteredEntries.length}
                    {t.countUnit && <span className="text-[10px] font-normal text-[var(--app-text-muted)] ml-0.5">{t.countUnit}</span>}
                  </span>
                </div>
                <div className="px-3.5 py-2 flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-medium text-[var(--app-text-muted)] whitespace-nowrap">{t.totalAssetsShort}</span>
                  <span className="font-mono tabular-nums text-xs font-bold text-[var(--app-text)] whitespace-nowrap shrink-0">
                    ¥{bsReport.totalAssets.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Desktop 3-Column KPI Grid */}
            <div className="hidden md:grid grid-cols-3 divide-x divide-[var(--app-border)]">
              <div className="px-6 py-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[var(--app-text-muted)] tracking-wide whitespace-nowrap">
                  {t.netIncomeLabel}
                </span>
                <span
                  className="font-mono tabular-nums text-2xl font-extrabold tracking-tight"
                  style={{ color: report.netIncome >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                >
                  ¥{report.netIncome.toLocaleString()}
                </span>
                <span className="text-[11px] text-[var(--app-text-muted)] font-mono tabular-nums whitespace-nowrap">
                  {t.salesShort} ¥{report.totalRevenues.toLocaleString()} − {t.expensesShort} ¥{report.totalExpenses.toLocaleString()}
                </span>
              </div>

              <div className="px-6 py-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[var(--app-text-muted)] tracking-wide whitespace-nowrap">
                  {t.periodJournalCountLabel}
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-mono tabular-nums text-2xl font-extrabold tracking-tight text-[var(--app-text)]">
                    {periodFilteredEntries.length}
                  </span>
                  {t.countUnit && <span className="text-xs font-medium text-[var(--app-text-muted)]">{t.countUnit}</span>}
                </div>
                <span className="text-[11px] text-[var(--app-text-muted)] font-mono tabular-nums whitespace-nowrap">
                  {t.totalAssetsEnding} ¥{bsReport.totalAssets.toLocaleString()}
                </span>
              </div>

              <div className="px-6 py-4 flex flex-col gap-1 justify-center">
                <span className="text-[11px] font-semibold text-[var(--app-text-muted)] tracking-wide whitespace-nowrap">
                  {t.balanceCheckTitle}
                </span>
                <div
                  className="inline-flex items-center gap-1.5 font-bold text-base tabular-nums whitespace-nowrap"
                  style={{ color: bsReport.isBalanced ? 'var(--app-sage)' : 'var(--app-clay)' }}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {bsReport.isBalanced
                      ? t.balancedFull
                      : t.unbalancedFull(bsReport.balanceDiff.toLocaleString())}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--app-text-muted)] font-mono tabular-nums whitespace-nowrap">
                  {t.bsTotalLabel} ¥{bsReport.bsLeftTotal.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Period Selector Bar */}
            <div className="app-surface-subtle border-t px-3 sm:px-5 py-2 sm:py-2.5">
              <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full">
                <div className="relative h-[38px] sm:h-[42px] flex items-center rounded-xl app-input">
                  <Calendar className="w-3.5 h-3.5 text-[var(--app-text-muted)] shrink-0 absolute left-3 pointer-events-none" />
                  <select
                    aria-label={t.yearAria}
                    value={selectedFiscalYear}
                    onChange={(e) => {
                      playFeedback('tap');
                      setSelectedFiscalYear(e.target.value);
                    }}
                    className="appearance-none bg-transparent text-[var(--app-text)] text-xs sm:text-[13px] font-bold font-mono tabular-nums focus:outline-hidden cursor-pointer w-full h-full pl-8 pr-7 desktop-compact"
                  >
                    <option value="all">{t.allPeriods}</option>
                    {availableFiscalYears.map((year) => (
                      <option key={year} value={year}>
                        {t.fiscalYearSuffix(year)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--app-text-muted)] shrink-0 absolute right-2.5 pointer-events-none" />
                </div>

                <div className="relative h-[38px] sm:h-[42px] flex items-center rounded-xl app-input">
                  <select
                    aria-label={t.monthAria}
                    value={selectedMonth}
                    onChange={(e) => {
                      playFeedback('tap');
                      setSelectedMonth(e.target.value);
                    }}
                    className="appearance-none bg-transparent text-[var(--app-text)] text-xs sm:text-[13px] font-bold font-mono tabular-nums focus:outline-hidden cursor-pointer w-full h-full pl-3.5 pr-7 desktop-compact"
                  >
                    <option value="all">{t.fullYearOption}</option>
                    {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) => (
                      <option key={m} value={m}>
                        {t.monthLabel(Number(m))}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--app-text-muted)] shrink-0 absolute right-2.5 pointer-events-none" />
                </div>
              </div>
            </div>
          </motion.section>

          {/* --- PINPOINTED BALANCE MISMATCH & ERROR DIAGNOSTICS PANEL (Only shown if errors/warnings exist) --- */}
          <BalanceErrorPanel
            diagnostics={balanceDiagnostics}
            entries={bsSourceEntries}
            onEditEntry={(entry) => openQuickSheet('manual', entry)}
          />

          {/* --- UNIVERSAL 4-TAB SEGMENTED NAVIGATION (Works seamlessly on Mobile & Desktop with compact 1-line layout) --- */}
          <nav
            role="tablist"
            aria-label={t.navJournal}
            className="grid grid-cols-4 gap-1 sm:gap-1.5 w-full bg-[var(--app-surface-muted)] border border-[var(--app-border)] rounded-xl sm:rounded-2xl p-1 sm:p-1.5"
          >
            {(
              [
                { id: 'journal', label: t.navJournal, mobileLabel: t.navJournal, icon: FileSpreadsheet },
                { id: 'report', label: t.navReport, mobileLabel: t.navReportMobile, icon: BarChart3 },
                { id: 'ledger', label: t.navLedger, mobileLabel: t.navLedgerMobile, icon: BookOpen },
                { id: 'documents', label: t.navDocuments, mobileLabel: t.navDocumentsMobile, icon: FolderArchive, count: activeDocs.length },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    playFeedback('tap');
                    setActiveTab(tab.id);
                  }}
                  className={`relative min-h-[36px] sm:min-h-[42px] w-full flex items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-3 py-1.5 rounded-lg sm:rounded-xl font-semibold text-[11px] sm:text-[13px] transition-colors whitespace-nowrap tap-scale cursor-pointer min-w-0 ${
                    isActive ? 'text-[var(--app-text)]' : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="kakuteiActiveTab"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 app-surface rounded-lg sm:rounded-xl border border-[var(--app-border)] shadow-xs"
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center gap-1 sm:gap-1.5 min-w-0">
                    <Icon className="hidden sm:block w-4 h-4 shrink-0" strokeWidth={isActive ? 2.15 : 1.75} />
                    <span className="sm:hidden truncate">{tab.mobileLabel}</span>
                    <span className="hidden sm:inline truncate">{tab.label}</span>
                    {'count' in tab && tab.count > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--app-border)]/80 text-[10px] font-mono tabular-nums font-bold text-[var(--app-text-secondary)] shrink-0 leading-none">
                        {tab.count}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* --- MAIN TAB CONTENT --- */}
          <AnimatePresence mode="wait">
            {/* ==================== TAB 1: JOURNAL LIST (仕訳帳) ==================== */}
            {activeTab === 'journal' && (
              <motion.div
                key="tab-journal"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-3 sm:gap-4"
              >
                {/* Sample Data Indicator Banner (shown until dismissed or sample entries cleared) */}
                {!sampleBannerDismissed && activeEntries.some((e) => e.id.startsWith('init-')) && (
                  <div className="app-card rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border border-[var(--app-border-strong)]">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Sparkles className="w-4 h-4 text-[var(--app-accent)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--app-text)]">
                          {lang === 'en'
                            ? 'Showing sample bookkeeping data'
                            : lang === 'ko'
                              ? '샘플 장부 데이터를 표시 중입니다'
                              : lang === 'zh'
                                ? '当前正在显示示例记账数据'
                                : 'サンプルデータを表示中です'}
                        </p>
                        <p className="text-[11px] text-[var(--app-text-muted)] leading-snug">
                          {lang === 'en'
                            ? 'Try out the ledger or clear the samples anytime to start your own books.'
                            : lang === 'ko'
                              ? '기능을 체험해 보거나, 원할 때 샘플을 비우고 내 장부를 시작할 수 있습니다.'
                              : lang === 'zh'
                                ? '您可以先试用各项功能，或随时清空示例从空白账簿开始。'
                                : '動作を試したあと、いつでも白紙の帳簿から自分の記帳を始められます。'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => {
                          handleClearAllEntries();
                          setStoredDocs((prev) => prev.filter((d) => d.id !== 'doc-sample-1'));
                          setSampleBannerDismissed(true);
                          try {
                            localStorage.setItem('kakutei_sample_banner_dismissed_v1', '1');
                          } catch {
                            // ignore
                          }
                        }}
                        className="h-[32px] px-3 rounded-lg bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-[11px] whitespace-nowrap tap-scale cursor-pointer"
                      >
                        {lang === 'en'
                          ? 'Start Blank'
                          : lang === 'ko'
                            ? '빈 장부로 시작'
                            : lang === 'zh'
                              ? '从空白开始'
                              : '白紙から始める'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setSampleBannerDismissed(true);
                          try {
                            localStorage.setItem('kakutei_sample_banner_dismissed_v1', '1');
                          } catch {
                            // ignore
                          }
                        }}
                        className="h-[32px] px-2.5 rounded-lg border border-[var(--app-border-strong)] text-[var(--app-text-secondary)] hover:text-[var(--app-text)] font-semibold text-[11px] whitespace-nowrap tap-scale cursor-pointer"
                      >
                        {lang === 'en'
                          ? 'Keep Trying'
                          : lang === 'ko'
                            ? '계속 체험'
                            : lang === 'zh'
                              ? '继续试用'
                              : 'このまま試す'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Toggleable Income & Expense Cashflow Chart */}
                <AnimatePresence initial={false}>
                  {userSettings.showIncomeChart && (
                    <IncomeExpenseChart
                      entries={activeEntries}
                      selectedFiscalYear={selectedFiscalYear}
                      selectedMonth={selectedMonth}
                      onSelectMonth={(monthKey) => setSelectedMonth(monthKey)}
                      onHide={() => setShowIncomeChart(false)}
                    />
                  )}
                </AnimatePresence>

                {/* Compact Search Bar + Collapsible Filter Drawer */}
                <div className="app-card rounded-2xl p-2.5 sm:p-3.5 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-3.5 h-3.5 text-[var(--app-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        placeholder={t.searchPlaceholder}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full h-[38px] sm:h-[42px] pl-8 pr-3 rounded-xl app-input text-xs sm:text-[13px]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setShowAdvancedFilters((v) => !v);
                      }}
                      className={`h-[38px] sm:h-[42px] px-3 sm:px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap tap-scale cursor-pointer transition-colors ${
                        showAdvancedFilters || activeFilterCount > 0
                          ? 'bg-[var(--app-accent)] text-[var(--app-accent-text)] border-[var(--app-accent)]'
                          : 'bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)] border-[var(--app-border)] hover:bg-[var(--app-surface-muted)]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.filterBtn}</span>
                      {activeFilterCount > 0 && (
                        <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-white/20 text-[10px] font-mono tabular-nums inline-flex items-center justify-center">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Collapsible Advanced Filters */}
                  <AnimatePresence initial={false}>
                    {showAdvancedFilters && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-3 border-t border-[var(--app-border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-[var(--app-text-muted)]">{t.filterAccount}</label>
                            <select
                              value={filterAccount}
                              onChange={(e) => setFilterAccount(e.target.value)}
                              className="w-full h-[38px] px-2.5 rounded-xl app-input text-xs font-medium desktop-compact"
                            >
                              <option value="all">{t.allAccounts}</option>
                              {ACCOUNT_LIST.map((acc) => (
                                <option key={acc.name} value={acc.name}>
                                  {accountName(acc.name)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-[var(--app-text-muted)]">{t.startDate}</label>
                            <input
                              type="date"
                              value={filterStartDate}
                              onChange={(e) => setFilterStartDate(e.target.value)}
                              className="w-full h-[38px] px-2.5 rounded-xl app-input font-mono tabular-nums text-xs desktop-compact"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-[var(--app-text-muted)]">{t.endDate}</label>
                            <input
                              type="date"
                              value={filterEndDate}
                              onChange={(e) => setFilterEndDate(e.target.value)}
                              className="w-full h-[38px] px-2.5 rounded-xl app-input font-mono tabular-nums text-xs desktop-compact"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-[var(--app-text-muted)]">{t.sortLabel}</label>
                            <select
                              value={sortOrder}
                              onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
                              className="w-full h-[38px] px-2.5 rounded-xl app-input text-xs font-medium desktop-compact"
                            >
                              <option value="desc">{t.sortDesc}</option>
                              <option value="asc">{t.sortAsc}</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-[var(--app-text-muted)]">{t.groupLabel}</label>
                            <select
                              value={groupByMode}
                              onChange={(e) => setGroupByMode(e.target.value as 'none' | 'month' | 'year')}
                              className="w-full h-[38px] px-2.5 rounded-xl app-input text-xs font-medium desktop-compact"
                            >
                              <option value="none">{t.groupNone}</option>
                              <option value="month">{t.groupMonth}</option>
                              <option value="year">{t.groupYear}</option>
                            </select>
                          </div>
                        </div>

                        <div className="pt-2.5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setFilterAccount('all');
                              setFilterStartDate('');
                              setFilterEndDate('');
                              setSortOrder('desc');
                              setGroupByMode('none');
                            }}
                            className="min-h-[32px] px-2 text-xs font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] underline underline-offset-4 cursor-pointer"
                          >
                            {t.resetFilters}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Compact Count, Sort & Selection Mode Header */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="text-xs text-[var(--app-text-secondary)] whitespace-nowrap">
                    {selectionMode ? (
                      <strong className="font-bold text-[var(--app-text)]">
                        {detailLabels.selectedCount(selectedInFilterCount)}
                      </strong>
                    ) : (
                      <>
                        {t.matchingEntriesPrefix}{' '}
                        <strong className="font-mono tabular-nums text-[13px] font-bold text-[var(--app-text)]">
                          {filteredEntries.length}
                        </strong>{' '}
                        / <span className="font-mono tabular-nums">{activeEntries.length}</span>
                        {t.countUnit ? `${t.countUnit}` : ''}
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!selectionMode && !userSettings.showIncomeChart && (
                      <button
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setShowIncomeChart(true);
                        }}
                        className="h-[28px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] inline-flex items-center gap-1 whitespace-nowrap tap-scale cursor-pointer"
                      >
                        <BarChart3 className="w-3 h-3" />
                        <span>
                          {lang === 'en'
                            ? 'Show Chart'
                            : lang === 'ko'
                              ? '그래프 표시'
                              : lang === 'zh'
                                ? '显示收支图'
                                : '収支グラフを表示'}
                        </span>
                      </button>
                    )}
                    {!selectionMode && (
                      <button
                        type="button"
                        onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                        className="text-[11px] sm:text-xs font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] whitespace-nowrap cursor-pointer"
                      >
                        {sortOrder === 'desc' ? t.sortDescInline : t.sortAscInline}
                      </button>
                    )}
                    {filteredEntries.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleSelectionMode}
                        aria-pressed={selectionMode}
                        className={`h-[28px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap tap-scale cursor-pointer transition-colors ${
                          selectionMode
                            ? 'bg-[var(--app-accent)] text-[var(--app-accent-text)] border-[var(--app-accent)]'
                            : 'bg-[var(--app-surface)] text-[var(--app-text-secondary)] border-[var(--app-border)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-subtle)]'
                        }`}
                      >
                        <CheckSquare className="w-3 h-3 shrink-0" />
                        <span>{selectionMode ? detailLabels.doneBtn : detailLabels.selectBtn}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Journal List (Flat or Grouped) */}
                {groupByMode === 'none' || !groupedEntries ? (
                  <>
                    {/* Mobile Minimal Unified List Card */}
                    <div className="sm:hidden">
                      {filteredEntries.length === 0 ? (
                        <div className="app-card rounded-2xl p-8 text-center space-y-3">
                          <p className="text-xs text-[var(--app-text-muted)]">
                            {t.emptyJournalMobile}
                          </p>
                          <button
                            type="button"
                            onClick={() => openQuickSheet('manual')}
                            className="min-h-[40px] px-4 rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] font-bold text-xs inline-flex items-center gap-1.5 tap-scale cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{t.firstEntryBtn}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="app-card rounded-2xl divide-y divide-[var(--app-border)] overflow-hidden">
                          {filteredEntries.map((entry) => renderMobileJournalCard(entry))}
                        </div>
                      )}
                    </div>

                    {/* Desktop Compact Table */}
                    <div className="hidden sm:block app-card rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-[11px] font-semibold">
                              {selectionMode && (
                                <th className="py-2.5 pl-4 pr-1 w-9 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={toggleSelectAllFiltered}
                                    aria-label={isAllFilteredSelected ? t.deselectAllBtn : t.selectAllBtn}
                                    className={`w-[18px] h-[18px] rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                      isAllFilteredSelected
                                        ? 'bg-[var(--app-accent)] border-[var(--app-accent)] text-[var(--app-accent-text)]'
                                        : 'bg-[var(--app-surface)] border-[var(--app-border-strong)]'
                                    }`}
                                  >
                                    {isAllFilteredSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                                  </button>
                                </th>
                              )}
                              <th className="py-2.5 px-4 whitespace-nowrap">{t.thDate}</th>
                              <th className="py-2.5 px-2.5 whitespace-nowrap">{t.thDebit}</th>
                              <th className="py-2.5 px-1 text-center w-6"></th>
                              <th className="py-2.5 px-2.5 whitespace-nowrap">{t.thCredit}</th>
                              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.thAmount}</th>
                              <th className="py-2.5 pl-4 pr-3">{t.thDescription}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)]">
                            {filteredEntries.length === 0 ? (
                              <tr>
                                <td colSpan={selectionMode ? 7 : 6} className="text-center py-12 text-xs text-[var(--app-text-muted)]">
                                  {t.emptyJournalDesktop}
                                </td>
                              </tr>
                            ) : (
                              filteredEntries.map((entry) => renderDesktopJournalRow(entry))
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="bg-[var(--app-surface-subtle)] px-4 py-2.5 border-t border-[var(--app-border)] flex items-center justify-between gap-3 text-[11px] text-[var(--app-text-muted)]">
                        <span>
                          {bsReport.isBalanced
                            ? t.balancedFooterNote
                            : t.unbalancedFooterNote(bsReport.balanceDiff.toLocaleString())}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  /* Grouped View */
                  <div className="space-y-4">
                    {groupedEntries.length === 0 ? (
                      <div className="app-card rounded-2xl p-8 text-center text-xs text-[var(--app-text-muted)]">
                        {t.emptyJournalMobile}
                      </div>
                    ) : (
                      groupedEntries.map((group) => (
                        <div key={group.groupTitle} className="space-y-2">
                          <div className="app-card rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--app-surface-subtle)]">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5 text-[var(--app-text-muted)]" />
                              <span className="font-bold text-xs sm:text-sm font-mono tabular-nums text-[var(--app-text)]">
                                {group.groupTitle}
                              </span>
                              <span className="text-[11px] font-mono tabular-nums text-[var(--app-text-muted)]">
                                ({group.totalEntries}{t.countUnit})
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums font-bold">
                              <span style={{ color: 'var(--app-sage)' }}>
                                {t.groupRevenueSubtotal} ¥{group.totalRevenues.toLocaleString()}
                              </span>
                              <span style={{ color: 'var(--app-clay)' }}>
                                {t.groupExpenseSubtotal} ¥{group.totalExpenses.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          <div className="sm:hidden app-card rounded-2xl divide-y divide-[var(--app-border)] overflow-hidden">
                            {group.entries.map((entry) => renderMobileJournalCard(entry))}
                          </div>

                          <div className="hidden sm:block app-card rounded-2xl overflow-hidden">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-[11px] font-semibold">
                                  {selectionMode && <th className="py-2.5 pl-4 pr-1 w-9 whitespace-nowrap"></th>}
                                  <th className="py-2.5 px-4 whitespace-nowrap">{t.thDate}</th>
                                  <th className="py-2.5 px-2.5 whitespace-nowrap">{t.thDebit}</th>
                                  <th className="py-2.5 px-1 text-center w-6"></th>
                                  <th className="py-2.5 px-2.5 whitespace-nowrap">{t.thCredit}</th>
                                  <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.thAmount}</th>
                                  <th className="py-2.5 pl-4 pr-3">{t.thDescription}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--app-border)]">
                                {group.entries.map((entry) => renderDesktopJournalRow(entry))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {/* ==================== TAB 2: REPORTS (PL / BS) ==================== */}
            {activeTab === 'report' && (
              <motion.div
                key="tab-report"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col gap-4 sm:gap-5"
              >
                {/* Monthly cumulative B/S explanation banner when filtering by single month */}
                {selectedMonth !== 'all' && selectedFiscalYear !== 'all' && (
                  <div
                    className="rounded-xl px-3.5 py-2.5 border text-[11px] sm:text-xs flex items-center gap-2 leading-relaxed"
                    style={{
                      backgroundColor: 'var(--app-slate-bg)',
                      borderColor: 'var(--app-slate-border)',
                      color: 'var(--app-slate)',
                    }}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{t.monthlyBsBanner(selectedFiscalYear, Number(selectedMonth))}</span>
                  </div>
                )}

                {/* Executive 3-Card Financial Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                  <div className="app-card p-4 sm:p-5 rounded-2xl flex flex-col gap-2.5">
                    <span className="text-[11px] font-bold tracking-wide text-[var(--app-text-muted)] whitespace-nowrap">
                      {t.plSummaryTitle}
                    </span>
                    <div className="space-y-1.5 text-xs sm:text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)] whitespace-nowrap">{t.totalSalesLabel}</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--app-text)] whitespace-nowrap">
                          ¥{report.totalRevenues.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)] whitespace-nowrap">{t.totalExpensesLabel}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--app-text-secondary)] whitespace-nowrap">
                          ¥{report.totalExpenses.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-[var(--app-border)] pt-2.5 mt-auto flex items-baseline justify-between gap-2">
                      <span className="text-[11px] sm:text-xs font-bold text-[var(--app-text)] whitespace-nowrap">{t.preDeductionIncome}</span>
                      <span
                        className="font-mono tabular-nums text-lg sm:text-xl font-extrabold whitespace-nowrap"
                        style={{ color: report.netIncome >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                      >
                        ¥{report.netIncome.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="app-card p-4 sm:p-5 rounded-2xl flex flex-col gap-2.5">
                    <span className="text-[11px] font-bold tracking-wide text-[var(--app-text-muted)] whitespace-nowrap">
                      {t.bsLeftSummaryTitle}
                    </span>
                    <div className="space-y-1.5 text-xs sm:text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)] whitespace-nowrap">{t.bsLeftAssetsSub}</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--app-text)] whitespace-nowrap">
                          ¥{bsReport.totalAssets.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)] whitespace-nowrap">{t.ownerDrawingsLabel}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--app-text-secondary)] whitespace-nowrap">
                          ¥{bsReport.ownerDrawings.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-[var(--app-border)] pt-2.5 mt-auto flex items-baseline justify-between gap-2">
                      <span className="text-[11px] sm:text-xs font-bold text-[var(--app-text)] whitespace-nowrap">{t.bsLeftTotalLabel}</span>
                      <span className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-[var(--app-text)] whitespace-nowrap">
                        ¥{bsReport.bsLeftTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="app-card p-4 sm:p-5 rounded-2xl flex flex-col gap-2.5">
                    <span className="text-[11px] font-bold tracking-wide text-[var(--app-text-muted)] whitespace-nowrap">
                      {t.bsRightSummaryTitle}
                    </span>
                    <div className="space-y-1.5 text-xs sm:text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)] whitespace-nowrap">{t.externalLiabilitiesLabel}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--app-text-secondary)] whitespace-nowrap">
                          ¥{bsReport.totalLiabilities.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)] whitespace-nowrap">{t.equityAndIncomeLabel}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--app-text-secondary)] whitespace-nowrap">
                          ¥{(bsReport.bsRightTotal - bsReport.totalLiabilities).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-[var(--app-border)] pt-2.5 mt-auto flex items-baseline justify-between gap-2">
                      <span className="text-[11px] sm:text-xs font-bold text-[var(--app-text)] whitespace-nowrap">{t.bsRightTotalLabel}</span>
                      <span className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-[var(--app-text)] whitespace-nowrap">
                        ¥{bsReport.bsRightTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Toggleable Income & Expense Cashflow Chart */}
                {userSettings.showIncomeChart ? (
                  <IncomeExpenseChart
                    entries={activeEntries}
                    selectedFiscalYear={selectedFiscalYear}
                    selectedMonth={selectedMonth}
                    onSelectMonth={(monthKey) => setSelectedMonth(monthKey)}
                    onHide={() => setShowIncomeChart(false)}
                  />
                ) : (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setShowIncomeChart(true);
                      }}
                      className="min-h-[34px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] sm:text-xs font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] inline-flex items-center gap-1.5 tap-scale cursor-pointer whitespace-nowrap"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'en'
                          ? 'Show Cashflow Chart'
                          : lang === 'ko'
                            ? '수지 그래프 표시'
                            : lang === 'zh'
                              ? '显示收支图表'
                              : '収支グラフを表示'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Top 5 Expenses Chart */}
                <div className="app-card rounded-2xl p-4 sm:p-5">
                  <span className="text-[11px] font-bold text-[var(--app-text-muted)] tracking-wide">
                    {t.topExpensesCategory}
                  </span>
                  <h3 className="font-bold text-[var(--app-text)] text-sm sm:text-base mt-0.5 mb-4">
                    {t.topExpensesTitle}
                  </h3>

                  {report.totalExpenses <= 0 ? (
                    <div className="text-center py-6 text-xs sm:text-sm text-[var(--app-text-muted)]">
                      {t.noExpenseEntries}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-center">
                      <div className="md:col-span-7 flex flex-col gap-3">
                        {topExpensesSorted.map((item, index) => {
                          const percent = (item.amount / report.totalExpenses) * 100;
                          const barVars = [
                            'var(--app-accent)',
                            'var(--app-clay)',
                            'var(--app-slate)',
                            'var(--app-sage)',
                            'var(--app-ochre)',
                          ];
                          const color = barVars[index] || 'var(--app-text-muted)';
                          return (
                            <div key={item.account} className="flex flex-col gap-1.5">
                              <div className="flex items-baseline justify-between text-xs sm:text-sm gap-2">
                                <span className="font-semibold text-[var(--app-text)] flex items-center gap-2 min-w-0">
                                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                  <span className="truncate">{accountName(item.account)}</span>
                                </span>
                                <span className="font-mono tabular-nums font-bold text-[var(--app-text)] shrink-0 whitespace-nowrap">
                                  ¥{item.amount.toLocaleString()}{' '}
                                  <span className="text-[11px] text-[var(--app-text-muted)] font-normal">
                                    ({percent.toFixed(1)}%)
                                  </span>
                                </span>
                              </div>
                              <div className="w-full bg-[var(--app-surface-muted)] h-2 rounded-full overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.min(percent, 100)}%` }}
                                  transition={{ duration: 0.55, delay: index * 0.06 }}
                                  className="h-full rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="md:col-span-5 flex flex-col items-center justify-center">
                        <div className="relative w-36 h-36 sm:w-44 sm:h-44">
                          <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                            <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--app-surface-muted)" strokeWidth="3" />
                            {(() => {
                              let acc = 0;
                              const barVars = [
                                'var(--app-accent)',
                                'var(--app-clay)',
                                'var(--app-slate)',
                                'var(--app-sage)',
                                'var(--app-ochre)',
                              ];
                              return topExpensesSorted.map((item, idx) => {
                                const pct = (item.amount / report.totalExpenses) * 100;
                                const dash = `${pct} ${100 - pct}`;
                                const offset = 100 - acc;
                                acc += pct;
                                return (
                                  <circle
                                    key={item.account}
                                    cx="18"
                                    cy="18"
                                    r="15.915"
                                    fill="none"
                                    stroke={barVars[idx] || 'var(--app-text-muted)'}
                                    strokeWidth="3.2"
                                    strokeDasharray={dash}
                                    strokeDashoffset={offset}
                                  />
                                );
                              });
                            })()}
                          </svg>
                          <div className="absolute inset-0 m-auto w-24 h-24 sm:w-28 sm:h-28 bg-[var(--app-surface)] rounded-full flex flex-col items-center justify-center text-center px-2">
                            <span className="text-[10px] text-[var(--app-text-muted)] leading-tight whitespace-nowrap">{t.totalExpensesLabel}</span>
                            <span className="text-xs sm:text-sm font-mono tabular-nums font-extrabold text-[var(--app-text)] mt-0.5 whitespace-nowrap">
                              ¥{report.totalExpenses.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Side-by-side P/L and Official Blue Return B/S */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-start">
                  {/* P/L */}
                  <div className="app-card rounded-2xl overflow-hidden">
                    <div className="bg-[var(--app-surface-subtle)] py-3 px-4 sm:py-3.5 sm:px-5 border-b border-[var(--app-border)] flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[var(--app-text)] text-sm sm:text-base flex items-center gap-1.5 whitespace-nowrap">
                        <FileText className="w-4 h-4 text-[var(--app-text-muted)] shrink-0" />
                        <span>{t.plTitle}</span>
                      </h3>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                        {selectedFiscalYear === 'all' ? t.allPeriods : t.fiscalYearSuffix(selectedFiscalYear)}
                        {selectedMonth !== 'all' ? ` ${t.monthLabel(Number(selectedMonth))}` : ''}
                      </span>
                    </div>

                    <div className="p-4 sm:p-5 flex flex-col gap-4 sm:gap-5">
                      <div>
                        <div className="flex justify-between border-b border-[var(--app-border)] pb-1.5 text-[11px] font-bold" style={{ color: 'var(--app-sage)' }}>
                          <span>{t.revenueSection}</span>
                          <span>{t.amountYen}</span>
                        </div>
                        <div className="divide-y divide-[var(--app-border)] text-xs sm:text-sm">
                          {report.revenues.map((item) => (
                            <div key={item.account} className="py-2 flex justify-between gap-3">
                              <span className="text-[var(--app-text-secondary)] font-medium truncate">{accountName(item.account)}</span>
                              <span className="font-mono tabular-nums text-[var(--app-text)] font-bold whitespace-nowrap">
                                ¥{item.amount.toLocaleString()}
                              </span>
                            </div>
                          ))}
                          {report.revenues.length === 0 && (
                            <div className="py-2 flex justify-between text-[var(--app-text-muted)]">
                              <span>{t.noRevenue}</span>
                              <span className="font-mono tabular-nums">¥0</span>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-between py-2 px-3 mt-1.5 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] text-xs sm:text-sm font-bold">
                          <span className="text-[var(--app-text)]">{t.totalSalesLabel}</span>
                          <span className="font-mono tabular-nums whitespace-nowrap" style={{ color: 'var(--app-sage)' }}>
                            ¥{report.totalRevenues.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between border-b border-[var(--app-border)] pb-1.5 text-[11px] font-bold" style={{ color: 'var(--app-clay)' }}>
                          <span>{t.expenseSection}</span>
                          <span>{t.amountYen}</span>
                        </div>
                        <div className="divide-y divide-[var(--app-border)] text-xs sm:text-sm max-h-[300px] overflow-y-auto pr-1">
                          {report.expenses.map((item) => (
                            <div key={item.account} className="py-2 flex justify-between gap-3">
                              <span className="text-[var(--app-text-secondary)] font-medium truncate">{accountName(item.account)}</span>
                              <span className="font-mono tabular-nums text-[var(--app-text)] font-bold whitespace-nowrap">
                                ¥{item.amount.toLocaleString()}
                              </span>
                            </div>
                          ))}
                          {report.expenses.length === 0 && (
                            <div className="py-2 flex justify-between text-[var(--app-text-muted)]">
                              <span>{t.noExpense}</span>
                              <span className="font-mono tabular-nums">¥0</span>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-between py-2 px-3 mt-1.5 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] text-xs sm:text-sm font-bold">
                          <span className="text-[var(--app-text)]">{t.totalExpensesLabel}</span>
                          <span className="font-mono tabular-nums whitespace-nowrap" style={{ color: 'var(--app-clay)' }}>
                            ¥{report.totalExpenses.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div
                        className="p-3.5 rounded-xl border flex items-center justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--app-sage-bg)',
                          borderColor: 'var(--app-sage-border)',
                          color: 'var(--app-sage)',
                        }}
                      >
                        <div className="min-w-0">
                          <span className="text-xs sm:text-sm font-bold block">{accountName('青色申告特別控除前の所得金額')}</span>
                          <span className="text-[11px] opacity-85 block mt-0.5 leading-snug">
                            {t.preDeductionHint}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-lg sm:text-xl font-extrabold whitespace-nowrap shrink-0">
                          ¥{report.netIncome.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* B/S (Official Blue Return Format: 資産+事業主貸 = 負債+事業主借+元入金+所得) */}
                  <div className="app-card rounded-2xl overflow-hidden">
                    <div className="bg-[var(--app-surface-subtle)] py-3 px-4 sm:py-3.5 sm:px-5 border-b border-[var(--app-border)] flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[var(--app-text)] text-sm sm:text-base flex items-center gap-1.5 whitespace-nowrap">
                        <FileText className="w-4 h-4 text-[var(--app-text-muted)] shrink-0" />
                        <span>{t.bsTitle}</span>
                      </h3>
                      <span className="text-[11px] font-mono text-[var(--app-text-muted)] whitespace-nowrap">{t.endingBalanceLabel}</span>
                    </div>

                    <div className="p-4 sm:p-5 flex flex-col gap-4 sm:gap-5">
                      {/* Assets + 事業主貸 */}
                      <div>
                        <div className="flex justify-between border-b border-[var(--app-border)] pb-1.5 text-[11px] font-bold" style={{ color: 'var(--app-slate)' }}>
                          <span>{t.assetsSectionBs}</span>
                          <span>{t.balanceYen}</span>
                        </div>
                        <div className="divide-y divide-[var(--app-border)] text-xs sm:text-sm">
                          {bsLeftItems.map((item) => {
                            const localizedTag = localizeBsTag(item.tag);
                            return (
                              <div key={item.account} className="py-2 flex justify-between gap-3">
                                <span className="text-[var(--app-text-secondary)] font-medium min-w-0 truncate">
                                  {accountName(item.account)}
                                  {localizedTag && (
                                    <span className="text-[10px] text-[var(--app-text-muted)] ml-1">({localizedTag})</span>
                                  )}
                                </span>
                                <span className="font-mono tabular-nums text-[var(--app-text)] font-bold whitespace-nowrap">
                                  ¥{item.amount.toLocaleString()}
                                </span>
                              </div>
                            );
                          })}
                          {bsLeftItems.length === 0 && (
                            <div className="py-2 flex justify-between text-[var(--app-text-muted)]">
                              <span>{t.noAssets}</span>
                              <span className="font-mono tabular-nums">¥0</span>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-between py-2 px-3 mt-1.5 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] text-xs sm:text-sm font-bold">
                          <span className="text-[var(--app-text)]">{t.bsLeftTotalLabel}</span>
                          <span className="font-mono tabular-nums text-[var(--app-text)] whitespace-nowrap">
                            ¥{bsReport.bsLeftTotal.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Liabilities + 事業主借 + 元入金 + 青色申告特別控除前の所得金額 */}
                      <div>
                        <div className="flex justify-between border-b border-[var(--app-border)] pb-1.5 text-[11px] font-bold" style={{ color: 'var(--app-ochre)' }}>
                          <span>{t.liabilitiesEquitySectionBs}</span>
                          <span>{t.balanceYen}</span>
                        </div>
                        <div className="divide-y divide-[var(--app-border)] text-xs sm:text-sm">
                          {bsRightItems.map((item) => {
                            const localizedTag = localizeBsTag(item.tag);
                            return (
                              <div key={item.account} className="py-2 flex justify-between gap-3">
                                <span className="text-[var(--app-text-secondary)] font-medium min-w-0 truncate">
                                  {accountName(item.account)}
                                  {localizedTag && (
                                    <span className="text-[10px] text-[var(--app-text-muted)] ml-1">({localizedTag})</span>
                                  )}
                                </span>
                                <span className="font-mono tabular-nums text-[var(--app-text)] font-bold whitespace-nowrap">
                                  ¥{item.amount.toLocaleString()}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex justify-between py-2 px-3 mt-1.5 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] text-xs sm:text-sm font-bold">
                          <span className="text-[var(--app-text)]">{t.bsRightTotalLabel}</span>
                          <span className="font-mono tabular-nums text-[var(--app-text)] whitespace-nowrap">
                            ¥{bsReport.bsRightTotal.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Real Balance Verification Banner */}
                      <div
                        className="p-3 sm:p-3.5 rounded-xl border flex items-center justify-between gap-2 text-xs sm:text-sm"
                        style={
                          bsReport.isBalanced
                            ? {
                                backgroundColor: 'var(--app-sage-bg)',
                                borderColor: 'var(--app-sage-border)',
                                color: 'var(--app-sage)',
                              }
                            : {
                                backgroundColor: 'var(--app-clay-bg)',
                                borderColor: 'var(--app-clay-border)',
                                color: 'var(--app-clay)',
                              }
                        }
                      >
                        <div className="flex items-center gap-1.5 font-bold min-w-0">
                          {bsReport.isBalanced ? (
                            <CheckCircle className="w-4 h-4 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                          )}
                          <span className="truncate">{t.balanceCheckCard}</span>
                        </div>
                        <span className="font-mono tabular-nums font-extrabold whitespace-nowrap shrink-0">
                          {bsReport.isBalanced
                            ? t.balanceCheckOk
                            : t.balanceCheckNg(bsReport.balanceDiff.toLocaleString())}
                        </span>
                      </div>

                      {balanceDiagnostics.hasErrors && (
                        <BalanceErrorPanel
                          diagnostics={balanceDiagnostics}
                          entries={bsSourceEntries}
                          onEditEntry={(entry) => openQuickSheet('manual', entry)}
                          compact
                        />
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ==================== TAB 3: LEDGER & AUXILIARY BOOKS ==================== */}
            {activeTab === 'ledger' && (
              <motion.div
                key="tab-ledger"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col gap-4 sm:gap-5"
              >
                {/* Sub-navigation */}
                <div className="app-card p-3.5 sm:p-5 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-bold text-[var(--app-text)] text-sm sm:text-base flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-[var(--app-text-muted)] shrink-0" />
                      <span className="truncate">{t.ledgerTitle}</span>
                    </h2>
                    <p className="text-[11px] sm:text-xs text-[var(--app-text-muted)] mt-0.5 leading-snug">
                      {t.ledgerSubtitle}
                    </p>
                  </div>

                  <div className="flex gap-1 overflow-x-auto no-scrollbar bg-[var(--app-surface-muted)] p-1 rounded-xl border border-[var(--app-border)]">
                    {(
                      [
                        { id: 'general', label: t.ledgerGeneral, icon: BookOpen },
                        { id: 'sales', label: t.ledgerSales, icon: TrendingUp },
                        { id: 'expense', label: t.ledgerExpense, icon: Receipt },
                        { id: 'bank', label: t.ledgerBank, icon: Landmark },
                        { id: 'cash', label: t.ledgerCash, icon: Wallet },
                      ] as const
                    ).map((item) => {
                      const SubIcon = item.icon;
                      const active = ledgerMode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            playFeedback('tap');
                            setLedgerMode(item.id);
                            if (item.id === 'sales') setLedgerAccount('売上');
                            if (item.id === 'bank') setLedgerAccount('普通預金');
                            if (item.id === 'cash') setLedgerAccount('現金');
                          }}
                          className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs border border-[var(--app-border)]'
                              : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
                          }`}
                        >
                          <SubIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* MODE 1: SALES LEDGER (売上帳 — 売上/雑収入を正しく集計) */}
                {ledgerMode === 'sales' && (
                  <div className="flex flex-col gap-3.5 sm:gap-4">
                    <div className="app-card rounded-2xl p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-[var(--app-text)] leading-tight">
                            {t.salesLedgerTitle}
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-[var(--app-surface-muted)] text-[10px] font-semibold text-[var(--app-text-secondary)] whitespace-nowrap shrink-0">
                            {t.blueAuxBook}
                          </span>
                        </div>
                        <p className="text-[11px] sm:text-xs text-[var(--app-text-muted)] leading-relaxed">
                          {t.salesLedgerDesc}
                        </p>
                      </div>

                      <div className="pt-3 sm:pt-0 border-t sm:border-t-0 sm:border-l border-[var(--app-border)] sm:pl-5 flex sm:flex-col items-baseline sm:items-end justify-between gap-2 shrink-0">
                        <div className="flex flex-col sm:items-end gap-0.5">
                          <span className="text-[11px] font-medium text-[var(--app-text-muted)] whitespace-nowrap">
                            {t.salesLedgerTotalLabel}
                          </span>
                          <span className="text-[11px] text-[var(--app-text-muted)] font-mono tabular-nums whitespace-nowrap">
                            {t.salesLedgerCount(salesEntries.length)}
                          </span>
                        </div>
                        <span
                          className="text-xl sm:text-2xl font-mono tabular-nums font-extrabold tracking-tight whitespace-nowrap"
                          style={{ color: 'var(--app-sage)' }}
                        >
                          ¥{salesNetTotal.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="app-card rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[500px]">
                          <thead>
                            <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-[11px] font-semibold">
                              <th className="py-2.5 px-3.5 sm:px-4 whitespace-nowrap">{t.salesDateCol}</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">{t.salesAccountCol}</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">{t.salesSettlementCol}</th>
                              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.salesAmountCol}</th>
                              <th className="py-2.5 px-3.5 sm:px-4">{t.thDescription}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)] text-xs sm:text-sm">
                            {salesEntries.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="text-center py-10 text-xs text-[var(--app-text-muted)]">
                                  {t.salesEmpty}
                                </td>
                              </tr>
                            ) : (
                              salesEntries.map((row) => {
                                const isCreditRev = isRevenueAccount(row.creditAccount);
                                const amount = isCreditRev ? row.creditAmount : -row.debitAmount;
                                const revAcc = isCreditRev ? row.creditAccount : row.debitAccount;
                                const counterAcc = isCreditRev ? row.debitAccount : row.creditAccount;
                                return (
                                  <tr key={row.id} className="hover:bg-[var(--app-surface-subtle)]">
                                    <td className="py-2.5 px-3.5 sm:px-4 font-mono tabular-nums text-[11px] sm:text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                                      {row.date}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold whitespace-nowrap" style={{ color: 'var(--app-sage)' }}>
                                      {accountName(revAcc)}
                                    </td>
                                    <td className="py-2.5 px-3 text-[var(--app-text-secondary)] font-medium whitespace-nowrap">
                                      {accountName(counterAcc)}
                                    </td>
                                    <td
                                      className="py-2.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap"
                                      style={{ color: amount >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                                    >
                                      {amount >= 0 ? '+' : ''}¥{amount.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-3.5 sm:px-4 text-[var(--app-text)]">{row.description}</td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* MODE 2: EXPENSE LEDGER (経費帳) */}
                {ledgerMode === 'expense' && (
                  <div className="flex flex-col gap-3.5 sm:gap-4">
                    <div className="app-card rounded-2xl p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-[var(--app-text)] leading-tight">
                            {t.expenseLedgerTitle}
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-[var(--app-surface-muted)] text-[10px] font-semibold text-[var(--app-text-secondary)] whitespace-nowrap shrink-0">
                            {t.blueAuxBook}
                          </span>
                        </div>
                        <p className="text-[11px] sm:text-xs text-[var(--app-text-muted)] leading-relaxed">
                          {t.expenseLedgerDesc}
                        </p>
                      </div>

                      <div className="pt-3 sm:pt-0 border-t sm:border-t-0 sm:border-l border-[var(--app-border)] sm:pl-5 flex sm:flex-col items-baseline sm:items-end justify-between gap-2 shrink-0">
                        <div className="flex flex-col sm:items-end gap-0.5">
                          <span className="text-[11px] font-medium text-[var(--app-text-muted)] whitespace-nowrap">
                            {t.expenseLedgerTotalLabel}
                          </span>
                          <span className="text-[11px] text-[var(--app-text-muted)] font-mono tabular-nums whitespace-nowrap">
                            {t.expenseLedgerCount(expenseEntries.length)}
                          </span>
                        </div>
                        <span
                          className="text-xl sm:text-2xl font-mono tabular-nums font-extrabold tracking-tight whitespace-nowrap"
                          style={{ color: 'var(--app-clay)' }}
                        >
                          ¥{expenseNetTotal.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="app-card rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[500px]">
                          <thead>
                            <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-[11px] font-semibold">
                              <th className="py-2.5 px-3.5 sm:px-4 whitespace-nowrap">{t.expenseDateCol}</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">{t.expenseAccountCol}</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">{t.expensePaymentCol}</th>
                              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.salesAmountCol}</th>
                              <th className="py-2.5 px-3.5 sm:px-4">{t.thDescription}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)] text-xs sm:text-sm">
                            {expenseEntries.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="text-center py-10 text-xs text-[var(--app-text-muted)]">
                                  {t.expenseEmpty}
                                </td>
                              </tr>
                            ) : (
                              expenseEntries.map((row) => {
                                const isDebitExp = isExpenseAccount(row.debitAccount);
                                const amount = isDebitExp ? row.debitAmount : -row.creditAmount;
                                const expAcc = isDebitExp ? row.debitAccount : row.creditAccount;
                                const payAcc = isDebitExp ? row.creditAccount : row.debitAccount;
                                return (
                                  <tr key={row.id} className="hover:bg-[var(--app-surface-subtle)]">
                                    <td className="py-2.5 px-3.5 sm:px-4 font-mono tabular-nums text-[11px] sm:text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                                      {row.date}
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <span
                                        className="px-2 py-0.5 rounded-md text-[11px] font-bold border"
                                        style={{
                                          color: 'var(--app-clay)',
                                          backgroundColor: 'var(--app-clay-bg)',
                                          borderColor: 'var(--app-clay-border)',
                                        }}
                                      >
                                        {accountName(expAcc)}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-[var(--app-text-secondary)] font-medium whitespace-nowrap">{accountName(payAcc)}</td>
                                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[var(--app-text)] whitespace-nowrap">
                                      ¥{amount.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-3.5 sm:px-4 text-[var(--app-text)]">{row.description}</td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* MODE 3: GENERAL LEDGER / BANK / CASH */}
                {(ledgerMode === 'general' || ledgerMode === 'bank' || ledgerMode === 'cash') && (
                  <div className="flex flex-col gap-3.5 sm:gap-4">
                    <div className="app-card p-4 sm:p-5 rounded-2xl space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-bold text-[var(--app-text)] text-sm sm:text-base">
                            {ledgerMode === 'bank'
                              ? t.bankBookTitle
                              : ledgerMode === 'cash'
                                ? t.cashBookTitle
                                : t.generalLedgerTitle}
                          </h3>
                          <p className="text-[11px] sm:text-xs text-[var(--app-text-muted)] mt-0.5 leading-snug">
                            {t.generalLedgerDesc}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <label htmlFor="ledger-acc-select" className="text-[11px] sm:text-xs font-semibold text-[var(--app-text-muted)] whitespace-nowrap">
                            {t.targetAccountLabel}
                          </label>
                          <select
                            id="ledger-acc-select"
                            value={ledgerAccount}
                            onChange={(e) => setLedgerAccount(e.target.value)}
                            className="h-[36px] px-3 rounded-xl app-input text-xs sm:text-sm font-bold desktop-compact"
                          >
                            {ACCOUNT_LIST.map((acc) => (
                              <option key={acc.name} value={acc.name}>
                                {accountName(acc.name)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="bg-[var(--app-surface-subtle)] px-3.5 py-2.5 rounded-xl border border-[var(--app-border)] text-[11px] sm:text-xs text-[var(--app-text-secondary)] leading-relaxed">
                        <strong className="text-[var(--app-text)] mr-1.5">{accountName(ledgerAccount)}</strong>
                        <span>{accountDesc(ledgerAccount)}</span>
                      </div>
                    </div>

                    <div className="app-card rounded-2xl overflow-hidden">
                      <div className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] py-2.5 px-3.5 sm:px-4 flex items-center justify-between gap-2 text-[11px] sm:text-xs font-semibold">
                        <span className="text-[var(--app-text)] truncate">{t.ledgerDetailHeader(accountName(ledgerAccount))}</span>
                        <span className="font-mono tabular-nums text-[var(--app-text-muted)] whitespace-nowrap shrink-0">
                          {t.finalBalanceLabel} ¥{(ledgerDisplayRows.length > 0 ? ledgerDisplayRows[0].balance : 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[600px]">
                          <thead>
                            <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-[11px] font-semibold">
                              <th className="py-2.5 px-3.5 sm:px-4 whitespace-nowrap">{t.thDate}</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">{t.counterAccountCol}</th>
                              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.debitCol}</th>
                              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.creditCol}</th>
                              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.changeCol}</th>
                              <th className="py-2.5 px-3 text-right text-[var(--app-text)] whitespace-nowrap">{t.runningBalanceCol}</th>
                              <th className="py-2.5 px-3.5 sm:px-4">{t.thDescription}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)] text-xs sm:text-sm">
                            {ledgerDisplayRows.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="text-center py-10 text-xs text-[var(--app-text-muted)]">
                                  {t.ledgerEmpty(accountName(ledgerAccount))}
                                </td>
                              </tr>
                            ) : (
                              ledgerDisplayRows.map((row) => {
                                const isDebited = row.debitAccount === ledgerAccount;
                                const counterAccount = isDebited ? row.creditAccount : row.debitAccount;
                                return (
                                  <tr key={row.id} className="hover:bg-[var(--app-surface-subtle)]">
                                    <td className="py-2.5 px-3.5 sm:px-4 font-mono tabular-nums text-[11px] sm:text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                                      {row.date}
                                    </td>
                                    <td className="py-2.5 px-3 font-semibold text-[var(--app-text)] whitespace-nowrap">
                                      {accountName(counterAccount)}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--app-text-secondary)] whitespace-nowrap">
                                      {isDebited ? `¥${row.debitAmount.toLocaleString()}` : '—'}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--app-text-secondary)] whitespace-nowrap">
                                      {!isDebited ? `¥${row.creditAmount.toLocaleString()}` : '—'}
                                    </td>
                                    <td
                                      className="py-2.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap"
                                      style={{ color: row.change >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                                    >
                                      {row.change > 0 ? '+' : ''}
                                      {row.change.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold text-[var(--app-text)] bg-[var(--app-surface-subtle)] whitespace-nowrap">
                                      ¥{row.balance.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-3.5 sm:px-4 text-[var(--app-text-secondary)] max-w-xs truncate" title={row.description}>
                                      {row.description}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* ==================== TAB 4: DOCUMENTS VAULT (証憑保管庫) ==================== */}
            {activeTab === 'documents' && (
              <motion.div
                key="tab-documents"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col gap-4 sm:gap-5"
              >
                <div className="rounded-2xl p-4 sm:p-6 bg-[var(--app-accent)] text-[var(--app-accent-text)] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/12 flex items-center justify-center shrink-0">
                      <FolderArchive className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <span className="text-[11px] font-semibold opacity-80 block">
                        {t.docsRetentionBadge}
                      </span>
                      <h2 className="text-base sm:text-lg font-bold tracking-tight">{t.docsTitle}</h2>
                      <p className="text-[11px] sm:text-xs opacity-80 max-w-2xl leading-relaxed">
                        {t.docsSubtitle}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      documentFileInputRef.current?.click();
                    }}
                    className="min-h-[40px] sm:min-h-[44px] px-4 bg-[var(--app-surface)] text-[var(--app-text)] font-bold text-xs sm:text-sm rounded-xl inline-flex items-center justify-center gap-1.5 tap-scale cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <FileUp className="w-4 h-4 shrink-0" />
                    <span>{t.docsAddBtn}</span>
                  </button>
                </div>

                {activeDocs.length === 0 ? (
                  <div className="app-card rounded-2xl border-dashed p-8 sm:p-10 text-center flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] flex items-center justify-center text-[var(--app-text-muted)]">
                      <Paperclip className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-[var(--app-text)] text-sm sm:text-base">{t.docsEmptyTitle}</h3>
                      <p className="text-xs sm:text-sm text-[var(--app-text-muted)] mt-1">
                        {t.docsEmptyDesc}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                    {activeDocs.map((doc) => (
                      <div key={doc.id} className="app-card rounded-2xl p-4 flex flex-col justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                            style={
                              doc.fileType === 'pdf'
                                ? { backgroundColor: 'var(--app-clay-bg)', color: 'var(--app-clay)', borderColor: 'var(--app-clay-border)' }
                                : doc.fileType === 'spreadsheet'
                                  ? { backgroundColor: 'var(--app-sage-bg)', color: 'var(--app-sage)', borderColor: 'var(--app-sage-border)' }
                                  : { backgroundColor: 'var(--app-slate-bg)', color: 'var(--app-slate)', borderColor: 'var(--app-slate-border)' }
                            }
                          >
                            {doc.fileType === 'pdf' ? (
                              <FileText className="w-4.5 h-4.5" />
                            ) : doc.fileType === 'spreadsheet' ? (
                              <ExcelIcon className="w-4.5 h-4.5" />
                            ) : (
                              <Paperclip className="w-4.5 h-4.5" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[var(--app-text-muted)] gap-2">
                              <span className="font-mono whitespace-nowrap">{doc.fileSizeText}</span>
                              <span className="whitespace-nowrap">{t.docsRetentionShort}</span>
                            </div>
                            <h4 className="font-bold text-[var(--app-text)] text-xs sm:text-sm truncate mt-0.5" title={doc.fileName}>
                              {doc.fileName}
                            </h4>
                            <p className="text-[11px] text-[var(--app-text-muted)] font-mono tabular-nums mt-0.5">
                              {doc.uploadedAt}
                            </p>
                          </div>
                        </div>

                        <div className="bg-[var(--app-surface-subtle)] rounded-xl p-3 border border-[var(--app-border)] text-[11px] sm:text-xs space-y-1">
                          <div className="flex items-center justify-between text-[var(--app-text-secondary)]">
                            <span>{t.docsExtractedLabel}</span>
                            <strong className="font-mono tabular-nums text-[var(--app-text)]">
                              {doc.parsedEntriesCount}{t.countUnit ? ` ${t.countUnit}` : ''}
                            </strong>
                          </div>
                          {doc.note && <p className="text-[var(--app-text-muted)] line-clamp-2 leading-relaxed">{doc.note}</p>}
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-[var(--app-border)] gap-2">
                          {doc.fileData ? (
                            <button
                              type="button"
                              onClick={() => {
                                playFeedback('tap');
                                setPreviewDoc(doc);
                              }}
                              className="min-h-[36px] px-3 rounded-xl bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] border border-[var(--app-border)] text-[11px] sm:text-xs font-semibold text-[var(--app-text)] inline-flex items-center gap-1.5 tap-scale cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{t.docsPreviewBtn}</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-[var(--app-text-muted)]">{t.docsMetadataOnly}</span>
                          )}

                          <div className="flex items-center gap-1">
                            {doc.fileData && (
                              <a
                                href={doc.fileData}
                                download={doc.fileName}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)] tap-scale"
                                aria-label={t.docsDownloadAria}
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(doc.id)}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-clay)] hover:bg-[var(--app-clay-bg)] tap-scale cursor-pointer"
                              aria-label={t.moveToTrashLabel}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Footer (Theme-coordinated, minimal) */}
        <footer
          className="mt-auto border-t pb-24 md:pb-12 print:hidden"
          style={{
            backgroundColor: 'var(--app-footer-bg)',
            borderColor: 'var(--app-footer-border)',
            color: 'var(--app-footer-text)',
          }}
        >
          <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-6 flex flex-col gap-4">
            <div
              className="rounded-xl p-3.5 sm:p-4 border flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              style={{ backgroundColor: 'var(--app-footer-surface)', borderColor: 'var(--app-footer-border)' }}
            >
              <div className="space-y-0.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-bold block">{t.footerTaxTitle}</span>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--app-footer-muted)' }}>
                  {t.footerTaxDesc}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href="https://www.e-tax.nta.go.jp/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 hover:opacity-90 whitespace-nowrap"
                  style={{ borderColor: 'var(--app-footer-border)' }}
                >
                  <span>{t.footerEtax}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <a
                  href="https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/index.htm"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 hover:opacity-90 whitespace-nowrap"
                  style={{ borderColor: 'var(--app-footer-border)' }}
                >
                  <span>{t.footerNta}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--app-footer-muted)' }}>
              <span>{t.footerCopyright}</span>
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={() => { setLegalModalTab('terms'); setShowDisclaimerModal(true); }} className="hover:underline cursor-pointer whitespace-nowrap">
                  {t.legalTerms}
                </button>
                <span>/</span>
                <button type="button" onClick={() => { setLegalModalTab('disclaimer'); setShowDisclaimerModal(true); }} className="hover:underline cursor-pointer whitespace-nowrap">
                  {t.legalDisclaimer}
                </button>
                <span>/</span>
                <button type="button" onClick={() => { setLegalModalTab('privacy'); setShowDisclaimerModal(true); }} className="hover:underline cursor-pointer whitespace-nowrap">
                  {t.legalPrivacy}
                </button>
              </div>
            </div>
          </div>
        </footer>

        {/* Floating Batch Selection Action Bar (shown only during Selection Mode) */}
        <AnimatePresence>
          {selectionMode && activeTab === 'journal' && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+20px)] md:bottom-7 inset-x-3 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-full md:max-w-lg z-40 print:hidden"
            >
              <div className="app-surface rounded-2xl border border-[var(--app-border-strong)] shadow-2xl px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={toggleSelectAllFiltered}
                    className="h-[34px] px-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-[11px] sm:text-xs font-semibold text-[var(--app-text)] whitespace-nowrap tap-scale cursor-pointer"
                  >
                    {isAllFilteredSelected ? t.deselectAllBtn : t.selectAllBtn}
                  </button>
                  <span className="text-[11px] sm:text-xs font-bold text-[var(--app-text-secondary)] truncate whitespace-nowrap">
                    {detailLabels.selectedCount(selectedInFilterCount)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={toggleSelectionMode}
                    className="h-[34px] px-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-muted)] text-[11px] sm:text-xs font-semibold text-[var(--app-text-secondary)] whitespace-nowrap tap-scale cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="button"
                    disabled={selectedInFilterCount === 0}
                    onClick={() =>
                      handleBatchDeleteEntries(
                        filteredEntryIds.filter((id) => selectedEntryIds.has(id))
                      )
                    }
                    className="h-[34px] px-3 rounded-xl text-white font-bold text-[11px] sm:text-xs inline-flex items-center gap-1.5 whitespace-nowrap tap-scale cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ backgroundColor: 'var(--app-clay)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{detailLabels.deleteSelected(selectedInFilterCount)}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Unified Floating "+" Icon Button for Mobile & Desktop (hidden during Selection Mode) */}
        {!selectionMode && (
          <button
            type="button"
            onClick={() => openQuickSheet('manual')}
            className="inline-flex fixed bottom-[calc(env(safe-area-inset-bottom,0px)+28px)] right-5 md:bottom-8 md:right-8 z-40 w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] items-center justify-center shadow-lg tap-scale cursor-pointer print:hidden"
            aria-label={t.addEntryBtn}
            title={t.addEntryBtn}
          >
            <Plus className="w-6 h-6 shrink-0" strokeWidth={2.5} />
          </button>
        )}

        {/* Bottom-Sheet Quick Entry / Edit Modal */}
        <QuickEntrySheet
          isOpen={quickSheetOpen}
          initialMode={quickSheetMode}
          editingEntry={editingEntry}
          onClose={() => {
            setQuickSheetOpen(false);
            setEditingEntry(null);
          }}
          onRegisterEntry={registerJournalEntry}
          onUpdateEntry={handleUpdateEntry}
          onDeleteEntry={handleDeleteEntry}
          onTriggerDocUpload={() => documentFileInputRef.current?.click()}
          onDropFile={processUploadedFile}
          isFileLoading={isFileLoading}
          parsedFileName={parsedFileName}
          fileParseError={fileParseError}
          aiQuota={aiQuota}
          onQuotaUpdate={setAiQuota}
          onNotify={showToast}
        />

        {/* File Batch Review Modal */}
        <FileReviewModal
          isOpen={showFileModal}
          fileName={parsedFileName}
          entries={parsedFileEntries}
          onChangeEntries={setParsedFileEntries}
          onClose={() => setShowFileModal(false)}
          onConfirmBatch={handleBatchRegisterEntries}
          onNotify={showToast}
        />

        {/* In-App Document Preview Modal */}
        <AnimatePresence>
          {previewDoc && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewDoc(null)}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="app-surface rounded-2xl border max-w-3xl w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl"
              >
                <div className="px-5 py-3.5 border-b border-[var(--app-border)] flex items-center justify-between gap-3">
                  <span className="font-bold text-sm text-[var(--app-text)] truncate">{previewDoc.fileName}</span>
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(null)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-[var(--app-surface-muted)] cursor-pointer"
                    aria-label={t.cancelBtn}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-auto p-4 bg-[var(--app-surface-subtle)] flex items-center justify-center">
                  {previewDoc.fileType === 'image' && previewDoc.fileData ? (
                    <img src={previewDoc.fileData} alt={previewDoc.fileName} className="max-w-full max-h-[70vh] rounded-xl object-contain" />
                  ) : previewDoc.fileData ? (
                    <iframe src={previewDoc.fileData} title={previewDoc.fileName} className="w-full h-[70vh] rounded-xl border border-[var(--app-border)] bg-white" />
                  ) : null}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Settings / Trash / Contact / Legal / AoShiro */}
        <SettingsSheet
          isOpen={showSettingsSheet}
          onClose={() => setShowSettingsSheet(false)}
          settings={userSettings}
          onUpdateSettings={setUserSettings}
          trashCount={trashCount}
          onOpenTrash={() => {
            setShowSettingsSheet(false);
            setTimeout(() => {
              playFeedback('sheetOpen');
              setShowTrashSheet(true);
            }, 120);
          }}
          onOpenContact={() => {
            setShowSettingsSheet(false);
            setTimeout(() => {
              playFeedback('sheetOpen');
              setShowContactSheet(true);
            }, 120);
          }}
          onExcelExport={handleExcelExport}
          onPrintPdf={handlePrintPdf}
          onCsvExport={triggerAllCsvDownload}
          onJsonBackup={triggerJsonBackup}
          onTriggerDocUpload={() => documentFileInputRef.current?.click()}
          onTriggerJsonImport={() => fileInputRef.current?.click()}
          onOpenAoShiro={() => setShowAoShiroModal(true)}
          onResetDefault={resetToDefault}
          onClearAllEntries={handleClearAllEntries}
          resetBackup={resetBackup}
          onRestoreResetBackup={handleRestoreFromResetBackup}
          entriesCount={activeEntries.length}
          selectedFiscalYear={selectedFiscalYear}
          availableFiscalYears={availableFiscalYears}
          carriedOverYears={carriedOverYears}
          onYearEndClosing={handleYearEndClosing}
          onUndoYearEndClosing={handleUndoYearEndClosing}
          onUndoAllCarryForward={handleUndoAllCarryForward}
        />

        <TrashSheet
          isOpen={showTrashSheet}
          onClose={() => setShowTrashSheet(false)}
          deletedEntries={deletedEntries}
          deletedDocs={deletedDocs}
          onRestoreEntry={handleRestoreEntry}
          onPermanentDeleteEntry={handlePermanentDeleteEntry}
          onRestoreDoc={handleRestoreDoc}
          onPermanentDeleteDoc={handlePermanentDeleteDoc}
          onEmptyTrash={handleEmptyTrash}
        />

        <ContactSheet isOpen={showContactSheet} onClose={() => setShowContactSheet(false)} />

        <LegalModal
          isOpen={showDisclaimerModal}
          onClose={() => setShowDisclaimerModal(false)}
          activeTab={legalModalTab}
          onChangeTab={setLegalModalTab}
        />

        <AoShiroModal isOpen={showAoShiroModal} onClose={() => setShowAoShiroModal(false)} />

        {/* Printable Report for PDF Export */}
        <PrintableReport
          entries={periodFilteredEntries}
          plReport={report}
          bsReport={bsReport}
          selectedFiscalYear={selectedFiscalYear}
          selectedMonth={selectedMonth}
        />
      </div>
    </MotionConfig>
  );
}
