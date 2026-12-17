import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Sparkles,
  FileSpreadsheet,
  BarChart3,
  BookOpen,
  Download,
  Upload,
  Plus,
  Trash2,
  Search,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  FileText,
  ArrowLeftRight,
  FileUp,
  Layers,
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
  Percent,
  Settings,
  RotateCcw,
  SlidersHorizontal,
  X,
  XCircle,
  FileSpreadsheet as ExcelIcon,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { JournalEntry, StoredDocument, UserSettings, ACCOUNT_LIST } from './types';
import {
  buildBlueReturnBsRows,
  calculateReport,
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
import { SettingsSheet } from './components/SettingsSheet';
import { TrashSheet, isTrashExpired } from './components/TrashSheet';
import { ContactSheet } from './components/ContactSheet';
import { QuickEntrySheet, QuickEntryMode } from './components/QuickEntrySheet';
import { FileReviewModal, ParsedFileEntryDraft } from './components/FileReviewModal';
import { PrintableReport } from './components/PrintableReport';
import { LegalModal, AoShiroModal } from './components/LegalModals';

export default function App() {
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

  const [storedDocs, setStoredDocs] = useState<StoredDocument[]>(() => {
    const saved = localStorage.getItem('aoiro_stored_documents');
    if (saved) {
      try {
        const parsed: StoredDocument[] = JSON.parse(saved);
        return parsed.filter((item) => !item.deletedAt || !isTrashExpired(item.deletedAt));
      } catch (e) {
        console.error('Failed to load stored documents', e);
      }
    }
    return [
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
  });

  const [userSettings, setUserSettings] = useState<UserSettings>(() => loadUserSettings());
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [showTrashSheet, setShowTrashSheet] = useState(false);
  const [showContactSheet, setShowContactSheet] = useState(false);

  // Quick Entry Bottom Sheet state (Plan B integration + Edit support)
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [quickSheetMode, setQuickSheetMode] = useState<QuickEntryMode>('manual');
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);

  // In-app preview modal for stored documents
  const [previewDoc, setPreviewDoc] = useState<StoredDocument | null>(null);

  // Undo toast after soft-delete
  const [undoToast, setUndoToast] = useState<{
    id: string;
    kind: 'entry' | 'doc';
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

  // Main navigation tabs (default to 'journal' so users see clean ledger + KPI immediately)
  const [activeTab, setActiveTab] = useState<'journal' | 'report' | 'ledger' | 'documents' | 'ai'>('journal');
  // Plan A segmented entry mode inside 'ai' (新規追加) full-page tab
  const [entryWorkspaceMode, setEntryWorkspaceMode] = useState<'manual' | 'ai' | 'file'>('ai');

  // AI Assistant states (full-page tab)
  const [prompt, setPrompt] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<{
    date: string;
    debitAccount: string;
    creditAccount: string;
    amount: number;
    description: string;
    explanation: string;
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [loadingTipIndex, setLoadingTipIndex] = useState(0);

  // Document (PDF / Excel / Image) Upload states
  const [isFileLoading, setIsFileLoading] = useState(false);
  const [fileParseError, setFileParseError] = useState<string | null>(null);
  const [parsedFileName, setParsedFileName] = useState<string | null>(null);
  const [parsedFileEntries, setParsedFileEntries] = useState<ParsedFileEntryDraft[] | null>(null);
  const [showFileModal, setShowFileModal] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Manual form states (full-page tab)
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [manualDebit, setManualDebit] = useState('消耗品費');
  const [manualDebitAmount, setManualDebitAmount] = useState<number | ''>('');
  const [manualCredit, setManualCredit] = useState('現金');
  const [manualDescription, setManualDescription] = useState('');
  const [manualTaxMode, setManualTaxMode] = useState<'none' | '10' | '8'>('none');

  // Filtering states in Journal list (advanced filters collapsed by default for clean UI)
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAccount, setFilterAccount] = useState('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [groupByMode, setGroupByMode] = useState<'none' | 'month' | 'year'>('none');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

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

  // Reports
  const report = React.useMemo(() => calculateReport(periodFilteredEntries), [periodFilteredEntries]);
  const bsReport = React.useMemo(() => calculateReport(bsSourceEntries), [bsSourceEntries]);
  const { leftItems: bsLeftItems, rightItems: bsRightItems } = React.useMemo(
    () => buildBlueReturnBsRows(bsReport),
    [bsReport]
  );

  // Toast & Modals
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<'terms' | 'disclaimer' | 'privacy'>('disclaimer');
  const [showAoShiroModal, setShowAoShiroModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const documentFileInputRef = useRef<HTMLInputElement>(null);

  // --- EFFECTS ---
  useEffect(() => initAudioUnlock(), []);

  useEffect(() => {
    saveUserSettings(userSettings);
    const root = document.documentElement;
    root.setAttribute('data-theme', userSettings.theme);
    if (userSettings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [userSettings]);

  useEffect(() => {
    if (!undoToast) return;
    const timer = setTimeout(() => setUndoToast(null), 5000);
    return () => clearTimeout(timer);
  }, [undoToast]);

  useEffect(() => {
    localStorage.setItem('aoiro_journal_entries', JSON.stringify(entries));
    setLastSavedTime(new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }));
  }, [entries]);

  useEffect(() => {
    try {
      localStorage.setItem('aoiro_stored_documents', JSON.stringify(storedDocs));
    } catch (e) {
      console.warn('Storage size limit exceeded for documents backup', e);
    }
  }, [storedDocs]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isAiLoading) {
      interval = setInterval(() => {
        setLoadingTipIndex((prev) => (prev + 1) % AI_TAX_TIPS.length);
      }, 4000);
    }
    return () => clearInterval(interval);
  }, [isAiLoading]);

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
      showToast('繰越処理を行う対象年度を個別選択（例: 2026年度）してください。', 'error');
      return;
    }

    const nextYearStr = String(Number(fromYear) + 1);
    const openingDate = `${nextYearStr}-01-01`;
    const fromYearEntries = activeEntries.filter((e) => e.date.startsWith(fromYear));

    if (fromYearEntries.length === 0) {
      showToast(`${fromYear}年度の仕訳データが存在しません。`, 'error');
      return;
    }

    const { entries: newOpeningEntries, nextOpeningCapital, assetTotal, liabilityTotal } =
      generateYearEndClosingEntries(fromYearEntries, fromYear, nextYearStr);

    if (newOpeningEntries.length === 0) {
      showToast(`${fromYear}年度末の繰越対象残高（資産・負債）は0円でした。`, 'info');
      return;
    }

    setEntries((prev) => {
      const filtered = prev.filter((e) => !(e.date === openingDate && isCarryForwardEntry(e)));
      return [...newOpeningEntries, ...filtered];
    });

    setSelectedFiscalYear(nextYearStr);
    setSelectedMonth('all');
    showToast(
      `${fromYear}年度の全資産(¥${assetTotal.toLocaleString()})・全負債(¥${liabilityTotal.toLocaleString()})を繰り越し、${nextYearStr}年度の期首元入金 ¥${nextOpeningCapital.toLocaleString()} を登録しました。`,
      'success'
    );
  };

  const handleUndoYearEndClosing = (targetYear?: string) => {
    const yearToRemove =
      (targetYear && carriedOverYears.includes(targetYear) ? targetYear : null) ||
      (selectedFiscalYear !== 'all' && carriedOverYears.includes(selectedFiscalYear) ? selectedFiscalYear : null) ||
      carriedOverYears[0];

    if (!yearToRemove) {
      showToast('取り消せる繰越データはありません。', 'info');
      return;
    }

    const prevYearStr = String(Number(yearToRemove) - 1);
    setEntries((prev) => prev.filter((e) => !(e.date.startsWith(yearToRemove) && isCarryForwardEntry(e))));
    setSelectedFiscalYear(prevYearStr);
    setSelectedMonth('all');
    playFeedback('restore');
    showToast(`${yearToRemove}年度の繰越を取り消し、${prevYearStr}年度に戻しました。`, 'success');
  };

  const handleUndoAllCarryForward = () => {
    if (carriedOverYears.length === 0) {
      showToast('取り消せる繰越データはありません。', 'info');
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
    showToast(`繰越処理をすべて取り消し、${baseYearStr}年度に戻しました。`, 'success');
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
      showToast('勘定科目を正しく選択してください。', 'error');
      return false;
    }
    if (debitAmount <= 0 || creditAmount <= 0) {
      showToast('金額には1円以上の数値を指定してください。', 'error');
      return false;
    }
    if (debitAmount !== creditAmount) {
      showToast('借方・貸方の金額が不一致です。複式簿記では金額が一致する必要があります。', 'error');
      return false;
    }

    const newEntry: JournalEntry = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      debitAccount,
      debitAmount,
      creditAccount,
      creditAmount,
      description: description.trim() || `${debitAccount}支払分`,
      explanation,
      isAiGenerated: isAi,
    };

    setEntries((prev) => [newEntry, ...prev]);
    showToast('仕訳を帳簿に登録しました！', 'success');
    return true;
  };

  const handleUpdateEntry = (updated: JournalEntry) => {
    if (updated.debitAmount <= 0 || updated.debitAmount !== updated.creditAmount) {
      showToast('借方・貸方の金額が正しく一致していません。', 'error');
      return;
    }
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    showToast('仕訳を更新しました。', 'success');
  };

  const handleDeleteEntry = (id: string) => {
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    const nowIso = new Date().toISOString();
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, deletedAt: nowIso } : e)));
    playFeedback('delete');
    setUndoToast({ id, kind: 'entry', label: target.description || '仕訳データ' });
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
    setToast({ message: '仕訳をゴミ箱から復元しました。', type: 'info' });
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
    setToast({ message: '証憑書類をゴミ箱から復元しました。', type: 'info' });
  };

  const handlePermanentDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    playFeedback('delete');
    setToast({ message: '仕訳を完全に削除しました。', type: 'info' });
  };

  const handlePermanentDeleteDoc = (id: string) => {
    setStoredDocs((prev) => prev.filter((d) => d.id !== id));
    playFeedback('delete');
    setToast({ message: '証憑書類を完全に削除しました。', type: 'info' });
  };

  const handleEmptyTrash = () => {
    setEntries((prev) => prev.filter((e) => !e.deletedAt));
    setStoredDocs((prev) => prev.filter((d) => !d.deletedAt));
    playFeedback('delete');
    setToast({ message: 'ゴミ箱を空にしました。', type: 'info' });
  };

  const handleUndoDelete = () => {
    if (!undoToast) return;
    if (undoToast.kind === 'entry') handleRestoreEntry(undoToast.id);
    else handleRestoreDoc(undoToast.id);
    setUndoToast(null);
  };

  // --- AI & FILE HANDLERS ---
  const handleAiSuggest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setIsAiLoading(true);
    setAiSuggestion(null);
    setAiError(null);
    setLoadingTipIndex(Math.floor(Math.random() * AI_TAX_TIPS.length));

    try {
      const res = await fetch('/api/suggest-journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          currentDate: new Date().toISOString().split('T')[0],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'AI仕訳の生成に失敗しました。');
      }
      setAiSuggestion(data.journal);
      showToast('AIが仕訳候補を提案しました！', 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'サーバーが混み合っているかAPIキーが未設定です。';
      setAiError(msg);
      showToast('仕訳提案でエラーが発生しました。', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  const processUploadedFile = async (file: File) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setFileParseError('ファイルサイズが大きすぎます（最大25MBまで対応）。');
      showToast('25MB超のファイルは読み込めません。', 'error');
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
            extractedText += `--- シート: ${sheetName} ---\n${sheetCsv}\n\n`;
          }
        });
        if (!extractedText.trim()) {
          throw new Error('Excel/CSVファイル内にデータが見つかりませんでした。');
        }

        const res = await fetch('/api/parse-file-journal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            textData: extractedText,
            fileName,
            currentDate: new Date().toISOString().split('T')[0],
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'ExcelデータのAI解析に失敗しました。');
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
            note: `Excel/CSV自動解析 (${mapped.length}件抽出)`,
          },
          ...prev,
        ]);

        setParsedFileEntries(mapped);
        setQuickSheetOpen(false);
        setShowFileModal(true);
        showToast(`「${fileName}」から ${mapped.length} 件の仕訳を抽出しました！`, 'info');
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const resultStr = reader.result as string;
            const base64Data = resultStr.split(',')[1];
            const mimeType = file.type || (lowerName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

            const res = await fetch('/api/parse-file-journal', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fileData: base64Data,
                mimeType,
                fileName,
                currentDate: new Date().toISOString().split('T')[0],
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || '書類のAI解析に失敗しました。');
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
                fileSizeText,
                uploadedAt: nowStr,
                fileData: file.size < 5 * 1024 * 1024 ? resultStr : undefined,
                parsedEntriesCount: mapped.length,
                note: `${isPdf ? 'PDF書類' : '領収書/画像'} (AI仕訳 ${mapped.length}件)`,
              },
              ...prev,
            ]);

            setParsedFileEntries(mapped);
            setQuickSheetOpen(false);
            setShowFileModal(true);
            showToast(`「${fileName}」から ${mapped.length} 件の仕訳を抽出しました！`, 'info');
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'ファイル解析エラーが発生しました。';
            setFileParseError(msg);
            showToast('ファイル解析でエラーが発生しました。', 'error');
          } finally {
            setIsFileLoading(false);
          }
        };
        reader.onerror = () => {
          setFileParseError('ファイルの読み込みに失敗しました。');
          setIsFileLoading(false);
        };
        reader.readAsDataURL(file);
        return;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ファイル読み込み処理に失敗しました。';
      setFileParseError(msg);
      showToast('ファイル処理中にエラーが発生しました。', 'error');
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
      showToast('登録する有効な仕訳が選択されていません。', 'error');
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
    showToast(`${newJournalEntries.length} 件の仕訳を帳簿に一括登録しました！`, 'success');
  };

  const handleFullManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(manualDebitAmount);
    if (!amount || amount <= 0) {
      showToast('正しい金額を入力してください。', 'error');
      return;
    }

    if (manualTaxMode !== 'none') {
      const rate = manualTaxMode === '10' ? 1.1 : 1.08;
      const base = Math.floor(amount / rate);
      const tax = amount - base;
      const baseDesc = manualDescription.trim() || `${manualDebit}支払代金`;
      if (base > 0 && tax > 0) {
        registerJournalEntry(
          manualDate,
          manualDebit,
          base,
          manualCredit,
          base,
          `${baseDesc}（本体額）`,
          `税込¥${amount.toLocaleString()}から${manualTaxMode}%消費税を税抜2行分離記帳`,
          false
        );
        registerJournalEntry(
          manualDate,
          '仮払消費税',
          tax,
          manualCredit,
          tax,
          `${baseDesc}（仮払消費税 ${manualTaxMode}%）`,
          `税抜経理の仮払消費税（流動資産）として計上`,
          false
        );
        setManualDebitAmount('');
        setManualDescription('');
        showToast(`本体 ¥${base.toLocaleString()} ＋ 仮払消費税 ¥${tax.toLocaleString()} を2行で記帳しました！`, 'success');
        return;
      }
    }

    const ok = registerJournalEntry(
      manualDate,
      manualDebit,
      amount,
      manualCredit,
      amount,
      manualDescription || `${manualDebit}支払代金`,
      '手動登録された仕訳です。',
      false
    );
    if (ok) {
      setManualDebitAmount('');
      setManualDescription('');
    }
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
          ? '全期間'
          : selectedMonth === 'all'
            ? `${selectedFiscalYear}年度`
            : `${selectedFiscalYear}年${Number(selectedMonth)}月`;
      link.setAttribute('download', `確定申告全帳簿一括データ_${periodLabel}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast(`${periodLabel}の仕訳帳・PL・BS一括CSVを出力しました！`);
    } catch {
      showToast('一括CSV出力に失敗しました。', 'error');
    }
  };

  const handleExcelExport = () => {
    try {
      exportToExcelWorkbook(periodFilteredEntries, selectedFiscalYear, bsSourceEntries);
      showToast('表紙・仕訳帳・PL・BS・総勘定元帳を含むExcelワークブックを出力しました！', 'success');
    } catch (err) {
      console.error('Excel export error:', err);
      showToast('Excel出力中にエラーが発生しました。', 'error');
    }
  };

  const handlePrintPdf = () => {
    showToast('印刷・PDF保存のプレビュー画面を開きます。', 'info');
    setTimeout(() => window.print(), 400);
  };

  const triggerJsonBackup = () => {
    try {
      const backupData = JSON.stringify(activeEntries, null, 2);
      const blob = new Blob([backupData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `soloa_backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('JSONバックアップファイルをダウンロードしました。');
    } catch {
      showToast('バックアップ作成に失敗しました。', 'error');
    }
  };

  const handleJsonImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(String(event.target?.result || ''));
        if (
          Array.isArray(parsed) &&
          parsed.every(
            (item) =>
              typeof item.date === 'string' &&
              typeof item.debitAccount === 'string' &&
              typeof item.creditAccount === 'string' &&
              Number(item.debitAmount) > 0 &&
              Number(item.debitAmount) === Number(item.creditAmount ?? item.debitAmount)
          )
        ) {
          const normalized: JournalEntry[] = parsed.map((item, idx) => ({
            ...item,
            id: item.id || `import-${Date.now()}-${idx}`,
            debitAmount: Number(item.debitAmount),
            creditAmount: Number(item.creditAmount ?? item.debitAmount),
            description: item.description || '',
          }));
          if (
            window.confirm(
              `${normalized.length}件の仕訳データを読み込みます。既存のデータは置き換えられますがよろしいですか？`
            )
          ) {
            setEntries(normalized);
            showToast('バックアップデータから復元されました！', 'success');
            setActiveTab('journal');
          }
        } else {
          showToast('フォーマットが不正か、借方・貸方金額が不一致の仕訳が含まれています。', 'error');
        }
      } catch {
        showToast('ファイルの解析に失敗しました。正しいJSONファイルかご確認ください。', 'error');
      }
    };
    reader.readAsText(file);
  };

  const resetToDefault = () => {
    if (window.confirm('すべての仕訳データを初期サンプルデータ（9件）に戻しますか？現在の作業内容は失われます。')) {
      setEntries(INITIAL_ENTRIES);
      setSelectedFiscalYear('2026');
      setSelectedMonth('all');
      showToast('初期サンプルデータにリセットしました。');
    }
  };

  // --- FILTERED & GROUPED ENTRIES ---
  const filteredEntries = React.useMemo(() => {
    return periodFilteredEntries.filter((entry) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesKeyword =
        q === '' ||
        entry.description.toLowerCase().includes(q) ||
        entry.debitAccount.toLowerCase().includes(q) ||
        entry.creditAccount.toLowerCase().includes(q);
      const matchesAccount =
        filterAccount === 'all' || entry.debitAccount === filterAccount || entry.creditAccount === filterAccount;
      const startMatch = !filterStartDate || entry.date >= filterStartDate;
      const endMatch = !filterEndDate || entry.date <= filterEndDate;
      return matchesKeyword && matchesAccount && startMatch && endMatch;
    });
  }, [periodFilteredEntries, searchQuery, filterAccount, filterStartDate, filterEndDate]);

  const activeFilterCount =
    (filterAccount !== 'all' ? 1 : 0) +
    (filterStartDate ? 1 : 0) +
    (filterEndDate ? 1 : 0) +
    (groupByMode !== 'none' ? 1 : 0);

  const groupedEntries = React.useMemo(() => {
    if (groupByMode === 'none') return null;
    const groups: { [key: string]: JournalEntry[] } = {};
    filteredEntries.forEach((entry) => {
      let groupKey = 'その他';
      if (entry.date && entry.date.length >= 7) {
        if (groupByMode === 'month') {
          const parts = entry.date.split('-');
          groupKey = parts.length >= 2 ? `${parts[0]}年${parts[1]}月` : entry.date.substring(0, 7);
        } else {
          groupKey = `${entry.date.substring(0, 4)}年度`;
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
      // 反対仕訳（売上戻し・経費返金/按分戻し）も正確に相殺
      const groupReport = calculateReport(list);
      return {
        groupTitle: key,
        entries: list,
        totalEntries: list.length,
        totalRevenues: groupReport.totalRevenues,
        totalExpenses: groupReport.totalExpenses,
      };
    });
  }, [filteredEntries, groupByMode, sortOrder]);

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

  const assetsGroup = ACCOUNT_LIST.filter((a) => a.type === 'asset');
  const liabilitiesGroup = ACCOUNT_LIST.filter((a) => a.type === 'liability');
  const equityGroup = ACCOUNT_LIST.filter((a) => a.type === 'equity');
  const revenueGroup = ACCOUNT_LIST.filter((a) => a.type === 'revenue');
  const expenseGroup = ACCOUNT_LIST.filter((a) => a.type === 'expense');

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

  // Helper to render a high-contrast mobile journal card
  const renderMobileJournalCard = (entry: JournalEntry) => {
    const visual = getEntryVisualKind(entry);
    const primaryBadge = getAccountBadgeTheme(visual.primaryAccount);

    return (
      <div
        key={entry.id}
        className="app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3 transition-colors"
      >
        {/* Row 1: Account Badge (High Priority) + Amount (Hero Priority) */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center flex-wrap gap-2 min-w-0">
            <span
              className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold border"
              style={{
                color: primaryBadge.text,
                backgroundColor: primaryBadge.bg,
                borderColor: primaryBadge.border,
              }}
            >
              {visual.primaryAccount}
            </span>
            {entry.isAiGenerated && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border"
                style={{
                  color: 'var(--app-ochre)',
                  backgroundColor: 'var(--app-ochre-bg)',
                  borderColor: 'var(--app-ochre-border)',
                }}
              >
                <Sparkles className="w-3 h-3" />
                AI
              </span>
            )}
          </div>

          <span
            className="font-mono tabular-nums text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ color: visual.amountColor }}
          >
            {visual.sign}¥{entry.debitAmount.toLocaleString()}
          </span>
        </div>

        {/* Row 2: Description */}
        <p className="text-[15px] font-medium text-[var(--app-text)] leading-snug break-words">
          {entry.description}
        </p>

        {/* Row 3: Muted Date + Double-Entry Pair + Edit/Delete Actions */}
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--app-border)]">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 min-w-0 text-xs">
            <span className="font-mono tabular-nums text-[var(--app-text-muted)]">
              {entry.date}
            </span>
            <span className="text-[var(--app-border-strong)]" aria-hidden="true">·</span>
            <span className="text-[var(--app-text-secondary)] font-medium truncate">
              {entry.debitAccount} → {entry.creditAccount}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0 -mr-1.5">
            <button
              type="button"
              onClick={() => openQuickSheet('manual', entry)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
              aria-label="この仕訳を編集"
              title="編集"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleDeleteEntry(entry.id)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-clay)] hover:bg-[var(--app-clay-bg)] tap-scale cursor-pointer"
              aria-label="この仕訳をゴミ箱へ移動"
              title="ゴミ箱へ移動"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Helper to render desktop journal row
  const renderDesktopJournalRow = (entry: JournalEntry) => {
    const debitBadge = getAccountBadgeTheme(entry.debitAccount);
    const creditBadge = getAccountBadgeTheme(entry.creditAccount);
    const visual = getEntryVisualKind(entry);

    return (
      <tr key={entry.id} className="hover:bg-[var(--app-surface-subtle)] transition-colors">
        <td className="py-4 px-5 font-mono tabular-nums text-xs text-[var(--app-text-muted)] whitespace-nowrap">
          {entry.date}
        </td>
        <td className="py-4 px-4 whitespace-nowrap">
          <span
            className="font-semibold text-xs px-2.5 py-1 rounded-lg inline-block border"
            style={{ color: debitBadge.text, backgroundColor: debitBadge.bg, borderColor: debitBadge.border }}
          >
            {entry.debitAccount}
          </span>
        </td>
        <td className="py-4 px-2 text-center text-[var(--app-border-strong)]">
          <ArrowRight className="w-3.5 h-3.5 mx-auto" />
        </td>
        <td className="py-4 px-4 whitespace-nowrap">
          <span
            className="font-semibold text-xs px-2.5 py-1 rounded-lg inline-block border"
            style={{ color: creditBadge.text, backgroundColor: creditBadge.bg, borderColor: creditBadge.border }}
          >
            {entry.creditAccount}
          </span>
        </td>
        <td className="py-4 px-4 text-right whitespace-nowrap">
          <span
            className="font-mono tabular-nums text-[15px] font-bold"
            style={{ color: visual.amountColor }}
          >
            {visual.sign}¥{entry.debitAmount.toLocaleString()}
          </span>
        </td>
        <td className="py-4 px-5 max-w-md">
          <div className="flex flex-col gap-0.5">
            <div className="text-sm font-medium text-[var(--app-text)] break-words flex items-center flex-wrap gap-1.5">
              <span>{entry.description}</span>
              {entry.isAiGenerated && (
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold border"
                  style={{ color: 'var(--app-ochre)', backgroundColor: 'var(--app-ochre-bg)', borderColor: 'var(--app-ochre-border)' }}
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  AI
                </span>
              )}
            </div>
            {entry.explanation && (
              <div className="text-xs text-[var(--app-text-muted)] truncate" title={entry.explanation}>
                {entry.explanation}
              </div>
            )}
          </div>
        </td>
        <td className="py-4 px-4 text-center whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => openQuickSheet('manual', entry)}
              className="p-2 rounded-lg text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] transition-colors cursor-pointer"
              title="この仕訳を編集"
              aria-label="編集"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleDeleteEntry(entry.id)}
              className="p-2 rounded-lg text-[var(--app-text-muted)] hover:text-[var(--app-clay)] hover:bg-[var(--app-clay-bg)] transition-colors cursor-pointer"
              title="ゴミ箱へ移動"
              aria-label="削除"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>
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
              className="fixed top-[calc(env(safe-area-inset-top,0px)+68px)] right-4 left-4 sm:left-auto z-50 flex items-center gap-3 px-4 py-3.5 rounded-2xl app-surface border shadow-xl sm:max-w-sm"
            >
              {toast.type === 'success' && <CheckCircle className="w-5 h-5 text-[var(--app-sage)] shrink-0" />}
              {toast.type === 'info' && <Sparkles className="w-5 h-5 text-[var(--app-ochre)] shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-[var(--app-clay)] shrink-0" />}
              <span className="text-sm font-medium text-[var(--app-text)] leading-snug">{toast.message}</span>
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
              className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+84px)] md:bottom-6 inset-x-4 md:left-1/2 md:right-auto md:-translate-x-1/2 z-50 md:w-full md:max-w-md"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center justify-between gap-3 pl-4 pr-2 py-2 rounded-2xl bg-[var(--app-accent)] text-[var(--app-accent-text)] shadow-2xl border border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Trash2 className="w-4 h-4 opacity-80 shrink-0" />
                  <span className="text-sm font-medium truncate">ゴミ箱に移動しました</span>
                </div>
                <button
                  type="button"
                  onClick={handleUndoDelete}
                  className="min-h-[42px] min-w-[88px] px-3.5 rounded-xl bg-[var(--app-surface)] text-[var(--app-text)] font-bold text-sm inline-flex items-center justify-center gap-1.5 shrink-0 tap-scale cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>元に戻す</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sticky Glass Header */}
        <header id="main-header" className="sticky top-0 z-40 pt-safe app-header-glass border-b">
          <div className="max-w-6xl mx-auto h-[58px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2.5 min-w-0 min-h-[44px] text-left tap-scale cursor-pointer shrink-0"
              title="TOPへ戻る"
            >
              <div className="w-9 h-9 rounded-xl bg-[var(--app-accent)] flex items-center justify-center text-[var(--app-accent-text)] shrink-0 shadow-xs">
                <Sparkles className="w-4 h-4" strokeWidth={2} />
              </div>
              <div className="min-w-0 flex items-baseline gap-2">
                <span className="text-lg font-extrabold tracking-[-0.03em] text-[var(--app-text)] whitespace-nowrap">
                  Soloa
                </span>
                <span className="text-xs font-semibold text-[var(--app-text-muted)] whitespace-nowrap">
                  ソロア
                </span>
                <span className="hidden lg:inline text-[var(--app-border-strong)] text-xs select-none">｜</span>
                <span className="hidden lg:inline text-xs font-medium text-[var(--app-text-secondary)]">
                  青色申告対応 複式簿記帳簿
                </span>
              </div>
            </button>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Mobile auto-save status button */}
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  showToast(`自動保存ON · 保存 ${lastSavedTime} · 最終計上 ${latestEntryDate}`, 'info');
                }}
                className="md:hidden min-h-[44px] px-2.5 flex items-center gap-1.5 rounded-xl text-xs text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
                aria-label="保存状態を確認"
              >
                <CheckCircle className="w-4 h-4 text-[var(--app-sage)] shrink-0" />
                <span className="font-mono tabular-nums font-medium">{lastSavedTime}</span>
              </button>

              {/* Desktop auto-save pill */}
              <div className="hidden md:flex items-center gap-2 text-xs text-[var(--app-text-secondary)] px-3.5 py-2 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--app-sage)]">
                  <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>自動保存ON</span>
                </span>
                <span className="text-[var(--app-border-strong)]">·</span>
                <span className="font-mono tabular-nums text-[var(--app-text-muted)]">保存 {lastSavedTime}</span>
                <span className="text-[var(--app-border-strong)]">·</span>
                <span className="font-mono tabular-nums text-[var(--app-text-muted)]">最終計上 {latestEntryDate}</span>
              </div>

              {/* Settings Button */}
              <button
                type="button"
                onClick={() => {
                  playFeedback('sheetOpen');
                  setShowSettingsSheet(true);
                }}
                className="min-w-[44px] min-h-[44px] px-2.5 sm:px-3.5 flex items-center justify-center gap-2 rounded-xl text-[var(--app-text-secondary)] hover:text-[var(--app-text)] sm:bg-[var(--app-surface)] sm:border sm:border-[var(--app-border)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer shrink-0"
                aria-label="設定パネルを開く"
              >
                <Settings className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">設定・出力</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Container (Generous Plan A spacing) */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-28 md:pb-12 flex flex-col gap-6">
          {/* --- KPI & PERIOD STRIP (Mobile 2-tier prevents truncation at 360px!) --- */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="app-card rounded-2xl overflow-hidden"
          >
            {/* Mobile KPI layout: Top Hero Net Income + Bottom 2 balanced metrics */}
            <div className="md:hidden divide-y divide-[var(--app-border)]">
              <div className="px-5 py-5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--app-text-muted)] tracking-wide">
                    当期純利益（控除前所得）
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
                    style={
                      bsReport.isBalanced
                        ? { color: 'var(--app-sage)', backgroundColor: 'var(--app-sage-bg)', borderColor: 'var(--app-sage-border)' }
                        : { color: 'var(--app-clay)', backgroundColor: 'var(--app-clay-bg)', borderColor: 'var(--app-clay-border)' }
                    }
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {bsReport.isBalanced ? '貸借一致' : `差額 ¥${bsReport.balanceDiff.toLocaleString()}`}
                  </span>
                </div>
                <div
                  className="font-mono tabular-nums text-[28px] leading-tight font-extrabold tracking-tight"
                  style={{ color: report.netIncome >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                >
                  ¥{report.netIncome.toLocaleString()}
                </div>
                <div className="flex items-center gap-4 pt-1 text-xs">
                  <span className="text-[var(--app-text-secondary)]">
                    売上 <strong className="font-mono tabular-nums text-[var(--app-text)] font-bold">¥{report.totalRevenues.toLocaleString()}</strong>
                  </span>
                  <span className="text-[var(--app-border-strong)]">/</span>
                  <span className="text-[var(--app-text-secondary)]">
                    経費 <strong className="font-mono tabular-nums text-[var(--app-text)] font-bold">¥{report.totalExpenses.toLocaleString()}</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 divide-x divide-[var(--app-border)]">
                <div className="px-5 py-3.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--app-text-muted)]">仕訳件数</span>
                  <span className="font-mono tabular-nums text-base font-bold text-[var(--app-text)]">
                    {periodFilteredEntries.length}
                    <span className="text-xs font-normal text-[var(--app-text-muted)] ml-0.5">件</span>
                  </span>
                </div>
                <div className="px-5 py-3.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--app-text-muted)]">資産合計</span>
                  <span className="font-mono tabular-nums text-base font-bold text-[var(--app-text)]">
                    ¥{bsReport.totalAssets.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Desktop 3-Column KPI Grid */}
            <div className="hidden md:grid grid-cols-3 divide-x divide-[var(--app-border)]">
              <div className="px-7 py-5 flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--app-text-muted)] tracking-wide">
                  当期純利益（控除前所得）
                </span>
                <span
                  className="font-mono tabular-nums text-3xl font-extrabold tracking-tight"
                  style={{ color: report.netIncome >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                >
                  ¥{report.netIncome.toLocaleString()}
                </span>
                <span className="text-xs text-[var(--app-text-muted)] font-mono tabular-nums">
                  売上 ¥{report.totalRevenues.toLocaleString()} − 経費 ¥{report.totalExpenses.toLocaleString()}
                </span>
              </div>

              <div className="px-7 py-5 flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--app-text-muted)] tracking-wide">
                  対象期間の仕訳数
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-mono tabular-nums text-3xl font-extrabold tracking-tight text-[var(--app-text)]">
                    {periodFilteredEntries.length}
                  </span>
                  <span className="text-sm font-medium text-[var(--app-text-muted)]">件</span>
                </div>
                <span className="text-xs text-[var(--app-text-muted)] font-mono tabular-nums">
                  総資産残高 ¥{bsReport.totalAssets.toLocaleString()}
                </span>
              </div>

              <div className="px-7 py-5 flex flex-col gap-1.5 justify-center">
                <span className="text-xs font-semibold text-[var(--app-text-muted)] tracking-wide">
                  複式簿記 貸借一致検証
                </span>
                <div
                  className="inline-flex items-center gap-2 font-bold text-lg tabular-nums"
                  style={{ color: bsReport.isBalanced ? 'var(--app-sage)' : 'var(--app-clay)' }}
                >
                  <ShieldCheck className="w-5 h-5 shrink-0" />
                  <span>
                    {bsReport.isBalanced
                      ? '完全一致（差額 ¥0）'
                      : `不一致（差額 ¥${bsReport.balanceDiff.toLocaleString()}）`}
                  </span>
                </div>
                <span className="text-xs text-[var(--app-text-muted)] font-mono tabular-nums">
                  B/S合計 ¥{bsReport.bsLeftTotal.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Period Selector Bar */}
            <div className="app-surface-subtle border-t px-4 sm:px-6 py-3.5">
              <div className="grid grid-cols-2 gap-3 w-full">
                <div className="relative h-[46px] flex items-center rounded-xl app-input">
                  <Calendar className="w-4 h-4 text-[var(--app-text-muted)] shrink-0 absolute left-3.5 pointer-events-none" />
                  <select
                    aria-label="対象年度"
                    value={selectedFiscalYear}
                    onChange={(e) => {
                      playFeedback('tap');
                      setSelectedFiscalYear(e.target.value);
                    }}
                    className="appearance-none bg-transparent text-[var(--app-text)] text-base sm:text-sm font-bold font-mono tabular-nums focus:outline-hidden cursor-pointer w-full h-full pl-10 pr-9 desktop-compact"
                  >
                    <option value="all">全期間</option>
                    {availableFiscalYears.map((year) => (
                      <option key={year} value={year}>
                        {year}年度
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[var(--app-text-muted)] shrink-0 absolute right-3 pointer-events-none" />
                </div>

                <div className="relative h-[46px] flex items-center rounded-xl app-input">
                  <select
                    aria-label="対象月"
                    value={selectedMonth}
                    onChange={(e) => {
                      playFeedback('tap');
                      setSelectedMonth(e.target.value);
                    }}
                    className="appearance-none bg-transparent text-[var(--app-text)] text-base sm:text-sm font-bold font-mono tabular-nums focus:outline-hidden cursor-pointer w-full h-full pl-4 pr-9 desktop-compact"
                  >
                    <option value="all">通年（1〜12月）</option>
                    {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) => (
                      <option key={m} value={m}>
                        {Number(m)}月
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[var(--app-text-muted)] shrink-0 absolute right-3 pointer-events-none" />
                </div>
              </div>
            </div>
          </motion.section>

          {/* --- DESKTOP SEGMENTED NAVIGATION + QUICK ENTRY BUTTON --- */}
          <div className="hidden md:flex items-center gap-3">
            <nav
              role="tablist"
              aria-label="メインメニュー"
              className="flex-1 grid grid-cols-5 gap-1.5 bg-[var(--app-surface-muted)] border border-[var(--app-border)] rounded-2xl p-1.5"
            >
              {(
                [
                  { id: 'journal', label: '仕訳帳', icon: FileSpreadsheet },
                  { id: 'report', label: '決算書 (PL / BS)', icon: BarChart3 },
                  { id: 'ledger', label: '元帳・補助簿', icon: BookOpen },
                  { id: 'documents', label: '証憑保管庫', icon: FolderArchive, count: activeDocs.length },
                  { id: 'ai', label: '新規追加', icon: Sparkles },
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
                    className={`relative min-h-[46px] w-full flex items-center justify-center gap-2 px-2.5 py-2.5 rounded-xl font-semibold text-[13px] transition-colors whitespace-nowrap tap-scale cursor-pointer ${
                      isActive ? 'text-[var(--app-text)]' : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="soloaActiveTab"
                        transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                        className="absolute inset-0 app-surface rounded-xl border border-[var(--app-border)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10 flex items-center justify-center gap-1.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={isActive ? 2.1 : 1.75} />
                      <span className="truncate">{tab.label}</span>
                      {'count' in tab && tab.count > 0 && (
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--app-text-muted)]">
                          ({tab.count})
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => openQuickSheet('manual')}
              className="min-h-[58px] px-5 rounded-2xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-sm inline-flex items-center gap-2 shadow-sm tap-scale cursor-pointer shrink-0"
            >
              <Plus className="w-5 h-5" />
              <span>かんたん記帳</span>
            </button>
          </div>

          {/* --- MAIN TAB CONTENT --- */}
          <AnimatePresence mode="wait">
            {/* ==================== TAB 1: JOURNAL LIST (仕訳帳) ==================== */}
            {activeTab === 'journal' && (
              <motion.div
                key="tab-journal"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col gap-5"
              >
                {/* Clean Search Bar + Collapsible Filter Drawer */}
                <div className="app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-4 h-4 text-[var(--app-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        placeholder="摘要・勘定科目で検索..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full h-[46px] pl-10 pr-4 rounded-xl app-input text-sm"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setShowAdvancedFilters((v) => !v);
                      }}
                      className={`h-[46px] px-3.5 sm:px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 tap-scale cursor-pointer transition-colors ${
                        showAdvancedFilters || activeFilterCount > 0
                          ? 'bg-[var(--app-accent)] text-[var(--app-accent-text)] border-[var(--app-accent)]'
                          : 'bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)] border-[var(--app-border)] hover:bg-[var(--app-surface-muted)]'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4 shrink-0" />
                      <span>絞り込み</span>
                      {activeFilterCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-white/20 text-[11px] font-mono tabular-nums inline-flex items-center justify-center">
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
                        <div className="pt-4 border-t border-[var(--app-border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-[var(--app-text-muted)]">勘定科目</label>
                            <select
                              value={filterAccount}
                              onChange={(e) => setFilterAccount(e.target.value)}
                              className="w-full h-[44px] px-3 rounded-xl app-input text-sm font-medium desktop-compact"
                            >
                              <option value="all">すべての科目</option>
                              {ACCOUNT_LIST.map((acc) => (
                                <option key={acc.name} value={acc.name}>
                                  {acc.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-[var(--app-text-muted)]">開始日</label>
                            <input
                              type="date"
                              value={filterStartDate}
                              onChange={(e) => setFilterStartDate(e.target.value)}
                              className="w-full h-[44px] px-3 rounded-xl app-input font-mono tabular-nums text-sm desktop-compact"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-[var(--app-text-muted)]">終了日</label>
                            <input
                              type="date"
                              value={filterEndDate}
                              onChange={(e) => setFilterEndDate(e.target.value)}
                              className="w-full h-[44px] px-3 rounded-xl app-input font-mono tabular-nums text-sm desktop-compact"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-[var(--app-text-muted)]">並び替え</label>
                            <select
                              value={sortOrder}
                              onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
                              className="w-full h-[44px] px-3 rounded-xl app-input text-sm font-medium desktop-compact"
                            >
                              <option value="desc">新しい順 (降順)</option>
                              <option value="asc">古い順 (昇順)</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-[var(--app-text-muted)]">グループ表示</label>
                            <select
                              value={groupByMode}
                              onChange={(e) => setGroupByMode(e.target.value as 'none' | 'month' | 'year')}
                              className="w-full h-[44px] px-3 rounded-xl app-input text-sm font-medium desktop-compact"
                            >
                              <option value="none">区切りなし</option>
                              <option value="month">月別グループ</option>
                              <option value="year">年別グループ</option>
                            </select>
                          </div>
                        </div>

                        <div className="pt-3 flex justify-end">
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
                            className="min-h-[38px] px-3 text-xs font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] underline underline-offset-4 cursor-pointer"
                          >
                            条件をリセット
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Count Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="text-xs sm:text-sm text-[var(--app-text-secondary)]">
                    該当仕訳{' '}
                    <strong className="font-mono tabular-nums text-base font-bold text-[var(--app-text)]">
                      {filteredEntries.length}
                    </strong>{' '}
                    / <span className="font-mono tabular-nums">{activeEntries.length}</span> 件
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                      className="text-xs font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] cursor-pointer"
                    >
                      {sortOrder === 'desc' ? '日付：新しい順 ↓' : '日付：古い順 ↑'}
                    </button>
                  </div>
                </div>

                {/* Journal List (Flat or Grouped) */}
                {groupByMode === 'none' || !groupedEntries ? (
                  <>
                    {/* Mobile Cards */}
                    <div className="flex flex-col gap-3.5 sm:hidden">
                      {filteredEntries.length === 0 ? (
                        <div className="app-card rounded-2xl p-10 text-center space-y-4">
                          <p className="text-sm text-[var(--app-text-muted)]">
                            該当する仕訳が見つかりません。
                          </p>
                          <button
                            type="button"
                            onClick={() => openQuickSheet('manual')}
                            className="min-h-[46px] px-5 rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] font-bold text-sm inline-flex items-center gap-2 tap-scale cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>最初の仕訳を記帳する</span>
                          </button>
                        </div>
                      ) : (
                        filteredEntries.map((entry) => renderMobileJournalCard(entry))
                      )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden sm:block app-card rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-xs font-semibold">
                              <th className="py-3.5 px-5">取引日</th>
                              <th className="py-3.5 px-4">借方科目</th>
                              <th className="py-3.5 px-2 text-center w-8"></th>
                              <th className="py-3.5 px-4">貸方科目</th>
                              <th className="py-3.5 px-4 text-right">金額</th>
                              <th className="py-3.5 px-5">摘要・メモ</th>
                              <th className="py-3.5 px-4 text-center">操作</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)]">
                            {filteredEntries.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="text-center py-14 text-sm text-[var(--app-text-muted)]">
                                  該当する仕訳が見つかりません。右上の「かんたん記帳」から新しい仕訳を登録してください。
                                </td>
                              </tr>
                            ) : (
                              filteredEntries.map((entry) => renderDesktopJournalRow(entry))
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="bg-[var(--app-surface-subtle)] px-5 py-3.5 border-t border-[var(--app-border)] flex items-center justify-between gap-3 text-xs text-[var(--app-text-muted)]">
                        <span>
                          {bsReport.isBalanced
                            ? '複式簿記の貸借バランスは正常に一致しています。'
                            : `警告：貸借差額 ¥${bsReport.balanceDiff.toLocaleString()} が検出されています。`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                '登録済みのすべての仕訳を消去しますか？事前にJSONバックアップを推奨します。'
                              )
                            ) {
                              setEntries([]);
                              showToast('すべての仕訳データをクリアしました。', 'info');
                            }
                          }}
                          className="font-semibold hover:underline underline-offset-4 cursor-pointer"
                          style={{ color: 'var(--app-clay)' }}
                        >
                          すべての取引を初期化
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  /* Grouped View */
                  <div className="space-y-6">
                    {groupedEntries.length === 0 ? (
                      <div className="app-card rounded-2xl p-10 text-center text-sm text-[var(--app-text-muted)]">
                        該当する仕訳が見つかりません。
                      </div>
                    ) : (
                      groupedEntries.map((group) => (
                        <div key={group.groupTitle} className="space-y-3">
                          <div className="app-card rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--app-surface-subtle)]">
                            <div className="flex items-center gap-2.5">
                              <Calendar className="w-4 h-4 text-[var(--app-text-muted)]" />
                              <span className="font-bold text-base font-mono tabular-nums text-[var(--app-text)]">
                                {group.groupTitle}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-[var(--app-text-muted)]">
                                ({group.totalEntries}件)
                              </span>
                            </div>
                            <div className="flex items-center gap-4 text-xs font-mono tabular-nums font-bold">
                              <span style={{ color: 'var(--app-sage)' }}>
                                売上 ¥{group.totalRevenues.toLocaleString()}
                              </span>
                              <span style={{ color: 'var(--app-clay)' }}>
                                経費 ¥{group.totalExpenses.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-col gap-3 sm:hidden">
                            {group.entries.map((entry) => renderMobileJournalCard(entry))}
                          </div>

                          <div className="hidden sm:block app-card rounded-2xl overflow-hidden">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-xs font-semibold">
                                  <th className="py-3 px-5">取引日</th>
                                  <th className="py-3 px-4">借方科目</th>
                                  <th className="py-3 px-2 text-center w-8"></th>
                                  <th className="py-3 px-4">貸方科目</th>
                                  <th className="py-3 px-4 text-right">金額</th>
                                  <th className="py-3 px-5">摘要・メモ</th>
                                  <th className="py-3 px-4 text-center">操作</th>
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
                className="flex flex-col gap-6"
              >
                {/* Monthly cumulative B/S explanation banner when filtering by single month */}
                {selectedMonth !== 'all' && selectedFiscalYear !== 'all' && (
                  <div
                    className="rounded-2xl px-5 py-3.5 border text-xs sm:text-sm flex items-center gap-2.5"
                    style={{
                      backgroundColor: 'var(--app-slate-bg)',
                      borderColor: 'var(--app-slate-border)',
                      color: 'var(--app-slate)',
                    }}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      <strong>損益計算書(P/L)</strong>は {selectedFiscalYear}年{Number(selectedMonth)}月単月、
                      <strong>貸借対照表(B/S)</strong>は期首（1月1日）〜{Number(selectedMonth)}月末までの累積残高で正確に算出しています。
                    </span>
                  </div>
                )}

                {/* Executive 3-Card Financial Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="app-card p-6 rounded-2xl flex flex-col gap-3">
                    <span className="text-[11px] uppercase font-bold tracking-wider text-[var(--app-text-muted)]">
                      損益計算書サマリー · P/L
                    </span>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[var(--app-text-secondary)]">当期売上合計</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
                          ¥{report.totalRevenues.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-[var(--app-text-secondary)]">必要経費合計</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--app-text-secondary)]">
                          ¥{report.totalExpenses.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-[var(--app-border)] pt-3.5 mt-auto flex items-baseline justify-between">
                      <span className="text-xs font-bold text-[var(--app-text)]">青色控除前所得</span>
                      <span
                        className="font-mono tabular-nums text-2xl font-extrabold"
                        style={{ color: report.netIncome >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                      >
                        ¥{report.netIncome.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="app-card p-6 rounded-2xl flex flex-col gap-3">
                    <span className="text-[11px] uppercase font-bold tracking-wider text-[var(--app-text-muted)]">
                      資産の部（青色B/S左）
                    </span>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[var(--app-text-secondary)]">現金・預金・売掛金等</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
                          ¥{bsReport.totalAssets.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-[var(--app-text-secondary)]">事業主貸</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--app-text-secondary)]">
                          ¥{bsReport.ownerDrawings.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-[var(--app-border)] pt-3.5 mt-auto flex items-baseline justify-between">
                      <span className="text-xs font-bold text-[var(--app-text)]">資産の部 合計</span>
                      <span className="font-mono tabular-nums text-2xl font-extrabold text-[var(--app-text)]">
                        ¥{bsReport.bsLeftTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="app-card p-6 rounded-2xl flex flex-col gap-3">
                    <span className="text-[11px] uppercase font-bold tracking-wider text-[var(--app-text-muted)]">
                      負債・資本の部（青色B/S右）
                    </span>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[var(--app-text-secondary)]">外部負債合計</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--app-text-secondary)]">
                          ¥{bsReport.totalLiabilities.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-[var(--app-text-secondary)]">元入金・事業主借・所得</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--app-text-secondary)]">
                          ¥{(bsReport.bsRightTotal - bsReport.totalLiabilities).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-[var(--app-border)] pt-3.5 mt-auto flex items-baseline justify-between">
                      <span className="text-xs font-bold text-[var(--app-text)]">負債・資本の部 合計</span>
                      <span className="font-mono tabular-nums text-2xl font-extrabold text-[var(--app-text)]">
                        ¥{bsReport.bsRightTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top 5 Expenses Chart */}
                <div className="app-card rounded-2xl p-6">
                  <span className="text-[11px] uppercase font-bold text-[var(--app-text-muted)] tracking-wider">
                    経費カテゴリ構成 · Top 5 Expenses
                  </span>
                  <h3 className="font-bold text-[var(--app-text)] text-base mt-1 mb-6">
                    支出トップ科目の割合と金額
                  </h3>

                  {report.totalExpenses <= 0 ? (
                    <div className="text-center py-8 text-sm text-[var(--app-text-muted)]">
                      対象期間の経費仕訳がありません。
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                      <div className="md:col-span-7 flex flex-col gap-4">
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
                            <div key={item.account} className="flex flex-col gap-2">
                              <div className="flex items-baseline justify-between text-sm gap-2">
                                <span className="font-semibold text-[var(--app-text)] flex items-center gap-2 min-w-0">
                                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                  <span className="truncate">{item.account}</span>
                                </span>
                                <span className="font-mono tabular-nums font-bold text-[var(--app-text)] shrink-0">
                                  ¥{item.amount.toLocaleString()}{' '}
                                  <span className="text-xs text-[var(--app-text-muted)] font-normal">
                                    ({percent.toFixed(1)}%)
                                  </span>
                                </span>
                              </div>
                              <div className="w-full bg-[var(--app-surface-muted)] h-2.5 rounded-full overflow-hidden">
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
                        <div className="relative w-48 h-48">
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
                          <div className="absolute inset-0 m-auto w-28 h-28 bg-[var(--app-surface)] rounded-full flex flex-col items-center justify-center text-center">
                            <span className="text-[11px] text-[var(--app-text-muted)]">総経費合計</span>
                            <span className="text-sm font-mono tabular-nums font-extrabold text-[var(--app-text)] mt-0.5">
                              ¥{report.totalExpenses.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Side-by-side P/L and Official Blue Return B/S */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  {/* P/L */}
                  <div className="app-card rounded-2xl overflow-hidden">
                    <div className="bg-[var(--app-surface-subtle)] py-4 px-6 border-b border-[var(--app-border)] flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[var(--app-text)] text-base flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[var(--app-text-muted)]" />
                        <span>損益計算書 (P/L)</span>
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-[var(--app-text-muted)]">
                        {selectedFiscalYear === 'all' ? '全期間' : `${selectedFiscalYear}年度`}
                        {selectedMonth !== 'all' ? ` ${Number(selectedMonth)}月` : ''}
                      </span>
                    </div>

                    <div className="p-6 flex flex-col gap-6">
                      <div>
                        <div className="flex justify-between border-b border-[var(--app-border)] pb-2 text-xs font-bold" style={{ color: 'var(--app-sage)' }}>
                          <span>売上（収入）の部</span>
                          <span>金額 (円)</span>
                        </div>
                        <div className="divide-y divide-[var(--app-border)] text-sm">
                          {report.revenues.map((item) => (
                            <div key={item.account} className="py-3 flex justify-between gap-3">
                              <span className="text-[var(--app-text-secondary)] font-medium">{item.account}</span>
                              <span className="font-mono tabular-nums text-[var(--app-text)] font-bold">
                                ¥{item.amount.toLocaleString()}
                              </span>
                            </div>
                          ))}
                          {report.revenues.length === 0 && (
                            <div className="py-3 flex justify-between text-[var(--app-text-muted)]">
                              <span>売上なし</span>
                              <span className="font-mono tabular-nums">¥0</span>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-between py-2.5 px-3.5 mt-2 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] text-sm font-bold">
                          <span className="text-[var(--app-text)]">売上高合計</span>
                          <span className="font-mono tabular-nums" style={{ color: 'var(--app-sage)' }}>
                            ¥{report.totalRevenues.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between border-b border-[var(--app-border)] pb-2 text-xs font-bold" style={{ color: 'var(--app-clay)' }}>
                          <span>必要経費の部</span>
                          <span>金額 (円)</span>
                        </div>
                        <div className="divide-y divide-[var(--app-border)] text-sm max-h-[340px] overflow-y-auto pr-1">
                          {report.expenses.map((item) => (
                            <div key={item.account} className="py-3 flex justify-between gap-3">
                              <span className="text-[var(--app-text-secondary)] font-medium">{item.account}</span>
                              <span className="font-mono tabular-nums text-[var(--app-text)] font-bold">
                                ¥{item.amount.toLocaleString()}
                              </span>
                            </div>
                          ))}
                          {report.expenses.length === 0 && (
                            <div className="py-3 flex justify-between text-[var(--app-text-muted)]">
                              <span>経費計上なし</span>
                              <span className="font-mono tabular-nums">¥0</span>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-between py-2.5 px-3.5 mt-2 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] text-sm font-bold">
                          <span className="text-[var(--app-text)]">必要経費合計</span>
                          <span className="font-mono tabular-nums" style={{ color: 'var(--app-clay)' }}>
                            ¥{report.totalExpenses.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div
                        className="p-4 rounded-2xl border flex items-center justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--app-sage-bg)',
                          borderColor: 'var(--app-sage-border)',
                          color: 'var(--app-sage)',
                        }}
                      >
                        <div>
                          <span className="text-sm font-bold block">青色申告特別控除前の所得金額</span>
                          <span className="text-xs opacity-85 block mt-0.5">
                            ここから青色申告特別控除（最高65万円）を控除
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-2xl font-extrabold whitespace-nowrap">
                          ¥{report.netIncome.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* B/S (Official Blue Return Format: 資産+事業主貸 = 負債+事業主借+元入金+所得) */}
                  <div className="app-card rounded-2xl overflow-hidden">
                    <div className="bg-[var(--app-surface-subtle)] py-4 px-6 border-b border-[var(--app-border)] flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[var(--app-text)] text-base flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[var(--app-text-muted)]" />
                        <span>貸借対照表 (B/S・青色様式)</span>
                      </h3>
                      <span className="text-xs font-mono text-[var(--app-text-muted)]">期末残高</span>
                    </div>

                    <div className="p-6 flex flex-col gap-6">
                      {/* Assets + 事業主貸 */}
                      <div>
                        <div className="flex justify-between border-b border-[var(--app-border)] pb-2 text-xs font-bold" style={{ color: 'var(--app-slate)' }}>
                          <span>資産の部（事業主貸を含む）</span>
                          <span>残高 (円)</span>
                        </div>
                        <div className="divide-y divide-[var(--app-border)] text-sm">
                          {bsLeftItems.map((item) => (
                            <div key={item.account} className="py-3 flex justify-between gap-3">
                              <span className="text-[var(--app-text-secondary)] font-medium">
                                {item.account}
                                {item.tag && (
                                  <span className="text-[11px] text-[var(--app-text-muted)] ml-1.5">({item.tag})</span>
                                )}
                              </span>
                              <span className="font-mono tabular-nums text-[var(--app-text)] font-bold whitespace-nowrap">
                                ¥{item.amount.toLocaleString()}
                              </span>
                            </div>
                          ))}
                          {bsLeftItems.length === 0 && (
                            <div className="py-3 flex justify-between text-[var(--app-text-muted)]">
                              <span>資産なし</span>
                              <span className="font-mono tabular-nums">¥0</span>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-between py-2.5 px-3.5 mt-2 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] text-sm font-bold">
                          <span className="text-[var(--app-text)]">資産の部 合計</span>
                          <span className="font-mono tabular-nums text-[var(--app-text)]">
                            ¥{bsReport.bsLeftTotal.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Liabilities + 事業主借 + 元入金 + 青色申告特別控除前の所得金額 */}
                      <div>
                        <div className="flex justify-between border-b border-[var(--app-border)] pb-2 text-xs font-bold" style={{ color: 'var(--app-ochre)' }}>
                          <span>負債・資本の部</span>
                          <span>残高 (円)</span>
                        </div>
                        <div className="divide-y divide-[var(--app-border)] text-sm">
                          {bsRightItems.map((item) => (
                            <div key={item.account} className="py-3 flex justify-between gap-3">
                              <span className="text-[var(--app-text-secondary)] font-medium">
                                {item.account}
                                {item.tag && (
                                  <span className="text-[11px] text-[var(--app-text-muted)] ml-1.5">({item.tag})</span>
                                )}
                              </span>
                              <span className="font-mono tabular-nums text-[var(--app-text)] font-bold whitespace-nowrap">
                                ¥{item.amount.toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-between py-2.5 px-3.5 mt-2 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] text-sm font-bold">
                          <span className="text-[var(--app-text)]">負債・資本の部 合計</span>
                          <span className="font-mono tabular-nums text-[var(--app-text)]">
                            ¥{bsReport.bsRightTotal.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Real Balance Verification Banner */}
                      <div
                        className="p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm"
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
                        <div className="flex items-center gap-2 font-bold">
                          {bsReport.isBalanced ? (
                            <CheckCircle className="w-5 h-5 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-5 h-5 shrink-0" />
                          )}
                          <span>貸借一致検証</span>
                        </div>
                        <span className="font-mono tabular-nums font-extrabold">
                          {bsReport.isBalanced
                            ? '差額 ¥0（完全一致）'
                            : `差額 ¥${bsReport.balanceDiff.toLocaleString()}（要確認）`}
                        </span>
                      </div>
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
                className="flex flex-col gap-6"
              >
                {/* Sub-navigation */}
                <div className="app-card p-5 sm:p-6 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-bold text-[var(--app-text)] text-base sm:text-lg flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-[var(--app-text-muted)]" />
                      <span>元帳・補助簿</span>
                    </h2>
                    <p className="text-xs text-[var(--app-text-muted)] mt-1">
                      青色申告に必要な総勘定元帳・売上帳・経費帳・預金/現金出納帳を確認できます。
                    </p>
                  </div>

                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar bg-[var(--app-surface-muted)] p-1.5 rounded-xl border border-[var(--app-border)]">
                    {(
                      [
                        { id: 'general', label: '総勘定元帳', icon: BookOpen },
                        { id: 'sales', label: '売上帳', icon: TrendingUp },
                        { id: 'expense', label: '経費帳', icon: Receipt },
                        { id: 'bank', label: '預金出納帳', icon: Landmark },
                        { id: 'cash', label: '現金出納帳', icon: Wallet },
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
                          className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs border border-[var(--app-border)]'
                              : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
                          }`}
                        >
                          <SubIcon className="w-3.5 h-3.5" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* MODE 1: SALES LEDGER (売上帳 — 売上/雑収入を正しく集計) */}
                {ledgerMode === 'sales' && (
                  <div className="flex flex-col gap-5">
                    <div className="app-card p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
                          青色申告 補助簿
                        </span>
                        <h3 className="text-lg font-bold text-[var(--app-text)] mt-1">売上帳 (Sales Ledger)</h3>
                        <p className="text-xs text-[var(--app-text-muted)] mt-1">
                          売上・雑収入の発生日、決済口座、金額を時系列で集計します（売上戻し・値引も自動控除）。
                        </p>
                      </div>
                      <div className="bg-[var(--app-surface-subtle)] px-5 py-4 rounded-2xl border border-[var(--app-border)] sm:min-w-[220px] sm:text-right">
                        <span className="text-xs text-[var(--app-text-muted)] block">対象期間 累計売上</span>
                        <span
                          className="text-2xl font-mono tabular-nums font-extrabold mt-0.5 block"
                          style={{ color: 'var(--app-sage)' }}
                        >
                          ¥{salesNetTotal.toLocaleString()}
                        </span>
                        <span className="text-xs text-[var(--app-text-muted)] font-mono tabular-nums">
                          {salesEntries.length} 件の売上取引
                        </span>
                      </div>
                    </div>

                    <div className="app-card rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[540px]">
                          <thead>
                            <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-xs font-semibold">
                              <th className="py-3.5 px-5">売上日</th>
                              <th className="py-3.5 px-4">勘定科目</th>
                              <th className="py-3.5 px-4">回収・決済先</th>
                              <th className="py-3.5 px-4 text-right">金額 (円)</th>
                              <th className="py-3.5 px-5">摘要</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)] text-sm">
                            {salesEntries.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="text-center py-12 text-[var(--app-text-muted)]">
                                  対象期間の売上・雑収入仕訳はまだありません。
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
                                    <td className="py-4 px-5 font-mono tabular-nums text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                                      {row.date}
                                    </td>
                                    <td className="py-4 px-4 font-bold" style={{ color: 'var(--app-sage)' }}>
                                      {revAcc}
                                    </td>
                                    <td className="py-4 px-4 text-[var(--app-text-secondary)] font-medium">
                                      {counterAcc}
                                    </td>
                                    <td
                                      className="py-4 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap"
                                      style={{ color: amount >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                                    >
                                      {amount >= 0 ? '+' : ''}¥{amount.toLocaleString()}
                                    </td>
                                    <td className="py-4 px-5 text-[var(--app-text)]">{row.description}</td>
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
                  <div className="flex flex-col gap-5">
                    <div className="app-card p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
                          青色申告 補助簿
                        </span>
                        <h3 className="text-lg font-bold text-[var(--app-text)] mt-1">経費帳 (Expense Ledger)</h3>
                        <p className="text-xs text-[var(--app-text-muted)] mt-1">
                          すべての必要経費を時系列で集計します（返金・家事按分戻しも自動控除）。
                        </p>
                      </div>
                      <div className="bg-[var(--app-surface-subtle)] px-5 py-4 rounded-2xl border border-[var(--app-border)] sm:min-w-[220px] sm:text-right">
                        <span className="text-xs text-[var(--app-text-muted)] block">対象期間 経費合計</span>
                        <span
                          className="text-2xl font-mono tabular-nums font-extrabold mt-0.5 block"
                          style={{ color: 'var(--app-clay)' }}
                        >
                          ¥{expenseNetTotal.toLocaleString()}
                        </span>
                        <span className="text-xs text-[var(--app-text-muted)] font-mono tabular-nums">
                          {expenseEntries.length} 件の経費明細
                        </span>
                      </div>
                    </div>

                    <div className="app-card rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[540px]">
                          <thead>
                            <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-xs font-semibold">
                              <th className="py-3.5 px-5">発生日</th>
                              <th className="py-3.5 px-4">経費科目</th>
                              <th className="py-3.5 px-4">支払手段</th>
                              <th className="py-3.5 px-4 text-right">金額 (円)</th>
                              <th className="py-3.5 px-5">摘要</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)] text-sm">
                            {expenseEntries.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="text-center py-12 text-[var(--app-text-muted)]">
                                  対象期間の経費仕訳はまだありません。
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
                                    <td className="py-4 px-5 font-mono tabular-nums text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                                      {row.date}
                                    </td>
                                    <td className="py-4 px-4 whitespace-nowrap">
                                      <span
                                        className="px-2.5 py-1 rounded-lg text-xs font-bold border"
                                        style={{
                                          color: 'var(--app-clay)',
                                          backgroundColor: 'var(--app-clay-bg)',
                                          borderColor: 'var(--app-clay-border)',
                                        }}
                                      >
                                        {expAcc}
                                      </span>
                                    </td>
                                    <td className="py-4 px-4 text-[var(--app-text-secondary)] font-medium">{payAcc}</td>
                                    <td className="py-4 px-4 text-right font-mono tabular-nums font-bold text-[var(--app-text)] whitespace-nowrap">
                                      ¥{amount.toLocaleString()}
                                    </td>
                                    <td className="py-4 px-5 text-[var(--app-text)]">{row.description}</td>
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
                  <div className="flex flex-col gap-5">
                    <div className="app-card p-6 rounded-2xl space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h3 className="font-bold text-[var(--app-text)] text-base sm:text-lg">
                            {ledgerMode === 'bank'
                              ? '預金出納帳（普通預金）'
                              : ledgerMode === 'cash'
                                ? '現金出納帳（現金）'
                                : '総勘定元帳（科目別明細）'}
                          </h3>
                          <p className="text-xs text-[var(--app-text-muted)] mt-1">
                            勘定科目ごとの増減と残高推移を確認できます。
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <label htmlFor="ledger-acc-select" className="text-xs font-semibold text-[var(--app-text-muted)] whitespace-nowrap">
                            対象科目
                          </label>
                          <select
                            id="ledger-acc-select"
                            value={ledgerAccount}
                            onChange={(e) => setLedgerAccount(e.target.value)}
                            className="h-[44px] px-3.5 rounded-xl app-input text-sm font-bold desktop-compact"
                          >
                            {ACCOUNT_LIST.map((acc) => (
                              <option key={acc.name} value={acc.name}>
                                {acc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="bg-[var(--app-surface-subtle)] px-4 py-3 rounded-xl border border-[var(--app-border)] text-xs text-[var(--app-text-secondary)]">
                        <strong className="text-[var(--app-text)] mr-2">{ledgerAccount}</strong>
                        <span>{ACCOUNT_LIST.find((a) => a.name === ledgerAccount)?.description}</span>
                      </div>
                    </div>

                    <div className="app-card rounded-2xl overflow-hidden">
                      <div className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] py-3.5 px-5 flex items-center justify-between text-xs font-semibold">
                        <span className="text-[var(--app-text)]">元帳記帳明細（{ledgerAccount}）</span>
                        <span className="font-mono tabular-nums text-[var(--app-text-muted)]">
                          最終残高 ¥{(ledgerDisplayRows.length > 0 ? ledgerDisplayRows[0].balance : 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[640px]">
                          <thead>
                            <tr className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] text-[var(--app-text-muted)] text-xs font-semibold">
                              <th className="py-3.5 px-5">日付</th>
                              <th className="py-3.5 px-4">相手勘定科目</th>
                              <th className="py-3.5 px-4 text-right">借方</th>
                              <th className="py-3.5 px-4 text-right">貸方</th>
                              <th className="py-3.5 px-4 text-right">増減</th>
                              <th className="py-3.5 px-4 text-right text-[var(--app-text)]">残高</th>
                              <th className="py-3.5 px-5">摘要</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)] text-sm">
                            {ledgerDisplayRows.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="text-center py-12 text-[var(--app-text-muted)]">
                                  「{ledgerAccount}」に関する仕訳はまだありません。
                                </td>
                              </tr>
                            ) : (
                              ledgerDisplayRows.map((row) => {
                                const isDebited = row.debitAccount === ledgerAccount;
                                const counterAccount = isDebited ? row.creditAccount : row.debitAccount;
                                return (
                                  <tr key={row.id} className="hover:bg-[var(--app-surface-subtle)]">
                                    <td className="py-4 px-5 font-mono tabular-nums text-xs text-[var(--app-text-muted)] whitespace-nowrap">
                                      {row.date}
                                    </td>
                                    <td className="py-4 px-4 font-semibold text-[var(--app-text)] whitespace-nowrap">
                                      {counterAccount}
                                    </td>
                                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[var(--app-text-secondary)]">
                                      {isDebited ? `¥${row.debitAmount.toLocaleString()}` : '—'}
                                    </td>
                                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[var(--app-text-secondary)]">
                                      {!isDebited ? `¥${row.creditAmount.toLocaleString()}` : '—'}
                                    </td>
                                    <td
                                      className="py-4 px-4 text-right font-mono tabular-nums font-bold"
                                      style={{ color: row.change >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                                    >
                                      {row.change > 0 ? '+' : ''}
                                      {row.change.toLocaleString()}
                                    </td>
                                    <td className="py-4 px-4 text-right font-mono tabular-nums font-extrabold text-[var(--app-text)] bg-[var(--app-surface-subtle)]">
                                      ¥{row.balance.toLocaleString()}
                                    </td>
                                    <td className="py-4 px-5 text-[var(--app-text-secondary)] max-w-xs truncate" title={row.description}>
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
                className="flex flex-col gap-6"
              >
                <div className="rounded-2xl p-6 sm:p-7 bg-[var(--app-accent)] text-[var(--app-accent-text)] flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-md">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/12 flex items-center justify-center shrink-0">
                      <FolderArchive className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold opacity-80 block">
                        電子帳簿保存法・所得税法 法定保存期間 原則7年間
                      </span>
                      <h2 className="text-lg font-bold tracking-tight">証憑データ保管庫</h2>
                      <p className="text-xs opacity-80 max-w-2xl leading-relaxed">
                        読み込んだ領収書画像・請求書PDF・Excelファイルを一覧保管します。
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      documentFileInputRef.current?.click();
                    }}
                    className="min-h-[48px] px-5 bg-[var(--app-surface)] text-[var(--app-text)] font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 tap-scale cursor-pointer shrink-0"
                  >
                    <FileUp className="w-4 h-4" />
                    <span>書類を追加</span>
                  </button>
                </div>

                {activeDocs.length === 0 ? (
                  <div className="app-card rounded-2xl border-dashed p-12 text-center flex flex-col items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] flex items-center justify-center text-[var(--app-text-muted)]">
                      <Paperclip className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-[var(--app-text)] text-base">保管されている証憑書類はありません</h3>
                      <p className="text-sm text-[var(--app-text-muted)] mt-1">
                        領収書写真やPDFを読み込むと自動でここに保管されます。
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {activeDocs.map((doc) => (
                      <div key={doc.id} className="app-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                            style={
                              doc.fileType === 'pdf'
                                ? { backgroundColor: 'var(--app-clay-bg)', color: 'var(--app-clay)', borderColor: 'var(--app-clay-border)' }
                                : doc.fileType === 'spreadsheet'
                                  ? { backgroundColor: 'var(--app-sage-bg)', color: 'var(--app-sage)', borderColor: 'var(--app-sage-border)' }
                                  : { backgroundColor: 'var(--app-slate-bg)', color: 'var(--app-slate)', borderColor: 'var(--app-slate-border)' }
                            }
                          >
                            {doc.fileType === 'pdf' ? (
                              <FileText className="w-5 h-5" />
                            ) : doc.fileType === 'spreadsheet' ? (
                              <ExcelIcon className="w-5 h-5" />
                            ) : (
                              <Paperclip className="w-5 h-5" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between text-[11px] text-[var(--app-text-muted)]">
                              <span className="font-mono">{doc.fileSizeText}</span>
                              <span>7年保管</span>
                            </div>
                            <h4 className="font-bold text-[var(--app-text)] text-sm truncate mt-0.5" title={doc.fileName}>
                              {doc.fileName}
                            </h4>
                            <p className="text-xs text-[var(--app-text-muted)] font-mono tabular-nums mt-0.5">
                              {doc.uploadedAt}
                            </p>
                          </div>
                        </div>

                        <div className="bg-[var(--app-surface-subtle)] rounded-xl p-3.5 border border-[var(--app-border)] text-xs space-y-1">
                          <div className="flex items-center justify-between text-[var(--app-text-secondary)]">
                            <span>抽出された仕訳</span>
                            <strong className="font-mono tabular-nums text-[var(--app-text)]">
                              {doc.parsedEntriesCount} 件
                            </strong>
                          </div>
                          {doc.note && <p className="text-[var(--app-text-muted)] line-clamp-2">{doc.note}</p>}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-[var(--app-border)] gap-2">
                          {doc.fileData ? (
                            <button
                              type="button"
                              onClick={() => {
                                playFeedback('tap');
                                setPreviewDoc(doc);
                              }}
                              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] border border-[var(--app-border)] text-xs font-semibold text-[var(--app-text)] inline-flex items-center gap-1.5 tap-scale cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                              <span>プレビュー</span>
                            </button>
                          ) : (
                            <span className="text-xs text-[var(--app-text-muted)]">メタデータ保管中</span>
                          )}

                          <div className="flex items-center gap-1">
                            {doc.fileData && (
                              <a
                                href={doc.fileData}
                                download={doc.fileName}
                                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)] tap-scale"
                                aria-label="ダウンロード"
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(doc.id)}
                              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-clay)] hover:bg-[var(--app-clay-bg)] tap-scale cursor-pointer"
                              aria-label="ゴミ箱へ移動"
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

            {/* ==================== TAB 5: FULL-PAGE ENTRY WORKSPACE (Plan A Segmented 1-Task UI) ==================== */}
            {activeTab === 'ai' && (
              <motion.div
                key="tab-ai"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col gap-6"
              >
                <div className="app-card rounded-2xl p-5 sm:p-8 flex flex-col gap-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--app-border)] pb-5">
                    <div>
                      <h2 className="font-bold text-[var(--app-text)] text-lg tracking-tight">新規仕訳の作成</h2>
                      <p className="text-xs sm:text-sm text-[var(--app-text-muted)] mt-1">
                        入力方法を選んで、1つの操作に集中して記帳できます。
                      </p>
                    </div>

                    {/* Clean 3-mode segmented control (eliminates 3 stacked forms clutter) */}
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--app-surface-muted)] border border-[var(--app-border)] sm:w-[380px]">
                      {(
                        [
                          { id: 'ai', label: 'AI文章', icon: Sparkles },
                          { id: 'manual', label: '手入力', icon: Edit3 },
                          { id: 'file', label: '書類読込', icon: FileUp },
                        ] as const
                      ).map((m) => {
                        const Icon = m.icon;
                        const active = entryWorkspaceMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              playFeedback('tap');
                              setEntryWorkspaceMode(m.id);
                            }}
                            className={`min-h-[42px] px-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs border border-[var(--app-border)]'
                                : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mode 1: AI Text Entry */}
                  {entryWorkspaceMode === 'ai' && (
                    <form onSubmit={handleAiSuggest} className="flex flex-col gap-5">
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-[var(--app-text)] block">
                          取引メモを入力（日付・金額・内容を含めると高精度）
                        </label>
                        <textarea
                          placeholder="例：2026年6月18日、ファミリーマートで仕事用のコピー用紙を購入して、現金から350円を支払いました。"
                          className="w-full h-32 px-4 py-3.5 rounded-2xl app-input resize-none leading-relaxed"
                          value={prompt}
                          onChange={(e) => setPrompt(e.target.value)}
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_PROMPTS.map((sample, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              playFeedback('tap');
                              setPrompt(sample.text);
                            }}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] border border-[var(--app-border)] text-xs font-semibold text-[var(--app-text-secondary)] tap-scale cursor-pointer"
                          >
                            {sample.title}
                          </button>
                        ))}
                      </div>

                      <div>
                        <button
                          type="submit"
                          disabled={isAiLoading || !prompt.trim()}
                          className="w-full sm:w-auto sm:min-w-[260px] min-h-[50px] px-7 rounded-2xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-45 tap-scale cursor-pointer"
                        >
                          {isAiLoading ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              <span>AI解析中...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4" />
                              <span>文章から複式仕訳を作成</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Mode 2: Manual Form */}
                  {entryWorkspaceMode === 'manual' && (
                    <form onSubmit={handleFullManualSubmit} className="space-y-5 max-w-2xl">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[var(--app-text-secondary)]">取引日付</label>
                          <input
                            type="date"
                            required
                            value={manualDate}
                            onChange={(e) => setManualDate(e.target.value)}
                            className="w-full h-[48px] px-4 rounded-xl app-input font-mono tabular-nums font-semibold"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[var(--app-text-secondary)]">金額 (円)</label>
                          <input
                            type="number"
                            required
                            min="1"
                            inputMode="numeric"
                            placeholder="例: 3500"
                            value={manualDebitAmount}
                            onChange={(e) => setManualDebitAmount(e.target.value === '' ? '' : Number(e.target.value))}
                            className="w-full h-[48px] px-4 rounded-xl app-input font-mono tabular-nums text-lg font-bold"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[var(--app-text-secondary)]">借方科目</label>
                          <select
                            value={manualDebit}
                            onChange={(e) => setManualDebit(e.target.value)}
                            className="w-full h-[48px] px-3.5 rounded-xl app-input font-semibold"
                          >
                            <optgroup label="経費の部">{expenseGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                            <optgroup label="資産の部">{assetsGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                            <optgroup label="純資産">{equityGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                            <optgroup label="負債の部">{liabilitiesGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                            <optgroup label="売上・収入">{revenueGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[var(--app-text-secondary)]">貸方科目</label>
                          <select
                            value={manualCredit}
                            onChange={(e) => setManualCredit(e.target.value)}
                            className="w-full h-[48px] px-3.5 rounded-xl app-input font-semibold"
                          >
                            <optgroup label="資産の部">{assetsGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                            <optgroup label="売上・収入">{revenueGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                            <optgroup label="純資産">{equityGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                            <optgroup label="負債の部">{liabilitiesGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                            <optgroup label="経費の部">{expenseGroup.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}</optgroup>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[var(--app-text-secondary)]">摘要・メモ</label>
                        <input
                          type="text"
                          placeholder="例：文具購入、カフェ打合せ代、デザイン売上など"
                          value={manualDescription}
                          onChange={(e) => setManualDescription(e.target.value)}
                          className="w-full h-[48px] px-4 rounded-xl app-input"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--app-text-muted)] mr-1">消費税：</span>
                        {(
                          [
                            { id: 'none', label: '税込（標準）' },
                            { id: '10', label: '税抜10%（2行記帳）' },
                            { id: '8', label: '税抜8%（2行記帳）' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setManualTaxMode(opt.id)}
                            className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                              manualTaxMode === opt.id
                                ? 'bg-[var(--app-accent)] text-[var(--app-accent-text)] border-[var(--app-accent)]'
                                : 'bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)] border-[var(--app-border)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="submit"
                        className="w-full sm:w-auto sm:min-w-[240px] min-h-[50px] px-7 rounded-2xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-sm tap-scale cursor-pointer"
                      >
                        仕訳を登録する
                      </button>
                    </form>
                  )}

                  {/* Mode 3: File Upload */}
                  {entryWorkspaceMode === 'file' && (
                    <div className="space-y-3">
                      <div
                        onClick={() => {
                          playFeedback('tap');
                          documentFileInputRef.current?.click();
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          const f = e.dataTransfer.files?.[0];
                          if (f) processUploadedFile(f);
                        }}
                        className={`min-h-[240px] p-8 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center gap-3.5 cursor-pointer transition-colors ${
                          isDragging
                            ? 'border-[var(--app-accent)] bg-[var(--app-surface-muted)]'
                            : 'border-[var(--app-border-strong)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)]'
                        }`}
                      >
                        {isFileLoading ? (
                          <>
                            <RefreshCw className="w-7 h-7 text-[var(--app-accent)] animate-spin" />
                            <p className="text-sm font-bold text-[var(--app-text)]">「{parsedFileName}」をAI解析中...</p>
                          </>
                        ) : (
                          <>
                            <div className="w-14 h-14 rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)] flex items-center justify-center text-[var(--app-accent)]">
                              <FileUp className="w-6 h-6" />
                            </div>
                            <div>
                              <p className="text-base font-bold text-[var(--app-text)]">
                                クリックして選択、またはドラッグ＆ドロップ
                              </p>
                              <p className="text-xs text-[var(--app-text-muted)] mt-1">
                                請求書PDF · 領収書写真 (.png / .jpg) · Excel (.xlsx) · CSV
                              </p>
                            </div>
                          </>
                        )}
                      </div>
                      {fileParseError && (
                        <p className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--app-clay)' }}>
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{fileParseError}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* AI Loading / Result Panel */}
                {isAiLoading && (
                  <div className="app-card rounded-2xl p-8 text-center flex flex-col items-center gap-4">
                    <RefreshCw className="w-7 h-7 text-[var(--app-accent)] animate-spin" />
                    <p className="text-sm font-bold text-[var(--app-text)]">複式仕訳を解析・作成しています...</p>
                    <p className="text-xs text-[var(--app-text-secondary)] max-w-lg bg-[var(--app-surface-subtle)] border border-[var(--app-border)] px-4 py-3 rounded-xl">
                      {AI_TAX_TIPS[loadingTipIndex]}
                    </p>
                  </div>
                )}

                {aiError && !isAiLoading && (
                  <div
                    className="p-4 rounded-2xl border text-sm flex items-start gap-2.5"
                    style={{ backgroundColor: 'var(--app-clay-bg)', borderColor: 'var(--app-clay-border)', color: 'var(--app-clay)' }}
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>{aiError}</span>
                  </div>
                )}

                {aiSuggestion && !isAiLoading && (
                  <div className="app-card rounded-2xl overflow-hidden">
                    <div className="bg-[var(--app-accent)] text-[var(--app-accent-text)] px-6 py-4 flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" />
                        <span>AI仕訳提案（内容を確認・編集して登録）</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setAiSuggestion(null)}
                        className="text-xs opacity-80 hover:opacity-100 cursor-pointer"
                      >
                        破棄
                      </button>
                    </div>
                    <div className="p-6 space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[var(--app-text-muted)]">取引日付</label>
                          <input
                            type="date"
                            value={aiSuggestion.date}
                            onChange={(e) => setAiSuggestion({ ...aiSuggestion, date: e.target.value })}
                            className="w-full h-[46px] px-3.5 rounded-xl app-input font-mono tabular-nums font-semibold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[var(--app-text-muted)]">金額 (円)</label>
                          <input
                            type="number"
                            value={aiSuggestion.amount || ''}
                            onChange={(e) => setAiSuggestion({ ...aiSuggestion, amount: Number(e.target.value) || 0 })}
                            className="w-full h-[46px] px-3.5 rounded-xl app-input font-mono tabular-nums text-lg font-bold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[var(--app-text-muted)]">借方科目</label>
                          <select
                            value={aiSuggestion.debitAccount}
                            onChange={(e) => setAiSuggestion({ ...aiSuggestion, debitAccount: e.target.value })}
                            className="w-full h-[46px] px-3.5 rounded-xl app-input font-semibold"
                          >
                            {ACCOUNT_LIST.map((acc) => (
                              <option key={acc.name} value={acc.name}>
                                {acc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[var(--app-text-muted)]">貸方科目</label>
                          <select
                            value={aiSuggestion.creditAccount}
                            onChange={(e) => setAiSuggestion({ ...aiSuggestion, creditAccount: e.target.value })}
                            className="w-full h-[46px] px-3.5 rounded-xl app-input font-semibold"
                          >
                            {ACCOUNT_LIST.map((acc) => (
                              <option key={acc.name} value={acc.name}>
                                {acc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[var(--app-text-muted)]">摘要</label>
                        <input
                          type="text"
                          value={aiSuggestion.description}
                          onChange={(e) => setAiSuggestion({ ...aiSuggestion, description: e.target.value })}
                          className="w-full h-[46px] px-3.5 rounded-xl app-input"
                        />
                      </div>

                      {/* Safe Tax Options (never drops tax amount from cash/bank) */}
                      <div className="bg-[var(--app-surface-subtle)] border border-[var(--app-border)] rounded-2xl p-4 space-y-2.5">
                        <span className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                          <Percent className="w-3.5 h-3.5" style={{ color: 'var(--app-ochre)' }} />
                          <span>消費税オプション（残高ズレ防止）</span>
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const total = aiSuggestion.amount;
                              if (total <= 0) return;
                              const base = Math.floor(total / 1.1);
                              const tax = total - base;
                              const clean = aiSuggestion.description.replace(/（内消費税.*?）/g, '').trim();
                              setAiSuggestion({
                                ...aiSuggestion,
                                description: `${clean}（内消費税 ¥${tax.toLocaleString()} [10%]・税込経理）`,
                              });
                              showToast('税込金額を保ったまま内消費税(10%)メモを追記しました。', 'info');
                            }}
                            className="min-h-[38px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold text-[var(--app-text-secondary)] cursor-pointer"
                          >
                            税込メモ追記 (10%)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const total = aiSuggestion.amount;
                              const base = Math.floor(total / 1.1);
                              const tax = total - base;
                              if (base <= 0 || tax <= 0) return;
                              const clean = aiSuggestion.description.replace(/（内消費税.*?）/g, '').trim();
                              registerJournalEntry(aiSuggestion.date, aiSuggestion.debitAccount, base, aiSuggestion.creditAccount, base, `${clean}（本体額）`, aiSuggestion.explanation, true);
                              registerJournalEntry(aiSuggestion.date, '仮払消費税', tax, aiSuggestion.creditAccount, tax, `${clean}（仮払消費税 10%）`, '税抜経理の仮払消費税（流動資産）', true);
                              setAiSuggestion(null);
                              setPrompt('');
                            }}
                            className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            style={{ backgroundColor: 'var(--app-sage-bg)', borderColor: 'var(--app-sage-border)', color: 'var(--app-sage)' }}
                          >
                            <Layers className="w-3.5 h-3.5" />
                            <span>税抜10%で2行記帳（本体＋仮払消費税）</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const total = aiSuggestion.amount;
                              const base = Math.floor(total / 1.08);
                              const tax = total - base;
                              if (base <= 0 || tax <= 0) return;
                              const clean = aiSuggestion.description.replace(/（内消費税.*?）/g, '').trim();
                              registerJournalEntry(aiSuggestion.date, aiSuggestion.debitAccount, base, aiSuggestion.creditAccount, base, `${clean}（本体額）`, aiSuggestion.explanation, true);
                              registerJournalEntry(aiSuggestion.date, '仮払消費税', tax, aiSuggestion.creditAccount, tax, `${clean}（仮払消費税 8%）`, '税抜経理の仮払消費税（流動資産）', true);
                              setAiSuggestion(null);
                              setPrompt('');
                            }}
                            className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            style={{ backgroundColor: 'var(--app-ochre-bg)', borderColor: 'var(--app-ochre-border)', color: 'var(--app-ochre)' }}
                          >
                            <Layers className="w-3.5 h-3.5" />
                            <span>税抜8%で2行記帳</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            const ok = registerJournalEntry(
                              aiSuggestion.date,
                              aiSuggestion.debitAccount,
                              aiSuggestion.amount,
                              aiSuggestion.creditAccount,
                              aiSuggestion.amount,
                              aiSuggestion.description,
                              aiSuggestion.explanation,
                              true
                            );
                            if (ok) {
                              setAiSuggestion(null);
                              setPrompt('');
                            }
                          }}
                          className="flex-1 min-h-[50px] px-5 rounded-2xl bg-[var(--app-sage)] text-white font-bold text-sm inline-flex items-center justify-center gap-2 tap-scale cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>この仕訳を帳簿に登録する</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAiSuggestion(null)}
                          className="min-h-[50px] px-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-clay)] font-semibold text-sm inline-flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>破棄</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Footer (Theme-coordinated) */}
        <footer
          className="mt-auto border-t pb-28 md:pb-8 print:hidden"
          style={{
            backgroundColor: 'var(--app-footer-bg)',
            borderColor: 'var(--app-footer-border)',
            color: 'var(--app-footer-text)',
          }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-5">
            <div
              className="rounded-2xl p-4 sm:p-5 border flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              style={{ backgroundColor: 'var(--app-footer-surface)', borderColor: 'var(--app-footer-border)' }}
            >
              <div className="space-y-1">
                <span className="text-xs font-bold block">確定申告の提出先・作成窓口</span>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-footer-muted)' }}>
                  右上の設定メニューから Excel（.xlsx）・CSV・PDF・JSON バックアップをいつでも出力できます。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href="https://www.e-tax.nta.go.jp/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                  style={{ borderColor: 'var(--app-footer-border)' }}
                >
                  <span>国税庁 e-Tax</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href="https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/index.htm"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                  style={{ borderColor: 'var(--app-footer-border)' }}
                >
                  <span>確定申告書等作成コーナー</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs" style={{ color: 'var(--app-footer-muted)' }}>
              <span>© 2026 Soloa. 青色申告（最大65万円控除）・白色申告対応 複式簿記アプリ</span>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => { setLegalModalTab('terms'); setShowDisclaimerModal(true); }} className="hover:underline cursor-pointer">
                  利用規約
                </button>
                <span>/</span>
                <button type="button" onClick={() => { setLegalModalTab('disclaimer'); setShowDisclaimerModal(true); }} className="hover:underline cursor-pointer">
                  免責事項
                </button>
                <span>/</span>
                <button type="button" onClick={() => { setLegalModalTab('privacy'); setShowDisclaimerModal(true); }} className="hover:underline cursor-pointer">
                  プライバシーポリシー
                </button>
              </div>
            </div>
          </div>
        </footer>

        {/* Desktop Persistent Bottom-Right "+" Floating Button (opens QuickEntrySheet) */}
        <button
          type="button"
          onClick={() => openQuickSheet('manual')}
          className="hidden md:inline-flex fixed bottom-6 right-6 z-40 h-14 px-6 rounded-full bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-sm items-center gap-2 shadow-xl tap-scale cursor-pointer print:hidden"
          aria-label="新しい仕訳を記帳"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} />
          <span>記帳する</span>
        </button>

        {/* Mobile Bottom Navigation Bar with Persistent Center Elevated "+" Button (360px-400px thumb-optimized!) */}
        <nav
          aria-label="メインナビゲーション"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 pb-safe app-header-glass border-t print:hidden"
        >
          <div className="grid grid-cols-5 items-center h-[66px] max-w-lg mx-auto px-2">
            {/* Left 2 Tabs */}
            {(
              [
                { id: 'journal', label: '仕訳帳', icon: FileSpreadsheet },
                { id: 'report', label: '決算書', icon: BarChart3 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playFeedback('tap');
                    setActiveTab(tab.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl tap-scale cursor-pointer ${
                    isActive ? 'text-[var(--app-text)] font-bold' : 'text-[var(--app-text-muted)] font-medium'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.3 : 1.75} />
                  <span className="text-[11px] leading-none">{tab.label}</span>
                </button>
              );
            })}

            {/* Center Persistent Elevated "+" Button -> Opens Bottom-Sheet QuickEntrySheet */}
            <div className="flex justify-center -mt-5">
              <button
                type="button"
                onClick={() => openQuickSheet('manual')}
                aria-label="仕訳を記帳する"
                className="w-14 h-14 rounded-full bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] flex items-center justify-center shadow-lg border-4 border-[var(--app-bg)] tap-scale cursor-pointer"
              >
                <Plus className="w-7 h-7" strokeWidth={2.5} />
              </button>
            </div>

            {/* Right 2 Tabs */}
            {(
              [
                { id: 'ledger', label: '元帳', icon: BookOpen },
                { id: 'documents', label: '証憑', icon: FolderArchive },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playFeedback('tap');
                    setActiveTab(tab.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl tap-scale cursor-pointer ${
                    isActive ? 'text-[var(--app-text)] font-bold' : 'text-[var(--app-text-muted)] font-medium'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.3 : 1.75} />
                  <span className="text-[11px] leading-none">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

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
          samplePrompts={SAMPLE_PROMPTS}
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
                    aria-label="プレビューを閉じる"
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

const SAMPLE_PROMPTS = [
  {
    title: '消耗品購入',
    text: '2026/06/18 セブンイレブンでノートとペンを合計350円、個人の財布から自己負担で購入。',
  },
  {
    title: '売上入金',
    text: 'システム開発案件の報酬として、株式会社ABCより450,000円が事業用の普通預金口座に振り込まれました。',
  },
  {
    title: '通信費・サーバー',
    text: '2026年6月10日、クラウドサーバー費用5,500円が事業用の普通預金から引き落とされました。',
  },
  {
    title: '打ち合わせ交通費',
    text: '客先打ち合わせの往復電車賃1,180円を現金で支払いました。',
  },
];

const AI_TAX_TIPS = [
  '青色申告の65万円特別控除には「複式簿記での記帳」「貸借対照表・損益計算書の添付」「e-Taxによる電子申告」が必要です。',
  '個人のお財布から事業経費を払った場合は、貸方を「事業主借」にすると事業用現金と混ざらず正確に記帳できます。',
  '自宅兼事務所の家賃や光熱費は、年末に事業使用割合分を残し、プライベート分を「事業主貸 / 地代家賃」等で家事按分します。',
  'クレジットカードで経費を払った場合、利用日に「経費 / 未払金」、引落日に「未払金 / 普通預金」と記帳します。',
];
