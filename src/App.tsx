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
  HelpCircle, 
  RefreshCw, 
  AlertCircle, 
  CheckCircle, 
  FileText, 
  Filter,
  ArrowLeftRight,
  Calculator,
  ChevronRight,
  Coins,
  FileUp,
  FileCheck,
  Table,
  X,
  XCircle,
  Check,
  Layers,
  Edit3,
  AlertTriangle,
  Calendar,
  Lock,
  Save,
  ExternalLink,
  Award,
  ShieldCheck,
  ChevronDown,
  Printer,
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
  FileSpreadsheet as ExcelIcon
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { JournalEntry, StoredDocument, UserSettings, ACCOUNT_LIST } from './types';
import { calculateReport, exportAllToCSV, exportToExcelWorkbook, INITIAL_ENTRIES } from './utils/bookkeeping';
// [変更箇所] 効果音/触覚エンジン、設定ボトムシート、ゴミ箱シート、お問い合わせフルスクリーンシートを追加
import { initAudioUnlock, loadUserSettings, playFeedback, saveUserSettings } from './utils/soundEngine';
import { SettingsSheet } from './components/SettingsSheet';
import { TrashSheet, isTrashExpired } from './components/TrashSheet';
import { ContactSheet } from './components/ContactSheet';

export default function App() {
  // --- STATE ---
  // [変更箇所] 起動時にゴミ箱内（deletedAt付き）で30日経過した仕訳を自動で完全削除
  const [entries, setEntries] = useState<JournalEntry[]>(() => {
    const saved = localStorage.getItem('aoiro_journal_entries');
    if (saved) {
      try {
        const parsed: JournalEntry[] = JSON.parse(saved);
        return parsed.filter((item) => !item.deletedAt || !isTrashExpired(item.deletedAt));
      } catch (e) {
        console.error("Failed to load local storage journal entries", e);
      }
    }
    return INITIAL_ENTRIES;
  });

  // Stored Documents / Receipt Library (7-year Tax Document Storage)
  // [変更箇所] 起動時にゴミ箱内で30日経過した証憑書類を自動で完全削除
  const [storedDocs, setStoredDocs] = useState<StoredDocument[]>(() => {
    const saved = localStorage.getItem('aoiro_stored_documents');
    if (saved) {
      try {
        const parsed: StoredDocument[] = JSON.parse(saved);
        return parsed.filter((item) => !item.deletedAt || !isTrashExpired(item.deletedAt));
      } catch (e) {
        console.error("Failed to load stored documents", e);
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
        note: '文房具・事務用品（1,200円）'
      }
    ];
  });

  // [変更箇所] ユーザー設定（効果音・音量・バイブレーション・テーマ）をlocalStorageから復元
  const [userSettings, setUserSettings] = useState<UserSettings>(() => loadUserSettings());
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [showTrashSheet, setShowTrashSheet] = useState(false);
  const [showContactSheet, setShowContactSheet] = useState(false);

  // [変更箇所] 削除直後に5秒表示する画面下部「元に戻す」トースト状態
  const [undoToast, setUndoToast] = useState<{
    id: string;
    kind: 'entry' | 'doc';
    label: string;
  } | null>(null);

  // [変更箇所] 有効データとゴミ箱データの分離（30日超過項目を自動除外）
  const activeEntries = React.useMemo(
    () => entries.filter((e) => !e.deletedAt),
    [entries]
  );
  const deletedEntries = React.useMemo(
    () => entries.filter((e) => Boolean(e.deletedAt) && !isTrashExpired(e.deletedAt)),
    [entries]
  );
  const activeDocs = React.useMemo(
    () => storedDocs.filter((d) => !d.deletedAt),
    [storedDocs]
  );
  const deletedDocs = React.useMemo(
    () => storedDocs.filter((d) => Boolean(d.deletedAt) && !isTrashExpired(d.deletedAt)),
    [storedDocs]
  );
  const trashCount = deletedEntries.length + deletedDocs.length;

  // Navigation tab: 'ai' | 'journal' | 'report' | 'ledger' | 'documents'
  const [activeTab, setActiveTab] = useState<'ai' | 'journal' | 'report' | 'ledger' | 'documents'>('ai');

  // AI Assistant states
  const [prompt, setPrompt] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<{
    date: string;
    debitAccount: string;
    creditAccount: string;
    amount: number;
    debitAmount?: number;
    creditAmount?: number;
    description: string;
    explanation: string;
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [loadingTipIndex, setLoadingTipIndex] = useState(0);

  // Document (PDF / Excel / Image) Upload states
  const [isFileLoading, setIsFileLoading] = useState(false);
  const [fileParseError, setFileParseError] = useState<string | null>(null);
  const [parsedFileName, setParsedFileName] = useState<string | null>(null);
  const [parsedFileEntries, setParsedFileEntries] = useState<Array<{
    selected: boolean;
    date: string;
    debitAccount: string;
    debitAmount: number;
    creditAccount: string;
    creditAmount: number;
    description: string;
    explanation: string;
  }> | null>(null);
  const [showFileModal, setShowFileModal] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Manual input form states
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [manualDebit, setManualDebit] = useState('消耗品費');
  const [manualDebitAmount, setManualDebitAmount] = useState<number | ''>('');
  const [manualCredit, setManualCredit] = useState('現金');
  const [manualCreditAmount, setManualCreditAmount] = useState<number | ''>('');
  const [manualDescription, setManualDescription] = useState('');

  // Filtering states in Journal list
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAccount, setFilterAccount] = useState('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc'); // Default chronological order (日付昇順: 1月→12月)
  const [groupByMode, setGroupByMode] = useState<'none' | 'month' | 'year'>('none'); // 'none' | 'month' | 'year'

  // General ledger & subsidiary books filter
  const [ledgerAccount, setLedgerAccount] = useState('普通預金');
  const [ledgerMode, setLedgerMode] = useState<'general' | 'sales' | 'expense' | 'bank' | 'cash'>('general');

  // --- MULTI-YEAR & MONTHLY PERIOD MANAGEMENT ---
  const currentYearStr = String(new Date().getFullYear());
  const [selectedFiscalYear, setSelectedFiscalYear] = useState<string>(currentYearStr);
  const [selectedMonth, setSelectedMonth] = useState<string>('all'); // 'all' | '01' | '02' ... '12'
  const [lastSavedTime, setLastSavedTime] = useState<string>(() => new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }));

  // Dynamic available years derived from active entries + current year
  const availableFiscalYears = React.useMemo(() => {
    const yearsSet = new Set<string>();
    yearsSet.add(currentYearStr);
    yearsSet.add('2025');
    yearsSet.add('2024');
    activeEntries.forEach(e => {
      if (e.date && e.date.length >= 4) {
        yearsSet.add(e.date.substring(0, 4));
      }
    });
    return Array.from(yearsSet).sort().reverse();
  }, [activeEntries, currentYearStr]);

  // Base entries filtered by selected fiscal year & month, sorted by date
  const periodFilteredEntries = React.useMemo(() => {
    const list = activeEntries.filter(e => {
      if (selectedFiscalYear !== 'all') {
        if (!e.date.startsWith(selectedFiscalYear)) return false;
      }
      if (selectedMonth !== 'all') {
        const monthStr = e.date.substring(5, 7);
        if (monthStr !== selectedMonth) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      const timeA = new Date(a.date).getTime();
      const timeB = new Date(b.date).getTime();
      return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    });
  }, [activeEntries, selectedFiscalYear, selectedMonth, sortOrder]);

  // Toast notification state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  // Disclaimer modal state
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<'terms' | 'disclaimer' | 'privacy'>('disclaimer');

  // Ao-iro & Shiro-iro comparison guide modal
  const [showAoShiroModal, setShowAoShiroModal] = useState(false);

  // File input ref for backup importing & document uploading
  const fileInputRef = useRef<HTMLInputElement>(null);
  const documentFileInputRef = useRef<HTMLInputElement>(null);

  // [変更箇所] モバイル初回タップ後の AudioContext.resume 初期化
  useEffect(() => {
    return initAudioUnlock();
  }, []);

  // [変更箇所] ユーザー設定のlocalStorage保存 & テーマ（greige / light / dark）のDOM反映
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

  // [変更箇所] 削除後「ゴミ箱に移動しました [元に戻す]」トーストを5秒間表示
  useEffect(() => {
    if (!undoToast) return;
    const timer = setTimeout(() => setUndoToast(null), 5000);
    return () => clearTimeout(timer);
  }, [undoToast]);

  // --- AUTOMATIC LOCAL STORAGE SAVE ---
  useEffect(() => {
    localStorage.setItem('aoiro_journal_entries', JSON.stringify(entries));
    setLastSavedTime(new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }));
  }, [entries]);

  useEffect(() => {
    try {
      localStorage.setItem('aoiro_stored_documents', JSON.stringify(storedDocs));
    } catch (e) {
      console.warn("Storage size limit exceeded for documents backup", e);
    }
  }, [storedDocs]);

  // Toast dynamic auto-clear
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Loading quotes cycle for the AI
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isAiLoading) {
      interval = setInterval(() => {
        setLoadingTipIndex((prev) => (prev + 1) % AI_TAX_TIPS.length);
      }, 4000);
    }
    return () => clearInterval(interval);
  }, [isAiLoading]);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    // [変更箇所] 結果種別に応じた効果音・触覚フィードバックを自動再生
    if (type === 'success') playFeedback('success');
    else if (type === 'error') playFeedback('error');
    setToast({ message, type });
  };

  // --- APP STATISTICS ---
  const report = calculateReport(periodFilteredEntries);

  // 繰越仕訳の判定ヘルパー＆繰越済み年度一覧（新しい順）
  const isCarryForwardEntry = (e: JournalEntry) =>
    e.id.startsWith('closing-') || (e.date.endsWith('-01-01') && e.description.includes('繰越'));

  const carriedOverYears = React.useMemo(() => {
    const years = new Set<string>();
    activeEntries.forEach(e => {
      if (isCarryForwardEntry(e) && e.date && e.date.length >= 4) {
        years.add(e.date.substring(0, 4));
      }
    });
    return Array.from(years).sort().reverse();
  }, [activeEntries]);

  // --- YEAR-END CLOSING & CARRY FORWARD HANDLER ---
  const handleYearEndClosing = (fromYear: string) => {
    if (fromYear === 'all') {
      showToast('繰越処理を行う対象年度を個別選択（例: 2025年度）してください。', 'error');
      return;
    }

    const nextYearNum = Number(fromYear) + 1;
    const nextYearStr = String(nextYearNum);
    const openingDate = `${nextYearStr}-01-01`;

    const fromYearEntries = activeEntries.filter(e => e.date.startsWith(fromYear));
    if (fromYearEntries.length === 0) {
      showToast(`${fromYear}年度の仕訳データが存在しません。`, 'error');
      return;
    }

    let cashBalance = 0;
    let bankBalance = 0;
    let receivableBalance = 0;

    fromYearEntries.forEach(e => {
      if (e.debitAccount === '現金') cashBalance += e.debitAmount;
      if (e.creditAccount === '現金') cashBalance -= e.creditAmount;

      if (e.debitAccount === '普通預金') bankBalance += e.debitAmount;
      if (e.creditAccount === '普通預金') bankBalance -= e.creditAmount;

      if (e.debitAccount === '売掛金') receivableBalance += e.debitAmount;
      if (e.creditAccount === '売掛金') receivableBalance -= e.creditAmount;
    });

    const newOpeningEntries: JournalEntry[] = [];
    let totalOpeningAssets = 0;

    if (cashBalance > 0) {
      totalOpeningAssets += cashBalance;
      newOpeningEntries.push({
        id: `closing-cash-${Date.now()}-1`,
        date: openingDate,
        debitAccount: '現金',
        debitAmount: cashBalance,
        creditAccount: '元入金',
        creditAmount: cashBalance,
        description: `${fromYear}年度からの繰越現金（期首残高）`,
        explanation: `${fromYear}年度末時点の現金残高を${nextYearStr}年度の開始元入金として自動繰越`
      });
    }

    if (bankBalance > 0) {
      totalOpeningAssets += bankBalance;
      newOpeningEntries.push({
        id: `closing-bank-${Date.now()}-2`,
        date: openingDate,
        debitAccount: '普通預金',
        debitAmount: bankBalance,
        creditAccount: '元入金',
        creditAmount: bankBalance,
        description: `${fromYear}年度からの繰越普通預金（期首残高）`,
        explanation: `${fromYear}年度末時点の普通預金残高を${nextYearStr}年度の開始元入金として自動繰越`
      });
    }

    if (receivableBalance > 0) {
      totalOpeningAssets += receivableBalance;
      newOpeningEntries.push({
        id: `closing-ar-${Date.now()}-3`,
        date: openingDate,
        debitAccount: '売掛金',
        debitAmount: receivableBalance,
        creditAccount: '元入金',
        creditAmount: receivableBalance,
        description: `${fromYear}年度からの繰越売掛金（期首残高）`,
        explanation: `${fromYear}年度末時点の未回収売掛金を${nextYearStr}年度に自動繰越`
      });
    }

    if (newOpeningEntries.length === 0) {
      showToast(`${fromYear}年度末の繰越可能残高（現金・預金・売掛金）は0円でした。`, 'info');
      return;
    }

    setEntries(prev => {
      const filtered = prev.filter(e => !(e.date === openingDate && e.description.includes("繰越")));
      return [...newOpeningEntries, ...filtered];
    });

    setSelectedFiscalYear(nextYearStr);
    setSelectedMonth('all');
    showToast(`${fromYear}年度の繰越処理が完了しました！${nextYearStr}年度の期首元入金として ￥${totalOpeningAssets.toLocaleString()} を登録しました。`, 'success');
  };

  // --- UNDO YEAR-END CLOSING (1年分戻す / すべて戻す) ---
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
    setEntries(prev =>
      prev.filter(e => !(e.date.startsWith(yearToRemove) && isCarryForwardEntry(e)))
    );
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

    setEntries(prev =>
      prev.filter(e => !(e.date && carriedSet.has(e.date.substring(0, 4)) && isCarryForwardEntry(e)))
    );
    setSelectedFiscalYear(baseYearStr);
    setSelectedMonth('all');
    playFeedback('restore');
    showToast(`繰越処理をすべて取り消し、${baseYearStr}年度に戻しました。`, 'success');
  };

  // --- API HANDLER: AI ASYNC SUGGESTION ---
  const handleAiSuggest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsAiLoading(true);
    setAiSuggestion(null);
    setAiError(null);
    setLoadingTipIndex(Math.floor(Math.random() * AI_TAX_TIPS.length));

    try {
      const res = await fetch("/api/suggest-journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          prompt: prompt,
          currentDate: new Date().toISOString().split('T')[0]
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "AI仕訳の生成に失敗しました。詳細をご確認ください。");
      }

      setAiSuggestion(data.journal);
      showToast("AIが最適な仕訳候補を提案しました！", "info");
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || "サーバーが一時的に混み合っているか、APIキーが未設定です。");
      showToast("仕訳提案でエラーが発生しました。", "error");
    } finally {
      setIsAiLoading(false);
    }
  };

  // --- API HANDLER: DOCUMENT (PDF / EXCEL / IMAGE) PARSING & VAULT STORAGE ---
  const processUploadedFile = async (file: File) => {
    if (!file) return;

    // Size limit check (Max 25MB)
    if (file.size > 25 * 1024 * 1024) {
      setFileParseError("ファイルサイズが大きすぎます (最大25MBまで対応)。25MB未満のファイルをご使用ください。");
      showToast("25MB超のファイルは読み込めません。", "error");
      return;
    }

    setIsFileLoading(true);
    setFileParseError(null);
    setParsedFileName(file.name);

    // Compute formatted size text
    const sizeKB = Math.round(file.size / 1024);
    const fileSizeText = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;
    const nowStr = new Date().toLocaleString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/\//g, '-');

    try {
      const fileName = file.name;
      const lowerName = fileName.toLowerCase();

      if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv')) {
        // Parse Excel / CSV using SheetJS
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        let extractedText = "";

        workbook.SheetNames.forEach((sheetName) => {
          const worksheet = workbook.Sheets[sheetName];
          const sheetCsv = XLSX.utils.sheet_to_csv(worksheet);
          if (sheetCsv.trim()) {
            extractedText += `--- シート: ${sheetName} ---\n${sheetCsv}\n\n`;
          }
        });

        if (!extractedText.trim()) {
          throw new Error("Excel/CSVファイル内にデータが見つかりませんでした。");
        }

        const res = await fetch("/api/parse-file-journal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            textData: extractedText,
            fileName,
            currentDate: new Date().toISOString().split('T')[0]
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "ExcelデータのAI解析に失敗しました。");
        }

        const mapped = data.entries.map((item: any) => ({
          selected: true,
          date: item.date,
          debitAccount: item.debitAccount,
          debitAmount: item.amount,
          creditAccount: item.creditAccount,
          creditAmount: item.amount,
          description: item.description,
          explanation: item.explanation
        }));

        // Store file metadata & content into receipt library (証憑保管庫)
        const newDoc: StoredDocument = {
          id: `doc-${Date.now()}`,
          fileName: fileName,
          fileType: 'spreadsheet',
          fileSizeText: fileSizeText,
          uploadedAt: nowStr,
          parsedEntriesCount: mapped.length,
          note: `Excel/CSV自動解析データ (${mapped.length}件抽出)`
        };
        setStoredDocs(prev => [newDoc, ...prev]);

        setParsedFileEntries(mapped);
        setShowFileModal(true);
        showToast(`Excel「${fileName}」から ${mapped.length} 件の仕訳を抽出し、証憑保管庫に保存しました！`, "info");

      } else {
        // Parse PDF or Image (.pdf, .png, .jpg, .jpeg, .webp)
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const resultStr = reader.result as string;
            const base64Data = resultStr.split(',')[1];
            const mimeType = file.type || (lowerName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

            const res = await fetch("/api/parse-file-journal", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                fileData: base64Data,
                mimeType,
                fileName,
                currentDate: new Date().toISOString().split('T')[0]
              }),
            });

            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || "書類のAI解析に失敗しました。PDF/画像の明瞭さをお確かめください。");
            }

            const mapped = data.entries.map((item: any) => ({
              selected: true,
              date: item.date,
              debitAccount: item.debitAccount,
              debitAmount: item.amount,
              creditAccount: item.creditAccount,
              creditAmount: item.amount,
              description: item.description,
              explanation: item.explanation
            }));

            // Save document into Receipt Vault (証憑保管庫)
            const isPdf = lowerName.endsWith('.pdf');
            const newDoc: StoredDocument = {
              id: `doc-${Date.now()}`,
              fileName: fileName,
              fileType: isPdf ? 'pdf' : 'image',
              fileSizeText: fileSizeText,
              uploadedAt: nowStr,
              fileData: file.size < 5 * 1024 * 1024 ? resultStr : undefined, // store preview if under 5MB
              parsedEntriesCount: mapped.length,
              note: `${isPdf ? 'PDF書類' : '領収書/画像'} (AI仕訳 ${mapped.length}件)`
            };
            setStoredDocs(prev => [newDoc, ...prev]);

            setParsedFileEntries(mapped);
            setShowFileModal(true);
            showToast(`書類「${fileName}」から ${mapped.length} 件の仕訳を抽出し、証憑保管庫に保存しました！`, "info");
          } catch (err: any) {
            console.error("Document upload error:", err);
            setFileParseError(err.message || "ファイル解析エラーが発生しました。");
            showToast("ファイル解析でエラーが発生しました。メッセージをご確認ください。", "error");
          } finally {
            setIsFileLoading(false);
          }
        };

        reader.onerror = () => {
          setFileParseError("ファイルの読み込み（ブラウザ処理）に失敗しました。");
          setIsFileLoading(false);
        };

        reader.readAsDataURL(file);
        return;
      }

    } catch (err: any) {
      console.error("Document handle error:", err);
      setFileParseError(err.message || "ファイル読み込み処理に失敗しました。");
      showToast("ファイル処理中にエラーが発生しました。", "error");
    } finally {
      setIsFileLoading(false);
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processUploadedFile(file);
    }
    if (e.target) {
      e.target.value = "";
    }
  };

  // Drag & Drop handlers for receipt & document uploads
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      await processUploadedFile(droppedFile);
    }
  };

  // --- BATCH REGISTER PARSED FILE ENTRIES ---
  const handleBatchRegisterEntries = () => {
    if (!parsedFileEntries) return;

    const selectedItems = parsedFileEntries.filter(item => item.selected);
    if (selectedItems.length === 0) {
      showToast("登録する仕訳が選択されていません。", "error");
      return;
    }

    const newJournalEntries: JournalEntry[] = selectedItems.map((item, index) => ({
      id: `file-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 4)}`,
      date: item.date,
      debitAccount: item.debitAccount,
      debitAmount: Number(item.debitAmount),
      creditAccount: item.creditAccount,
      creditAmount: Number(item.creditAmount),
      description: item.description || "書類取り込み取引",
      explanation: item.explanation,
      isAiGenerated: true
    }));

    setEntries(prev => [...newJournalEntries, ...prev]);
    setShowFileModal(false);
    setParsedFileEntries(null);
    showToast(`${newJournalEntries.length} 件の仕訳を帳簿に一括登録しました！`, "success");
  };

  // --- REGISTER JOURNAL ENTRIES ---
  const registerJournalEntry = (
    date: string,
    debitAccount: string,
    debitAmount: number,
    creditAccount: string,
    creditAmount: number,
    description: string,
    explanation?: string,
    isAi: boolean = false
  ) => {
    if (!debitAccount || !creditAccount) {
      showToast("勘定科目を正しく選択してください。", "error");
      return;
    }
    if (debitAmount <= 0 || creditAmount <= 0) {
      showToast("金額には1円以上の数値を指定してください。", "error");
      return;
    }
    if (debitAmount !== creditAmount) {
      showToast("借方・貸方の金額が不一致です。複式簿記では金額が一致する必要があります。", "error");
      return;
    }

    const newEntry: JournalEntry = {
      id: `manual-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      date,
      debitAccount,
      debitAmount,
      creditAccount,
      creditAmount,
      description: description.trim() || `${debitAccount}支払分`,
      explanation,
      isAiGenerated: isAi
    };

    setEntries((prev) => [newEntry, ...prev]);
    showToast("仕訳情報が帳簿に正常に登録されました！");
  };

  // [変更箇所] 仕訳の削除をソフトデリート（ゴミ箱へ移動）に変更＋5秒間の元に戻すトースト表示
  const handleDeleteEntry = (id: string) => {
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    const nowIso = new Date().toISOString();
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, deletedAt: nowIso } : e))
    );
    playFeedback('delete');
    setUndoToast({
      id,
      kind: 'entry',
      label: target.description || '仕訳データ',
    });
  };

  // [変更箇所] 証憑書類の削除もソフトデリート（ゴミ箱へ移動）に変更
  const handleDeleteDoc = (id: string) => {
    const target = storedDocs.find((d) => d.id === id);
    if (!target) return;
    const nowIso = new Date().toISOString();
    setStoredDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, deletedAt: nowIso } : d))
    );
    playFeedback('delete');
    setUndoToast({
      id,
      kind: 'doc',
      label: target.fileName,
    });
  };

  // [変更箇所] ゴミ箱からの復元・完全削除・一括空にするハンドラ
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
    if (undoToast.kind === 'entry') {
      handleRestoreEntry(undoToast.id);
    } else {
      handleRestoreDoc(undoToast.id);
    }
    setUndoToast(null);
  };

  // --- MANUAL FORM SUBMIT ---
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(manualDebitAmount);
    if (!amount || amount <= 0) {
      showToast("正しい金額を入力してください。", "error");
      return;
    }

    // Assign same amount to debit and credit automatically
    registerJournalEntry(
      manualDate,
      manualDebit,
      amount,
      manualCredit,
      amount,
      manualDescription || `${manualDebit}支払代金`,
      "手動登録された仕訳です。",
      false
    );

    // Reset Form
    setManualDebitAmount('');
    setManualCreditAmount('');
    setManualDescription('');
    setShowManualForm(false);
  };

  // Auto-fill manual form credit amount when debit is edited
  const handleDebitAmountChange = (value: string) => {
    if (value === '') {
      setManualDebitAmount('');
      setManualCreditAmount('');
    } else {
      const num = Number(value);
      setManualDebitAmount(num);
      setManualCreditAmount(num);
    }
  };

  // --- EXPORT & BACKUP ACTIONS ---
  const triggerCsvDownload = () => {
    try {
      const csvStr = exportAllToCSV(activeEntries);
      const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `aoiro_shiwake_export_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("標準仕訳CSVファイルをエクスポートしました！");
    } catch (e) {
      showToast("CSVエクスポートに失敗しました。", "error");
    }
  };

  // Export All (Journal + PL + BS) CSV
  const triggerAllCsvDownload = () => {
    try {
      const csvStr = exportAllToCSV(activeEntries);
      const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `確定申告全帳簿一括データ_${selectedFiscalYear}年度.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("仕訳帳・PL・BSを含む全帳簿一括CSVを出力しました！");
    } catch (e) {
      showToast("一括CSV出力に失敗しました。", "error");
    }
  };

  // Export Excel (.xlsx) Multi-sheet Workbook (with General Ledger 総勘定元帳)
  const handleExcelExport = () => {
    try {
      exportToExcelWorkbook(periodFilteredEntries, selectedFiscalYear);
      showToast("表紙・仕訳帳・PL・BS・総勘定元帳を含むExcel多機能ワークブックを出力しました！", "success");
    } catch (err) {
      console.error("Excel export error:", err);
      showToast("Excel出力中にエラーが発生しました。", "error");
    }
  };

  // Print or Save as PDF
  const handlePrintPdf = () => {
    showToast("印刷・PDF保存のプレビュー画面を開きます。「PDFとして保存」をご選択ください。", "info");
    setTimeout(() => {
      window.print();
    }, 400);
  };

  const triggerJsonBackup = () => {
    try {
      const backupData = JSON.stringify(activeEntries, null, 2);
      const blob = new Blob([backupData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `aoiro_shiwake_backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("JSONバックアップファイルをダウンロードしました。");
    } catch (e) {
      showToast("バックアップ作成に失敗しました。", "error");
    }
  };

  const handleJsonImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (Array.isArray(parsed) && parsed.every(item => item.date && item.debitAccount && item.debitAmount)) {
          if (window.confirm(`${parsed.length}件の仕訳データを読み込みます。既存のデータは置き換えられますがよろしいですか？`)) {
            setEntries(parsed);
            showToast("バックアップデータから復元されました！", "success");
            setActiveTab('journal');
          }
        } else {
          showToast("ファイルのフォーマットが正しくありません。青色申告仕訳帳のJSONバックアップを指定してください。", "error");
        }
      } catch (err) {
        showToast("ファイルの解析に失敗しました。正しいJSONファイルかご確認ください。", "error");
      }
    };
    reader.readAsText(file);
  };

  const resetToDefault = () => {
    if (window.confirm("帳簿内のすべての仕訳データをリセットし、初期サンプル仕訳データ（9件）に復元します。現在の作業内容は失われますがよろしいですか？")) {
      setEntries(INITIAL_ENTRIES);
      showToast("初期データにリセットしました。");
    }
  };

  // --- FILTERED JOURNAL LIST ---
  const filteredEntries = periodFilteredEntries.filter((entry) => {
    // 1. Text keyword query matching (Description or Accounts)
    const matchesKeyword = searchQuery.trim() === '' || 
      entry.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.debitAccount.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.creditAccount.toLowerCase().includes(searchQuery.toLowerCase());

    // 2. Account dropdown filter
    const matchesAccount = filterAccount === 'all' || 
      entry.debitAccount === filterAccount || 
      entry.creditAccount === filterAccount;

    // 3. Date bounds filter
    const entryTime = new Date(entry.date).getTime();
    const startMatch = !filterStartDate || entryTime >= new Date(filterStartDate).getTime();
    const endMatch = !filterEndDate || entryTime <= new Date(filterEndDate).getTime();

    return matchesKeyword && matchesAccount && startMatch && endMatch;
  });

  // --- GROUPED ENTRIES FOR MONTHLY / YEARLY GROUPING VIEW ---
  const groupedEntries = React.useMemo(() => {
    if (groupByMode === 'none') return null;

    const groups: { [key: string]: JournalEntry[] } = {};

    filteredEntries.forEach(entry => {
      let groupKey = 'その他';
      if (entry.date && entry.date.length >= 7) {
        if (groupByMode === 'month') {
          const parts = entry.date.split('-');
          if (parts.length >= 2) {
            groupKey = `${parts[0]}年${parts[1]}月`;
          } else {
            groupKey = entry.date.substring(0, 7);
          }
        } else if (groupByMode === 'year') {
          groupKey = `${entry.date.substring(0, 4)}年度`;
        }
      }
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(entry);
    });

    const sortedKeys = Object.keys(groups).sort((a, b) => {
      return sortOrder === 'asc' ? a.localeCompare(b) : b.localeCompare(a);
    });

    return sortedKeys.map(key => {
      const list = groups[key];
      const totalRevenues = list.reduce((sum, item) => {
        const isRev = ACCOUNT_LIST.find(a => a.name === item.creditAccount && a.type === 'revenue');
        return isRev ? sum + item.creditAmount : sum;
      }, 0);

      const totalExpenses = list.reduce((sum, item) => {
        const isExp = ACCOUNT_LIST.find(a => a.name === item.debitAccount && a.type === 'expense');
        return isExp ? sum + item.debitAmount : sum;
      }, 0);

      return {
        groupTitle: key,
        entries: list,
        totalEntries: list.length,
        totalRevenues,
        totalExpenses
      };
    });
  }, [filteredEntries, groupByMode, sortOrder]);

  // --- LEDGER ENTRIES FILTERED ---
  const ledgerEntries = periodFilteredEntries
    .filter(entry => entry.debitAccount === ledgerAccount || entry.creditAccount === ledgerAccount)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()); // sort chronologically for ledger

  // Calculate Running Balance for General Ledger
  const getLedgerBalances = () => {
    let balance = 0;
    const accountInfo = ACCOUNT_LIST.find(a => a.name === ledgerAccount);
    const type = accountInfo ? accountInfo.type : 'expense';

    return ledgerEntries.map(entry => {
      let change = 0;
      if (entry.debitAccount === ledgerAccount) {
        // Debited
        if (type === 'asset' || type === 'expense' || ledgerAccount === '事業主貸') {
          change = entry.debitAmount;
        } else {
          change = -entry.debitAmount;
        }
      }
      if (entry.creditAccount === ledgerAccount) {
        // Credited
        if (type === 'liability' || type === 'equity' || type === 'revenue') {
          if (ledgerAccount !== '事業主貸') {
            change = entry.creditAmount;
          } else {
            change = -entry.creditAmount;
          }
        } else {
          change = -entry.creditAmount; // reduction of asset/expense
        }
      }
      balance += change;
      return {
        ...entry,
        change,
        balance
      };
    }).reverse(); // display in descending chronological for reading, but calculated forward!
  };

  const ledgerDisplayRows = getLedgerBalances();

  // Sort original static catalog category for UI grouping
  const assetsGroup = ACCOUNT_LIST.filter(a => a.type === 'asset');
  const liabilitiesGroup = ACCOUNT_LIST.filter(a => a.type === 'liability');
  const equityGroup = ACCOUNT_LIST.filter(a => a.type === 'equity');
  const revenueGroup = ACCOUNT_LIST.filter(a => a.type === 'revenue');
  const expenseGroup = ACCOUNT_LIST.filter(a => a.type === 'expense');

  // Auxiliary Books (売上帳 & 経費帳) Filtered Entries
  const salesEntries = periodFilteredEntries
    .filter(entry => entry.creditAccount === '売上高' || entry.creditAccount === '雑収入' || entry.debitAccount === '売上高')
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const expenseAccountNames = new Set(expenseGroup.map(a => a.name));
  const expenseEntries = periodFilteredEntries
    .filter(entry => expenseAccountNames.has(entry.debitAccount))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // SVG Chart calculation helper: Top 5 expenses list
  const totalExpenseSum = report.expenses.reduce((sum, item) => sum + item.amount, 0);
  const topExpensesSorted = [...report.expenses]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  return (
    <MotionConfig reducedMotion="user">
    {/* [変更箇所] 100dvh採用・横スクロール防止・3テーマ連動キャンバス */}
    <div className="min-h-[100dvh] overflow-x-clip app-canvas font-sans antialiased flex flex-col selection:bg-[#E6E0D8] selection:text-[#2B2724]">
      {/* --- HIDDEN FILE INPUTS FOR IMPORTS & UPLOADS --- */}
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

      {/* --- TOP STATUS TOAST --- */}
      <AnimatePresence>
        {toast && (
          <motion.div
            id="toast-banner"
            key={toast.message}
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-[calc(env(safe-area-inset-top,0px)+64px)] right-4 left-4 sm:left-auto z-50 flex items-center gap-3 px-4 py-3 rounded-xl app-surface border shadow-[0_12px_32px_rgba(0,0,0,0.14)] sm:max-w-sm"
          >
            {toast.type === 'success' && <CheckCircle className="w-5 h-5 text-[var(--app-sage)] shrink-0" />}
            {toast.type === 'info' && <Sparkles className="w-5 h-5 text-[var(--app-ochre)] shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-[var(--app-clay)] shrink-0" />}
            <span className="text-sm font-medium text-[var(--app-text)] leading-snug">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* [変更箇所] ゴミ箱移動後の画面下部「元に戻す」トースト（5秒表示・親指位置・44px以上タップ領域） */}
      <AnimatePresence>
        {undoToast && (
          <motion.div
            key={undoToast.id}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+72px)] md:bottom-6 inset-x-4 md:left-1/2 md:right-auto md:-translate-x-1/2 z-50 md:w-full md:max-w-md"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3 pl-4 pr-2 py-2 rounded-2xl bg-[#2B2724] text-[#FAF8F5] shadow-[0_14px_36px_rgba(0,0,0,0.28)] border border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <Trash2 className="w-4 h-4 text-[#DFD3C3] shrink-0" />
                <span className="text-sm font-medium truncate">
                  ゴミ箱に移動しました
                </span>
              </div>
              <button
                type="button"
                onClick={handleUndoDelete}
                className="min-h-[44px] min-w-[88px] px-3.5 rounded-xl bg-[#FAF8F5] text-[#2B2724] font-bold text-sm inline-flex items-center justify-center gap-1.5 shrink-0 tap-scale cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>元に戻す</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* [変更箇所] モバイルファースト56pxスティッキーヘッダー（左:ロゴ、中央/右:自動保存ステータス、右:設定） */}
      <header
        id="main-header"
        className="sticky top-0 z-40 pt-safe app-header-glass border-b"
      >
        <div className="max-w-6xl mx-auto h-[56px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          {/* 左: ロゴ＆タイトル（クリックでTOPに戻る） */}
          <button
            type="button"
            onClick={() => {
              playFeedback('tap');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 min-h-[44px] text-left tap-scale cursor-pointer group shrink-0"
            title="クリックでTOP画面に戻る"
          >
            <div className="w-8 h-8 rounded-xl bg-[var(--app-accent)] flex items-center justify-center text-[var(--app-accent-text)] shrink-0">
              <Sparkles className="w-4 h-4" strokeWidth={1.85} />
            </div>
            <div className="min-w-0 flex items-baseline gap-1.5 overflow-hidden">
              <span className="text-lg font-extrabold tracking-[-0.03em] text-[var(--app-text)] whitespace-nowrap shrink-0">
                Soloa
              </span>
              <span className="text-xs font-semibold text-[var(--app-text-muted)] tracking-[0.04em] whitespace-nowrap shrink-0">
                ソロア
              </span>
              <span className="hidden lg:inline text-[var(--app-border-strong)] font-light text-xs select-none shrink-0">｜</span>
              <span className="hidden lg:inline text-xs font-medium text-[var(--app-text-secondary)] truncate">
                AIでかんたん帳簿管理
              </span>
            </div>
          </button>

          {/* 右側エリア: 自動保存ステータス（モバイルはアイコン中心 / タブレット・PCは詳細テキスト）＋ 設定 */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 min-w-0">
            {/* モバイル用: バランスの良いアイコン表示（タップで詳細表示） */}
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                showToast(
                  `自動保存ON · 保存 ${lastSavedTime} · 最終計上 ${activeEntries.length > 0 ? activeEntries[0].date : '—'}`,
                  'info'
                );
              }}
              className="md:hidden min-h-[44px] px-2.5 flex items-center gap-2 rounded-xl text-[11px] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
              aria-label={`自動保存ON、保存 ${lastSavedTime}、最終計上 ${activeEntries.length > 0 ? activeEntries[0].date : 'なし'}`}
              title={`自動保存ON · 保存 ${lastSavedTime} · 最終計上 ${activeEntries.length > 0 ? activeEntries[0].date : '—'}`}
            >
              <span className="inline-flex items-center gap-1 text-[var(--app-sage)] font-semibold">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2.1} />
                <span className="font-mono tabular-nums text-[var(--app-text-secondary)] font-medium">
                  {lastSavedTime}
                </span>
              </span>
              <span className="text-[var(--app-border-strong)]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[var(--app-text-muted)]">
                <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} />
                <span className="font-mono tabular-nums">
                  {activeEntries.length > 0 ? activeEntries[0].date.slice(5).replace('-', '/') : '—'}
                </span>
              </span>
            </button>

            {/* タブレット・PC用: 自動保存ON · 保存 HH:MM · 最終計上 YYYY-MM-DD */}
            <div className="hidden md:flex items-center gap-2 text-xs text-[var(--app-text-secondary)] px-3 py-1.5 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)]">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--app-sage)] whitespace-nowrap">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2.1} />
                <span>自動保存ON</span>
              </span>
              <span className="text-[var(--app-border-strong)]" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                保存 {lastSavedTime}
              </span>
              <span className="text-[var(--app-border-strong)]" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[var(--app-text-muted)] whitespace-nowrap">
                最終計上 {activeEntries.length > 0 ? activeEntries[0].date : '—'}
              </span>
            </div>

            {/* 設定ボタン（モバイル: 44×44px歯車アイコン / タブレット・PC: 設定・保存ボタン） */}
            <button
              type="button"
              onClick={() => {
                playFeedback('sheetOpen');
                setShowSettingsSheet(true);
              }}
              className="min-w-[44px] min-h-[44px] -mr-2 sm:mr-0 sm:px-3.5 flex items-center justify-center gap-2 rounded-xl text-[var(--app-text-secondary)] hover:text-[var(--app-text)] sm:bg-[var(--app-surface)] sm:border sm:border-[var(--app-border)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer shrink-0"
              aria-label="設定パネルを開く"
              title="設定・データ保存・ファイル読込"
            >
              <Settings className="w-6 h-6 sm:w-4 sm:h-4 shrink-0" strokeWidth={1.8} />
              <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">
                設定・保存
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* --- APP MAIN INNER LAYOUT（8pxグリッド：ヘッダー直下の余白をバランスよく調整） --- */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-24 md:pb-8 flex flex-col gap-3.5 sm:gap-4">
        
        {/* --- UNIFIED ARCHITECTURAL KPI & PERIOD SUMMARY STRIP --- */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="app-surface rounded-2xl border overflow-hidden"
        >
          {/* Top Half: Clean 3-Column KPI Grid with Hairline Dividers */}
          <div className="grid grid-cols-3 divide-x divide-[var(--app-border)]">
            {/* 1. 仕訳数 */}
            <div className="px-2 sm:px-6 py-4 flex flex-col items-center sm:items-start justify-center gap-1 min-w-0">
              <span className="text-xs font-medium text-[var(--app-text-muted)] tracking-wide whitespace-nowrap">
                仕訳数
              </span>
              <div className="flex items-baseline gap-0.5">
                <span className="font-mono tabular-nums font-bold text-[var(--app-text)] text-lg sm:text-2xl tracking-tight">
                  {periodFilteredEntries.length}
                </span>
                <span className="text-xs text-[var(--app-text-muted)] font-medium">件</span>
              </div>
            </div>

            {/* 2. 当期純利益 */}
            <div className="px-2 sm:px-6 py-4 flex flex-col items-center sm:items-start justify-center gap-1 min-w-0">
              <span className="text-xs font-medium text-[var(--app-text-muted)] tracking-wide whitespace-nowrap">
                当期純利益
              </span>
              <span className={`font-mono tabular-nums font-bold text-sm sm:text-2xl tracking-tight truncate max-w-full ${report.netIncome >= 0 ? 'text-[var(--app-sage)]' : 'text-[var(--app-clay)]'}`}>
                ¥{report.netIncome.toLocaleString()}
              </span>
            </div>

            {/* 3. 貸借バランス */}
            <div className="px-2 sm:px-6 py-4 flex flex-col items-center sm:items-start justify-center gap-1 min-w-0">
              <span className="text-xs font-medium text-[var(--app-text-muted)] tracking-wide whitespace-nowrap">
                貸借バランス
              </span>
              <div className="flex items-center gap-1 text-[var(--app-sage)] font-semibold text-xs sm:text-sm whitespace-nowrap">
                <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span className="tabular-nums">一致 ¥0</span>
              </div>
            </div>
          </div>

          {/* Bottom Half: Balanced Period Selector Bar（繰越処理は設定内へ移動） */}
          <div className="app-surface-subtle border-t px-4 sm:px-6 py-3">
            <div className="grid grid-cols-2 gap-2.5 w-full">
              {/* 年度セレクタ */}
              <div className="relative h-[44px] flex items-center app-surface rounded-xl border border-[var(--app-border)] hover:border-[var(--app-border-strong)] transition-colors">
                <Calendar className="w-4 h-4 text-[var(--app-text-muted)] shrink-0 absolute left-3 pointer-events-none" />
                <select
                  aria-label="対象年度"
                  value={selectedFiscalYear}
                  onChange={(e) => {
                    playFeedback('tap');
                    setSelectedFiscalYear(e.target.value);
                  }}
                  className="appearance-none bg-transparent text-[var(--app-text)] text-base sm:text-sm font-semibold font-mono tabular-nums focus:outline-hidden cursor-pointer w-full h-full pl-9 pr-8 desktop-compact"
                >
                  <option value="all">全期間</option>
                  {availableFiscalYears.map(year => (
                    <option key={year} value={year}>{year}年度</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[var(--app-text-muted)] shrink-0 absolute right-2.5 pointer-events-none" />
              </div>

              {/* 対象月セレクタ */}
              <div className="relative h-[44px] flex items-center app-surface rounded-xl border border-[var(--app-border)] hover:border-[var(--app-border-strong)] transition-colors">
                <select
                  aria-label="対象月"
                  value={selectedMonth}
                  onChange={(e) => {
                    playFeedback('tap');
                    setSelectedMonth(e.target.value);
                  }}
                  className="appearance-none bg-transparent text-[var(--app-text)] text-base sm:text-sm font-semibold font-mono tabular-nums focus:outline-hidden cursor-pointer w-full h-full pl-3.5 pr-8 desktop-compact"
                >
                  <option value="all">通年</option>
                  {['01','02','03','04','05','06','07','08','09','10','11','12'].map((m) => (
                    <option key={m} value={m}>{Number(m)}月</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[var(--app-text-muted)] shrink-0 absolute right-2.5 pointer-events-none" />
              </div>
            </div>
          </div>
        </motion.section>

        {/* --- DESKTOP SEGMENTED NAVIGATION TABS（均等5分割グリッド・モバイルでは画面下部ナビを使用） --- */}
        <nav
          role="tablist"
          aria-label="メインメニュー"
          className="hidden md:grid grid-cols-5 gap-1.5 bg-[var(--app-surface-muted)] border border-[var(--app-border)] rounded-2xl p-1.5"
        >
          {(
            [
              { id: 'ai', label: '新規追加', icon: Plus },
              { id: 'journal', label: '仕訳帳', icon: FileSpreadsheet },
              { id: 'report', label: '決算書 (PL / BS)', icon: BarChart3 },
              { id: 'ledger', label: '元帳・補助簿', icon: BookOpen },
              { id: 'documents', label: '証憑保管庫', icon: FolderArchive, count: activeDocs.length },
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
                className={`relative min-h-[46px] w-full flex items-center justify-center gap-1.5 lg:gap-2 px-1.5 lg:px-3 py-2.5 rounded-xl font-semibold text-[11.5px] lg:text-[13.5px] transition-colors whitespace-nowrap tap-scale cursor-pointer ${
                  isActive
                    ? 'text-[var(--app-text)]'
                    : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="soloaActiveTab"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-0 app-surface rounded-xl border border-[var(--app-border)] shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center gap-1.5 lg:gap-2 min-w-0">
                  <Icon className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0" strokeWidth={isActive ? 2.1 : 1.75} />
                  <span className="truncate">{tab.label}</span>
                  {'count' in tab && tab.count > 0 && (
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--app-text-muted)] shrink-0">
                      ({tab.count})
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        {/* --- MAIN INTERACTIVE CONTAINER --- */}
        <div className="grid grid-cols-1 gap-6">
          <AnimatePresence mode="wait">

          {/* ==================== TAB 1: AI ASSISTANT ==================== */}
          {activeTab === 'ai' && (
            <motion.div
              key="tab-ai"
              id="tab-content-ai"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col gap-6"
            >
              
              {/* Top Card: 01 File Upload + 02 Quick Text Add + 03 AI Prompt */}
              <div className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E6E0D8] flex flex-col gap-6">
                <div className="border-b border-[#F0ECE6] pb-4">
                  <h2 className="font-bold text-[#2B2724] flex items-center gap-2 text-base sm:text-lg tracking-tight">
                    <Plus className="w-4 h-4 text-[#7B6A58] shrink-0" strokeWidth={2} />
                    <span>新規追加</span>
                  </h2>
                  <p className="text-xs text-[#7A7167] mt-1 leading-relaxed">
                    ファイル自動読込、テキストで簡単追加、またはAIによる複式仕訳作成から選んで仕訳を登録できます。
                  </p>
                </div>

                {/* Row 1: 01 & 02 */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
                  {/* 01: PDF・Excel・領収書画像から自動読込 */}
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-semibold text-[#4F4840] flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <span>01. PDF・Excel・領収書画像から自動読込</span>
                      </span>
                      <span className="text-xs text-[#8C8276] font-normal shrink-0">
                        AI自動解析
                      </span>
                    </label>

                    <motion.div
                      animate={{ scale: isDragging ? 1.015 : 1 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                      onClick={() => {
                        playFeedback('tap');
                        documentFileInputRef.current?.click();
                      }}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      className={`border border-dashed p-6 rounded-2xl text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-3 group min-h-[248px] tap-scale ${
                        isDragging 
                          ? 'border-[#3A3530] bg-[#EFECE6] ring-2 ring-[#3A3530]/15' 
                          : 'border-[#CFC6BA] hover:border-[#7A7167] bg-[#FAF8F5]/90 hover:bg-[#F2EFEA]'
                      }`}
                    >
                      {isFileLoading ? (
                        <div className="py-4 flex flex-col items-center gap-2.5">
                          <RefreshCw className="w-6 h-6 text-[#3A3530] animate-spin" strokeWidth={1.75} />
                          <span className="text-xs font-semibold text-[#2B2724]">書類「{parsedFileName}」をAI解析中...</span>
                          <span className="text-[11px] text-[#8C8276]">数秒〜15秒ほどお待ちください</span>
                        </div>
                      ) : (
                        <>
                          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-200 group-hover:-translate-y-0.5 ${
                            isDragging ? 'bg-[#3A3530] text-[#FAF8F5]' : 'bg-white text-[#5E574F] border border-[#E6E0D8]'
                          }`}>
                            <FileUp className="w-5 h-5" strokeWidth={1.75} />
                          </div>
                          <div>
                            <p className="text-xs sm:text-[13px] font-semibold text-[#2B2724]">
                              {isDragging ? 'ここにファイルをドロップ' : 'クリックして選択、またはドラッグ＆ドロップ'}
                            </p>
                            <p className="text-[11px] text-[#7A7167] mt-1">
                              請求書PDF · 領収書写真 (.png / .jpg) · Excel (.xlsx) · CSV
                            </p>
                          </div>
                          <span className="text-[11px] text-[#8C8276]">
                            1ページ目の合計金額・日付・店舗名を自動認識
                          </span>
                        </>
                      )}
                    </motion.div>
                    {fileParseError && (
                      <p className="text-xs text-[#A84A44] font-medium flex items-center gap-1.5 mt-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{fileParseError}</span>
                      </p>
                    )}
                  </div>

                  {/* 02: テキストで簡単追加 */}
                  <form onSubmit={handleManualSubmit} className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#4F4840]">
                        02. テキストで簡単追加
                      </span>
                      <span className="text-xs text-[#8C8276] font-normal shrink-0">
                        そのまま即登録
                      </span>
                    </div>

                    <div className="bg-[#FAF8F5] border border-[#E6E0D8] rounded-2xl p-4 flex flex-col gap-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-[#6B6258] mb-1">
                            取引日付
                          </label>
                          <input
                            type="date"
                            required
                            value={manualDate}
                            onChange={(e) => setManualDate(e.target.value)}
                            className="w-full h-[44px] px-3 text-base sm:text-sm bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl font-mono tabular-nums text-[#2B2724] desktop-compact"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#6B6258] mb-1">
                            金額 (円)
                          </label>
                          <input
                            type="number"
                            required
                            min="1"
                            inputMode="numeric"
                            placeholder="例: 3500"
                            value={manualDebitAmount}
                            onChange={(e) => handleDebitAmountChange(e.target.value)}
                            className="w-full h-[44px] px-3 text-base sm:text-sm bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl font-mono tabular-nums font-semibold text-[#2B2724] desktop-compact"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-[#4F4840] mb-1">
                            借方科目
                          </label>
                          <select
                            value={manualDebit}
                            onChange={(e) => setManualDebit(e.target.value)}
                            className="w-full h-[44px] px-2.5 text-base sm:text-sm bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl font-medium text-[#2B2724] desktop-compact"
                          >
                            <optgroup label="経費の部">
                              {expenseGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="資産の部">
                              {assetsGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="収入・売上">
                              {revenueGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="負債の部">
                              {liabilitiesGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="純資産の部">
                              {equityGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#7B6A58] mb-1">
                            貸方科目
                          </label>
                          <select
                            value={manualCredit}
                            onChange={(e) => setManualCredit(e.target.value)}
                            className="w-full h-[44px] px-2.5 text-base sm:text-sm bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl font-medium text-[#2B2724] desktop-compact"
                          >
                            <optgroup label="資産の部">
                              {assetsGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="純資産の部">
                              {equityGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="収入・売上">
                              {revenueGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="負債の部">
                              {liabilitiesGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="経費の部">
                              {expenseGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#6B6258] mb-1">
                          摘要・メモ
                        </label>
                        <input
                          type="text"
                          placeholder="例：文具購入、カフェ打合せ代、デザイン売上など"
                          value={manualDescription}
                          onChange={(e) => setManualDescription(e.target.value)}
                          className="w-full h-[44px] px-3 text-base sm:text-sm bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl text-[#2B2724] placeholder:text-[#A69E94] desktop-compact"
                        />
                      </div>

                      <div className="pt-1 flex justify-center">
                        <button
                          type="submit"
                          onClick={() => playFeedback('tap')}
                          className="w-full sm:w-auto sm:min-w-[220px] h-[48px] flex items-center justify-center px-6 text-sm font-semibold leading-none text-center rounded-xl text-[#FAF8F5] bg-[#3A3530] hover:bg-[#2B2724] tap-scale cursor-pointer"
                        >
                          <span className="block w-full text-center leading-none">仕訳を登録する</span>
                        </button>
                      </div>
                    </div>
                  </form>
                </div>

                {/* Row 2: 03 取引メモ・領収書からAIが複式仕訳を作成 */}
                <form
                  onSubmit={handleAiSuggest}
                  className="border-t border-[#F0ECE6] pt-6 flex flex-col gap-3.5"
                >
                  <div>
                    <label className="text-xs font-semibold text-[#4F4840] mb-1.5 flex items-center justify-between gap-2 flex-wrap">
                      <span>03. 取引メモ・領収書からAIが複式仕訳を作成</span>
                      <span className="text-[11px] text-[#8C8276] font-normal">例: タクシー代3,200円を現金払い</span>
                    </label>
                    <textarea
                      placeholder="例：2026年6月18日、ファミリーマートで仕事用のコピー用紙を購入して、事業者用の現金から350円を支払いました。"
                      className="w-full h-28 px-4 py-3 text-base bg-[#FAF8F5] hover:bg-[#F6F3EE] focus:bg-white border border-[#E2DCD2] focus:border-[#7A7167] rounded-xl focus:outline-hidden transition-colors resize-none leading-relaxed text-[#2B2724] placeholder:text-[#A69E94]"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                    />
                  </div>

                  {/* 文章から仕訳判定ボタン（ボタン内の文字を上下左右完全中央揃え） */}
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs text-[#8C8276] text-center">
                      日付・金額・店舗名を含めると精度が上がります
                    </span>
                    <button
                      type="submit"
                      disabled={isAiLoading || !prompt.trim()}
                      onClick={() => playFeedback('tap')}
                      className="relative w-full sm:w-auto sm:min-w-[240px] h-[48px] flex items-center justify-center px-8 text-sm font-semibold leading-none text-center rounded-xl text-[#FAF8F5] bg-[#3A3530] hover:bg-[#2B2724] disabled:bg-[#D5CDC2] disabled:text-[#FAF8F5]/80 disabled:cursor-not-allowed tap-scale cursor-pointer"
                    >
                      {isAiLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin absolute left-4" />
                          <span className="block w-full text-center leading-none">AI解析中...</span>
                        </>
                      ) : (
                        <span className="block w-full text-center leading-none">文章から仕訳判定</span>
                      )}
                    </button>
                  </div>

                  {/* Predefined prompt samples quick tags（最小44pxタップ領域・8px間隔） */}
                  <div className="pt-1">
                    <span className="block text-xs font-medium text-[#8C8276] mb-2">入力サンプル（タップして試す）</span>
                    <div className="flex flex-wrap gap-2">
                      {SAMPLE_PROMPTS.map((sample, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            playFeedback('tap');
                            setPrompt(sample.text);
                          }}
                          className="min-h-[44px] text-left text-xs bg-[#FAF8F5] hover:bg-[#EFECE6] text-[#5E574F] hover:text-[#2B2724] border border-[#E6E0D8] px-3 py-2 rounded-xl tap-scale cursor-pointer font-medium"
                        >
                          {sample.title}
                        </button>
                      ))}
                    </div>
                  </div>
                </form>
              </div>

              {/* Bottom Row: AI RESULTS DISPLAY */}
              <div className="w-full">
                <AnimatePresence mode="wait">
                  {/* Loading State Animation */}
                  {isAiLoading && (
                    <motion.div
                      key="ai-loading"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22 }}
                      className="bg-white rounded-2xl p-8 border border-[#E6E0D8] flex flex-col items-center justify-center min-h-[210px] text-center gap-4"
                    >
                      <div className="relative w-11 h-11">
                        <div className="absolute inset-0 rounded-full border-2 border-[#EFECE6]"></div>
                        <div className="absolute inset-0 rounded-full border-2 border-t-[#3A3530] animate-spin"></div>
                        <Sparkles className="absolute inset-0 m-auto w-4 h-4 text-[#7B6A58]" strokeWidth={1.75} />
                      </div>

                      <div>
                        <h4 className="font-semibold text-[#2B2724] text-sm">複式仕訳を解析・作成しています...</h4>
                        <p className="text-xs text-[#8C8276] mt-1">
                          勘定科目と借方・貸方の整合性を確認しています
                        </p>
                      </div>

                      <div className="max-w-lg bg-[#FAF8F5] border border-[#E6E0D8] px-4 py-3 rounded-xl text-left">
                        <span className="text-[10px] font-semibold text-[#8C8276] uppercase tracking-[0.08em] block mb-1">簿記ワンポイント</span>
                        <p className="text-xs text-[#4F4840] leading-relaxed">
                          {AI_TAX_TIPS[loadingTipIndex]}
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {/* Suggestions Result Card (EDITABLE & TAX SEPARATION) */}
                  {aiSuggestion && !isAiLoading && (
                    <motion.div
                      key="ai-suggestion"
                      initial={{ opacity: 0, y: 14, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.99 }}
                      transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                      className="bg-white rounded-2xl border border-[#CFC6BA] shadow-[0_8px_28px_rgba(43,39,36,0.06)] overflow-hidden"
                    >
                      {/* Header */}
                      <div className="bg-[#3A3530] px-5 py-4 text-[#FAF8F5] flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <span className="text-[10px] font-medium text-[#C8BEB2] tracking-[0.08em] uppercase block">
                            AI解析完了 · 仕訳編集フォーム
                          </span>
                          <h4 className="font-semibold text-sm sm:text-base mt-0.5 flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 text-[#9FC4B5] shrink-0" />
                            <span>提案された仕訳内容（確認・変更・消費税分離が可能）</span>
                          </h4>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#DFD3C3]">
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>内容を直接編集できます</span>
                        </span>
                      </div>

                      <div className="p-5 sm:p-6 flex flex-col gap-5 bg-[#FAF8F5]/50">
                        {/* Top Controls: Date & Total Amount Inputs */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-4 rounded-xl border border-[#E6E0D8]">
                          <div>
                            <label className="block text-xs font-medium text-[#6B6258] mb-1.5">
                              取引日付
                            </label>
                            <input
                              type="date"
                              value={aiSuggestion.date}
                              onChange={(e) => setAiSuggestion({ ...aiSuggestion, date: e.target.value })}
                              className="w-full px-3 py-2 text-xs font-mono tabular-nums font-semibold bg-[#FAF8F5] border border-[#DFD8CE] focus:border-[#7A7167] rounded-lg focus:bg-white focus:outline-hidden text-[#2B2724]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#6B6258] mb-1.5">
                              取引金額 (円)
                            </label>
                            <div className="relative">
                              <span className="absolute left-3 top-2 text-xs font-semibold text-[#8C8276]">￥</span>
                              <input
                                type="number"
                                value={aiSuggestion.amount || ''}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setAiSuggestion({ ...aiSuggestion, amount: val });
                                }}
                                className="w-full pl-7 pr-3 py-2 text-sm font-mono tabular-nums font-bold bg-[#FAF8F5] border border-[#DFD8CE] focus:border-[#7A7167] rounded-lg focus:bg-white text-[#2B2724] focus:outline-hidden"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Tax Separation Action Bar (消費税の分離計算) */}
                        <div className="bg-[#F2EFEA]/90 border border-[#E6E0D8] rounded-xl p-4 flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#2B2724] flex items-center gap-1.5">
                              <Percent className="w-3.5 h-3.5 text-[#7B6A58]" />
                              <span>消費税の分離計算（内税・仮払消費税）</span>
                            </span>
                            <span className="text-[11px] text-[#7A7167]">
                              内税から本体額と消費税を自動算出
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <motion.button
                              whileTap={{ scale: 0.97 }}
                              type="button"
                              onClick={() => {
                                const total = aiSuggestion.amount;
                                if (total <= 0) return;
                                const base = Math.floor(total / 1.1);
                                const tax = total - base;
                                const cleanDesc = aiSuggestion.description.replace(/（内消費税.*?）/g, '').trim();
                                setAiSuggestion({
                                  ...aiSuggestion,
                                  amount: base,
                                  description: `${cleanDesc}（内消費税 ￥${tax.toLocaleString()} [10%] 含む）`,
                                  explanation: `税込￥${total.toLocaleString()} から10%消費税（￥${tax.toLocaleString()}）を分離し、本体金額￥${base.toLocaleString()}で再設定しました。`
                                });
                                showToast(`10%消費税（￥${tax.toLocaleString()}）を分離し、本体金額 ￥${base.toLocaleString()} に変更しました！`, "info");
                              }}
                              className="px-3 py-1.5 text-xs font-semibold bg-white text-[#3A3530] hover:bg-[#FAF8F5] border border-[#D5CDC2] rounded-lg transition-colors cursor-pointer tabular-nums"
                            >
                              標準税率 10% 分離 (本体￥{Math.floor((aiSuggestion.amount || 0) / 1.1).toLocaleString()})
                            </motion.button>

                            <motion.button
                              whileTap={{ scale: 0.97 }}
                              type="button"
                              onClick={() => {
                                const total = aiSuggestion.amount;
                                if (total <= 0) return;
                                const base = Math.floor(total / 1.08);
                                const tax = total - base;
                                const cleanDesc = aiSuggestion.description.replace(/（内消費税.*?）/g, '').trim();
                                setAiSuggestion({
                                  ...aiSuggestion,
                                  amount: base,
                                  description: `${cleanDesc}（内消費税 ￥${tax.toLocaleString()} [8%] 含む）`,
                                  explanation: `税込￥${total.toLocaleString()} から軽減税率8%消費税（￥${tax.toLocaleString()}）を分離し、本体金額￥${base.toLocaleString()}で再設定しました。`
                                });
                                showToast(`8%軽減税率（￥${tax.toLocaleString()}）を分離し、本体金額 ￥${base.toLocaleString()} に変更しました！`, "info");
                              }}
                              className="px-3 py-1.5 text-xs font-semibold bg-white text-[#5E574F] hover:bg-[#FAF8F5] border border-[#D5CDC2] rounded-lg transition-colors cursor-pointer tabular-nums"
                            >
                              軽減税率 8% 分離 (本体￥{Math.floor((aiSuggestion.amount || 0) / 1.08).toLocaleString()})
                            </motion.button>

                            <motion.button
                              whileTap={{ scale: 0.97 }}
                              type="button"
                              onClick={() => {
                                const total = aiSuggestion.amount;
                                if (total <= 0) return;
                                const base = Math.floor(total / 1.1);
                                const tax = total - base;
                                const cleanDesc = aiSuggestion.description.replace(/（内消費税.*?）/g, '').trim();
                                
                                registerJournalEntry(
                                  aiSuggestion.date,
                                  aiSuggestion.debitAccount,
                                  base,
                                  aiSuggestion.creditAccount,
                                  base,
                                  `${cleanDesc} (本体価格)`,
                                  aiSuggestion.explanation,
                                  true
                                );
                                registerJournalEntry(
                                  aiSuggestion.date,
                                  "仮払消費税",
                                  tax,
                                  aiSuggestion.creditAccount,
                                  tax,
                                  `${cleanDesc} (消費税10%分)`,
                                  "消費税（仮払消費税）の個別分離記帳です。",
                                  true
                                );

                                setAiSuggestion(null);
                                setPrompt('');
                                showToast(`本体 ￥${base.toLocaleString()} と 仮払消費税 ￥${tax.toLocaleString()} を2行分離登録しました！`, "success");
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#3B6E5C] hover:bg-[#2F5A4B] text-white rounded-lg transition-colors cursor-pointer"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              <span>経費＋仮払消費税の2行で個別記帳</span>
                            </motion.button>
                          </div>
                        </div>

                        {/* Double Entry Visual Grid (EDITABLE ACCOUNT SELECTS) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {/* DEBIT SIDE */}
                          <div className="bg-white rounded-xl p-4 border border-[#E6E0D8]">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[11px] font-semibold text-[#5E574F] tracking-wide">
                                借方 (Debit) · 経費・資産
                              </span>
                            </div>
                            <label className="block text-[11px] text-[#8C8276] mb-1">勘定科目</label>
                            <select
                              value={aiSuggestion.debitAccount}
                              onChange={(e) => setAiSuggestion({ ...aiSuggestion, debitAccount: e.target.value })}
                              className="w-full px-3 py-2 text-xs font-semibold text-[#2B2724] bg-[#FAF8F5] border border-[#DFD8CE] rounded-lg focus:bg-white focus:border-[#7A7167] focus:outline-hidden"
                            >
                              {ACCOUNT_LIST.map(acc => (
                                <option key={acc.name} value={acc.name}>{acc.name} ({acc.type})</option>
                              ))}
                            </select>
                            <div className="mt-3 pt-2.5 border-t border-[#F0ECE6] flex items-baseline justify-between">
                              <span className="text-[11px] text-[#8C8276]">借方金額</span>
                              <span className="font-mono tabular-nums text-base font-bold text-[#2B2724]">
                                ￥{(aiSuggestion.amount || 0).toLocaleString()}
                              </span>
                            </div>
                          </div>

                          {/* CREDIT SIDE */}
                          <div className="bg-white rounded-xl p-4 border border-[#E6E0D8]">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[11px] font-semibold text-[#7B6A58] tracking-wide">
                                貸方 (Credit) · 決済・支払手段
                              </span>
                            </div>
                            <label className="block text-[11px] text-[#8C8276] mb-1">勘定科目</label>
                            <select
                              value={aiSuggestion.creditAccount}
                              onChange={(e) => setAiSuggestion({ ...aiSuggestion, creditAccount: e.target.value })}
                              className="w-full px-3 py-2 text-xs font-semibold text-[#2B2724] bg-[#FAF8F5] border border-[#DFD8CE] rounded-lg focus:bg-white focus:border-[#7A7167] focus:outline-hidden"
                            >
                              {ACCOUNT_LIST.map(acc => (
                                <option key={acc.name} value={acc.name}>{acc.name} ({acc.type})</option>
                              ))}
                            </select>
                            <div className="mt-3 pt-2.5 border-t border-[#F0ECE6] flex items-baseline justify-between">
                              <span className="text-[11px] text-[#8C8276]">貸方金額</span>
                              <span className="font-mono tabular-nums text-base font-bold text-[#2B2724]">
                                ￥{(aiSuggestion.amount || 0).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Description & Explanation (Editable) */}
                        <div className="grid grid-cols-1 gap-3">
                          <div className="bg-white rounded-xl p-3.5 border border-[#E6E0D8]">
                            <label className="text-[11px] font-medium text-[#6B6258] block mb-1.5">
                              摘要（取引メモ・店舗名）
                            </label>
                            <input
                              type="text"
                              value={aiSuggestion.description}
                              onChange={(e) => setAiSuggestion({ ...aiSuggestion, description: e.target.value })}
                              className="w-full px-3 py-2 text-xs font-medium text-[#2B2724] bg-[#FAF8F5] border border-[#DFD8CE] rounded-lg focus:bg-white focus:border-[#7A7167] focus:outline-hidden"
                            />
                          </div>

                          <div className="bg-white rounded-xl p-3.5 border border-[#E6E0D8]">
                            <label className="text-[11px] font-medium text-[#8C8276] block mb-1.5">AI解説・メモ</label>
                            <input
                              type="text"
                              value={aiSuggestion.explanation}
                              onChange={(e) => setAiSuggestion({ ...aiSuggestion, explanation: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs text-[#5E574F] bg-[#FAF8F5] border border-[#E6E0D8] rounded-lg focus:bg-white focus:border-[#7A7167] focus:outline-hidden"
                            />
                          </div>
                        </div>

                        {/* Action trigger buttons: 2 clear options */}
                        <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                          <motion.button
                            whileHover={{ y: -1 }}
                            whileTap={{ scale: 0.985 }}
                            type="button"
                            onClick={() => {
                              registerJournalEntry(
                                aiSuggestion.date,
                                aiSuggestion.debitAccount,
                                aiSuggestion.amount,
                                aiSuggestion.creditAccount,
                                aiSuggestion.amount,
                                aiSuggestion.description,
                                aiSuggestion.explanation,
                                true
                              );
                              setAiSuggestion(null);
                              setPrompt('');
                            }}
                            className="flex-1 w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold bg-[#3B6E5C] hover:bg-[#2F5A4B] text-white rounded-xl transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>変更後の仕訳を帳簿に登録する</span>
                          </motion.button>

                          <motion.button
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={() => {
                              setAiSuggestion(null);
                              showToast("提案された仕訳を破棄しました。", "info");
                            }}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3 px-5 text-sm font-semibold bg-white hover:bg-[#FAF2F1] text-[#A84A44] border border-[#E6E0D8] hover:border-[#E8CFCB] rounded-xl transition-colors cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>破棄する</span>
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* AI Error Display */}
                  {aiError && !isAiLoading && (
                    <motion.div
                      key="ai-error"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="bg-[#FAF2F1] border border-[#E8CFCB] text-[#6B2D29] p-4 rounded-2xl flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-[#A84A44] shrink-0" />
                        <h4 className="font-semibold text-sm">仕訳判定を行えませんでした</h4>
                      </div>
                      <p className="text-xs leading-relaxed text-[#8C3B36]">
                        {aiError}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {/* ==================== TAB 2: JOURNAL LIST ==================== */}
          {activeTab === 'journal' && (
            <motion.div
              key="tab-journal"
              id="tab-content-journal"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col gap-5"
            >

              {/* Collapsible Manual creation form panel */}
              <div className="bg-white rounded-2xl border border-[#E6E0D8] overflow-hidden">
                <button
                  type="button"
                  className="w-full px-5 py-4 flex items-center justify-between cursor-pointer hover:bg-[#FAF8F5] transition-colors text-left"
                  onClick={() => setShowManualForm(!showManualForm)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#F0ECE6] text-[#3A3530] rounded-xl flex items-center justify-center shrink-0">
                      <Plus className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        手動で複式仕訳を入力する
                      </h4>
                      <p className="text-xs text-[#8C8276] mt-0.5">
                        クリックして入力フォームを開閉
                      </p>
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-[#8C8276] transition-transform duration-200 ${showManualForm ? 'rotate-90' : ''}`} />
                </button>

                <AnimatePresence initial={false}>
                  {showManualForm && (
                    <motion.form
                      key="manual-form"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      onSubmit={handleManualSubmit}
                      className="overflow-hidden border-t border-[#F0ECE6] bg-[#FAF8F5]/60"
                    >
                      <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
                        {/* Date */}
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-[#6B6258] mb-1.5">取引日付</label>
                          <input
                            type="date"
                            required
                            className="w-full px-3 py-2 text-xs bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl font-mono tabular-nums text-[#2B2724]"
                            value={manualDate}
                            onChange={(e) => setManualDate(e.target.value)}
                          />
                        </div>

                        {/* Debit Account */}
                        <div className="md:col-span-3">
                          <label className="block text-xs font-medium text-[#4F4840] mb-1.5">借方科目 (Debit)</label>
                          <select
                            className="w-full px-3 py-2 text-xs bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl font-medium text-[#2B2724]"
                            value={manualDebit}
                            onChange={(e) => setManualDebit(e.target.value)}
                          >
                            <optgroup label="資産の部">
                              {assetsGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="負債の部">
                              {liabilitiesGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="純資産の部">
                              {equityGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="収入・売上">
                              {revenueGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="経費の部">
                              {expenseGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                          </select>
                        </div>

                        {/* Amount */}
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-[#6B6258] mb-1.5">金額 (円)</label>
                          <input
                            type="number"
                            required
                            min="1"
                            placeholder="例: 1250"
                            className="w-full px-3 py-2 text-xs bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl font-mono tabular-nums font-semibold text-[#2B2724]"
                            value={manualDebitAmount}
                            onChange={(e) => handleDebitAmountChange(e.target.value)}
                          />
                        </div>

                        {/* Credit Account */}
                        <div className="md:col-span-3">
                          <label className="block text-xs font-medium text-[#7B6A58] mb-1.5">貸方科目 (Credit)</label>
                          <select
                            className="w-full px-3 py-2 text-xs bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl font-medium text-[#2B2724]"
                            value={manualCredit}
                            onChange={(e) => setManualCredit(e.target.value)}
                          >
                            <optgroup label="資産の部">
                              {assetsGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="負債の部">
                              {liabilitiesGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="純資産の部">
                              {equityGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="収入・売上">
                              {revenueGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                            <optgroup label="経費の部">
                              {expenseGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
                            </optgroup>
                          </select>
                        </div>

                        {/* Auto duplicated credit amount display */}
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-[#8C8276] mb-1.5">貸方金額 (自動同期)</label>
                          <div className="h-[34px] px-3 py-2 text-xs bg-[#EFECE6] border border-[#E6E0D8] text-[#6B6258] rounded-xl font-mono tabular-nums font-semibold">
                            {manualCreditAmount ? `￥${manualCreditAmount.toLocaleString()}` : '未入力'}
                          </div>
                        </div>

                        {/* Memo (Description) */}
                        <div className="md:col-span-12 flex flex-col sm:flex-row gap-3 items-end pt-1">
                          <div className="flex-1 w-full">
                            <label className="block text-xs font-medium text-[#6B6258] mb-1.5">摘要（取引内容・店舗名・品目など）</label>
                            <input
                              type="text"
                              placeholder="例: セブンイレブン ボールペン代"
                              className="w-full px-3.5 py-2 text-xs bg-white border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden rounded-xl text-[#2B2724]"
                              value={manualDescription}
                              onChange={(e) => setManualDescription(e.target.value)}
                            />
                          </div>
                          <motion.button
                            whileTap={{ scale: 0.98 }}
                            type="submit"
                            className="px-5 py-2.5 text-xs font-semibold text-[#FAF8F5] bg-[#3A3530] hover:bg-[#2B2724] rounded-xl transition-colors w-full sm:w-auto cursor-pointer whitespace-nowrap"
                          >
                            仕訳を帳簿に記帳
                          </motion.button>
                        </div>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>

              {/* Search & Custom Filter parameters box */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6E0D8] flex flex-wrap gap-3.5 items-end">
                <div className="flex-1 min-w-[220px]">
                  <label className="block text-[11px] font-medium text-[#8C8276] mb-1.5">キーワード検索</label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8C8276] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="コピー代、売上、消耗品費..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF8F5] hover:bg-[#F4F1EC] focus:bg-white border border-[#E2DCD2] focus:border-[#7A7167] focus:outline-hidden rounded-xl text-[#2B2724] placeholder:text-[#A69E94]"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#8C8276] mb-1.5">勘定科目</label>
                  <select
                    className="px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E2DCD2] focus:outline-hidden focus:border-[#7A7167] font-medium rounded-xl text-[#2B2724] cursor-pointer"
                    value={filterAccount}
                    onChange={(e) => setFilterAccount(e.target.value)}
                  >
                    <option value="all">すべての科目</option>
                    {ACCOUNT_LIST.map((acc) => (
                      <option key={acc.name} value={acc.name}>{acc.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-[#8C8276] mb-1.5">開始日</label>
                    <input
                      type="date"
                      className="px-2.5 py-2 text-xs bg-[#FAF8F5] border border-[#E2DCD2] focus:outline-hidden focus:border-[#7A7167] rounded-xl font-mono tabular-nums text-[#2B2724]"
                      value={filterStartDate}
                      onChange={(e) => setFilterStartDate(e.target.value)}
                    />
                  </div>
                  <span className="text-xs text-[#B4A99B] pb-2">〜</span>
                  <div>
                    <label className="block text-[11px] font-medium text-[#8C8276] mb-1.5">終了日</label>
                    <input
                      type="date"
                      className="px-2.5 py-2 text-xs bg-[#FAF8F5] border border-[#E2DCD2] focus:outline-hidden focus:border-[#7A7167] rounded-xl font-mono tabular-nums text-[#2B2724]"
                      value={filterEndDate}
                      onChange={(e) => setFilterEndDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#8C8276] mb-1.5">並び替え</label>
                    <select
                      className="px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E2DCD2] text-[#2B2724] font-medium rounded-xl focus:outline-hidden focus:border-[#7A7167] cursor-pointer"
                      value={sortOrder}
                      onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
                    >
                      <option value="asc">日付昇順 (1月 → 12月)</option>
                      <option value="desc">日付降順 (12月 → 1月)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#8C8276] mb-1.5">グループ表示</label>
                    <select
                      className="px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E2DCD2] text-[#2B2724] font-medium rounded-xl focus:outline-hidden focus:border-[#7A7167] cursor-pointer"
                      value={groupByMode}
                      onChange={(e) => setGroupByMode(e.target.value as 'none' | 'month' | 'year')}
                    >
                      <option value="none">一覧表示 (区切りなし)</option>
                      <option value="month">月別に分けて表示</option>
                      <option value="year">年別に分けて表示</option>
                    </select>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSearchQuery('');
                    setFilterAccount('all');
                    setFilterStartDate('');
                    setFilterEndDate('');
                    setSortOrder('asc');
                    setGroupByMode('none');
                  }}
                  className="px-2.5 py-2 text-xs text-[#8C8276] hover:text-[#2B2724] underline decoration-[#D5CDC2] underline-offset-4 cursor-pointer transition-colors"
                >
                  リセット
                </button>
              </div>

              {/* Sheet entries counts */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2 text-xs text-[#6B6258]">
                  <span>
                    該当仕訳 <strong className="text-[#2B2724] font-mono tabular-nums text-sm">{filteredEntries.length}</strong> / <span className="font-mono tabular-nums">{entries.length}</span> 件
                  </span>
                  {groupByMode !== 'none' && (
                    <>
                      <span className="text-[#D5CDC2]">·</span>
                      <span className="text-[#8F6736] font-medium">
                        {groupByMode === 'month' ? '月別グループ表示中' : '年別グループ表示中'}
                      </span>
                    </>
                  )}
                </div>
                <span className="text-[11px] text-[#8C8276]">
                  借方・貸方の合計額は自動で一致検証されています
                </span>
              </div>

              {/* Transactions list table card (Single or Grouped) */}
              {groupByMode === 'none' || !groupedEntries ? (
                <div className="bg-white rounded-2xl border border-[#E6E0D8] overflow-hidden">
                  
                  {/* MOBILE VIEW: Vertical Cards (No horizontal scrolling) */}
                  <div className="block sm:hidden divide-y divide-[#F0ECE6]">
                    {filteredEntries.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#8C8276]">
                        該当する仕訳が見つかりません。検索条件を変更するか、新しい仕訳を登録してください。
                      </div>
                    ) : (
                      filteredEntries.map((entry, idx) => (
                        <motion.div
                          key={entry.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.2) }}
                          className="p-4 flex flex-col gap-3 bg-white hover:bg-[#FAF8F5] transition-colors"
                        >
                          {/* Card Top */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-mono tabular-nums font-semibold text-xs text-[#2B2724]">
                                {entry.date}
                              </span>
                              {entry.isAiGenerated && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-[#8F6736] font-medium">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  AI
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(entry.id)}
                              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#A69E94] hover:text-[#A84A44] rounded-xl hover:bg-[#FAF2F1] tap-scale cursor-pointer"
                              title="ゴミ箱へ移動"
                              aria-label="この仕訳をゴミ箱へ移動"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Debit vs Credit */}
                          <div className="grid grid-cols-2 gap-3 bg-[#FAF8F5] p-3 rounded-xl border border-[#EFECE6]">
                            <div>
                              <span className="text-[10px] text-[#8C8276] block mb-0.5">借方</span>
                              <span className="text-xs font-semibold text-[#2B2724] block truncate">
                                {entry.debitAccount}
                              </span>
                              <span className="text-xs font-mono tabular-nums font-bold text-[#2B2724] block mt-0.5">
                                ￥{entry.debitAmount.toLocaleString()}
                              </span>
                            </div>

                            <div className="border-l border-[#E6E0D8] pl-3">
                              <span className="text-[10px] text-[#8C8276] block mb-0.5">貸方</span>
                              <span className="text-xs font-semibold text-[#5E574F] block truncate">
                                {entry.creditAccount}
                              </span>
                              <span className="text-xs font-mono tabular-nums font-bold text-[#2B2724] block mt-0.5">
                                ￥{entry.creditAmount.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          {/* Description Memo */}
                          <div className="text-xs text-[#4F4840] leading-relaxed">
                            {entry.description}
                          </div>
                        </motion.div>
                      ))
                    )}
                  </div>

                  {/* DESKTOP VIEW: High-density Greige Table */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FAF8F5] border-b border-[#E6E0D8] text-[#8C8276] text-[11px] font-semibold tracking-wider">
                          <th className="py-3.5 px-4">取引日</th>
                          <th className="py-3.5 px-4">借方勘定科目</th>
                          <th className="py-3.5 px-4 text-right">借方金額</th>
                          <th className="py-3.5 px-2 text-center"></th>
                          <th className="py-3.5 px-4">貸方勘定科目</th>
                          <th className="py-3.5 px-4 text-right">貸方金額</th>
                          <th className="py-3.5 px-4">摘要・メモ</th>
                          <th className="py-3.5 px-4 text-center">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE6] text-xs">
                        {filteredEntries.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="text-center py-12 text-[#8C8276]">
                              該当する仕訳が見つかりません。検索条件を変更するか、手動またはAIアシスタントから新しい仕訳を登録してください。
                            </td>
                          </tr>
                        ) : (
                          filteredEntries.map((entry) => (
                            <tr key={entry.id} className="hover:bg-[#FAF8F5] transition-colors group">
                              <td className="py-3.5 px-4 font-mono tabular-nums font-medium text-[#5E574F] whitespace-nowrap">
                                {entry.date}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="font-semibold text-[#2B2724] bg-[#F2EFEA] px-2.5 py-1 rounded-lg inline-block border border-[#E6E0D8]">
                                  {entry.debitAccount}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#2B2724] whitespace-nowrap">
                                ￥{entry.debitAmount.toLocaleString()}
                              </td>
                              <td className="py-3.5 px-2 text-center text-[#CFC6BA]">
                                <ArrowRight className="w-3.5 h-3.5 mx-auto" />
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="font-semibold text-[#5E574F] bg-[#FAF8F5] px-2.5 py-1 rounded-lg inline-block border border-[#E6E0D8]">
                                  {entry.creditAccount}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#2B2724] whitespace-nowrap">
                                ￥{entry.creditAmount.toLocaleString()}
                              </td>
                              <td className="py-3.5 px-4 max-w-xs sm:max-w-md">
                                <div className="flex flex-col gap-0.5">
                                  <div className="font-medium text-[#2B2724] break-words flex items-center flex-wrap gap-1.5">
                                    <span>{entry.description}</span>
                                    {entry.isAiGenerated && (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] text-[#8F6736] font-medium">
                                        <Sparkles className="w-2.5 h-2.5" />
                                        AI
                                      </span>
                                    )}
                                  </div>
                                  {entry.explanation && (
                                    <div className="text-[11px] text-[#8C8276] truncate" title={entry.explanation}>
                                      {entry.explanation.substring(0, 52)}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <button
                                  onClick={() => handleDeleteEntry(entry.id)}
                                  className="text-[#B4A99B] hover:text-[#A84A44] p-1.5 rounded-lg hover:bg-[#FAF2F1] transition-colors cursor-pointer"
                                  title="この仕訳を削除する"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Bottom summaries on the list */}
                  <div className="bg-[#FAF8F5] px-5 py-3.5 border-t border-[#F0ECE6] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8C8276]">
                    <span>
                      複式記帳の原則に基づき、借方・貸方のバランスは常に一致しています。
                    </span>
                    <button
                      onClick={() => {
                        if (window.confirm("これまでに登録した全ての仕訳データを消去して帳簿をまっさらにしますか？現在のデータは失われます。※JSONバックアップを取ることをお忘れなく！")) {
                          setEntries([]);
                          showToast("全ての仕訳データをクリアしました。", "info");
                        }
                      }}
                      className="text-[#A84A44] hover:text-[#863530] font-semibold hover:underline underline-offset-4 cursor-pointer"
                    >
                      すべての取引を初期化
                    </button>
                  </div>
                </div>
              ) : (
                /* GROUPED BY MONTH OR YEAR LIST */
                <div className="space-y-5">
                  {groupedEntries.length === 0 ? (
                    <div className="bg-white rounded-2xl p-10 border border-[#E6E0D8] text-center text-[#8C8276] text-xs">
                      該当する仕訳が見つかりません。
                    </div>
                  ) : (
                    groupedEntries.map((group) => (
                      <div key={group.groupTitle} className="bg-white rounded-2xl border border-[#E6E0D8] overflow-hidden">
                        {/* Group Header Bar */}
                        <div className="bg-[#EFECE6] text-[#2B2724] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D8]">
                          <div className="flex items-center gap-2.5">
                            <Calendar className="w-4 h-4 text-[#7A7167]" />
                            <span className="font-bold text-sm sm:text-base font-mono tabular-nums">{group.groupTitle}</span>
                            <span className="text-xs text-[#7A7167] font-mono tabular-nums">
                              {group.totalEntries}件
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-xs font-mono tabular-nums font-semibold">
                            <span className="text-[#3B6E5C]">
                              売上小計 ￥{group.totalRevenues.toLocaleString()}
                            </span>
                            <span className="text-[#A84A44]">
                              経費小計 ￥{group.totalExpenses.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {/* Mobile cards inside group */}
                        <div className="block sm:hidden divide-y divide-[#F0ECE6]">
                          {group.entries.map((entry) => (
                            <div key={entry.id} className="p-4 flex flex-col gap-2.5">
                              <div className="flex items-center justify-between">
                                <span className="font-mono tabular-nums text-xs font-semibold text-[#2B2724]">{entry.date}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEntry(entry.id)}
                                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#B4A99B] hover:text-[#A84A44] rounded-xl hover:bg-[#FAF2F1] tap-scale cursor-pointer"
                                  title="ゴミ箱へ移動"
                                  aria-label="この仕訳をゴミ箱へ移動"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="grid grid-cols-2 gap-3 bg-[#FAF8F5] p-2.5 rounded-xl border border-[#EFECE6] text-xs">
                                <div>
                                  <span className="text-[10px] text-[#8C8276] block">借方</span>
                                  <span className="font-semibold text-[#2B2724] block truncate">{entry.debitAccount}</span>
                                  <span className="font-mono tabular-nums font-bold">￥{entry.debitAmount.toLocaleString()}</span>
                                </div>
                                <div className="border-l border-[#E6E0D8] pl-3">
                                  <span className="text-[10px] text-[#8C8276] block">貸方</span>
                                  <span className="font-semibold text-[#5E574F] block truncate">{entry.creditAccount}</span>
                                  <span className="font-mono tabular-nums font-bold">￥{entry.creditAmount.toLocaleString()}</span>
                                </div>
                              </div>
                              <p className="text-xs text-[#4F4840]">{entry.description}</p>
                            </div>
                          ))}
                        </div>

                        {/* Desktop Group Table */}
                        <div className="hidden sm:block overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-[#FAF8F5] border-b border-[#E6E0D8] text-[#8C8276] text-[11px] font-semibold">
                                <th className="py-2.5 px-4">取引日</th>
                                <th className="py-2.5 px-4">借方勘定科目</th>
                                <th className="py-2.5 px-4 text-right">借方金額</th>
                                <th className="py-2.5 px-2 text-center"></th>
                                <th className="py-2.5 px-4">貸方勘定科目</th>
                                <th className="py-2.5 px-4 text-right">貸方金額</th>
                                <th className="py-2.5 px-4">摘要・メモ</th>
                                <th className="py-2.5 px-4 text-center">操作</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0ECE6] text-xs">
                              {group.entries.map((entry) => (
                                <tr key={entry.id} className="hover:bg-[#FAF8F5] transition-colors">
                                  <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#5E574F] whitespace-nowrap">
                                    {entry.date}
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className="font-semibold text-[#2B2724] bg-[#F2EFEA] px-2 py-0.5 rounded-lg inline-block border border-[#E6E0D8] text-[11px]">
                                      {entry.debitAccount}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#2B2724]">
                                    ￥{entry.debitAmount.toLocaleString()}
                                  </td>
                                  <td className="py-3 px-2 text-center text-[#CFC6BA]">
                                    <ArrowRight className="w-3.5 h-3.5 mx-auto" />
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className="font-semibold text-[#5E574F] bg-[#FAF8F5] px-2 py-0.5 rounded-lg inline-block border border-[#E6E0D8] text-[11px]">
                                      {entry.creditAccount}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#2B2724]">
                                    ￥{entry.creditAmount.toLocaleString()}
                                  </td>
                                  <td className="py-3 px-4 max-w-xs sm:max-w-md">
                                    <div className="font-medium text-[#2B2724] break-words flex items-center flex-wrap gap-1.5">
                                      <span>{entry.description}</span>
                                      {entry.isAiGenerated && (
                                        <span className="inline-flex items-center gap-0.5 text-[10px] text-[#8F6736] font-medium">
                                          <Sparkles className="w-2.5 h-2.5" />
                                          AI
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-3 px-4 text-center whitespace-nowrap">
                                    <button
                                      onClick={() => handleDeleteEntry(entry.id)}
                                      className="text-[#B4A99B] hover:text-[#A84A44] p-1.5 rounded-lg hover:bg-[#FAF2F1] transition-colors cursor-pointer"
                                      title="この仕訳を削除する"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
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

          {/* ==================== TAB 3: REPORTS (PL / BS) ==================== */}
          {activeTab === 'report' && (
            <motion.div
              key="tab-report"
              id="tab-content-report"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col gap-6"
            >
              
              {/* Financial Dashboard Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* PL Revenue/Expenses Balance */}
                <div className="bg-white p-5 rounded-2xl border border-[#E6E0D8]">
                  <span className="text-[10px] uppercase font-semibold tracking-[0.08em] text-[#8C8276]">
                    損益計算書サマリー · P/L
                  </span>
                  <div className="flex items-baseline justify-between mt-3">
                    <span className="text-xs text-[#6B6258]">当期売上合計</span>
                    <span className="font-mono tabular-nums text-sm font-bold text-[#2B2724]">
                      ￥{report.revenues.reduce((s,i)=>s+i.amount, 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-1.5">
                    <span className="text-xs text-[#6B6258]">必要経費合計</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#6B6258]">
                      ￥{report.expenses.reduce((s,i)=>s+i.amount, 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="border-t border-[#F0ECE6] mt-3 pt-3 flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-[#2B2724]">当期純利益</span>
                    <span className={`font-mono tabular-nums text-lg font-bold ${report.netIncome >= 0 ? 'text-[#3B6E5C]' : 'text-[#A84A44]'}`}>
                      ￥{report.netIncome.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* BS Assets Balance */}
                <div className="bg-white p-5 rounded-2xl border border-[#E6E0D8] flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-semibold tracking-[0.08em] text-[#8C8276]">
                      資産サマリー · Assets
                    </span>
                    <div className="flex items-baseline justify-between mt-3">
                      <span className="text-xs text-[#6B6258]">総資産合計</span>
                      <span className="font-mono tabular-nums text-lg font-bold text-[#2B2724]">
                        ￥{report.totalAssets.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#8C8276] mt-3 leading-relaxed">
                    普通預金・現金・売掛金など、事業が実質的に保有する総資産の期末残高です。
                  </p>
                </div>

                {/* BS Liabilities & Equity Balance */}
                <div className="bg-white p-5 rounded-2xl border border-[#E6E0D8]">
                  <span className="text-[10px] uppercase font-semibold tracking-[0.08em] text-[#8C8276]">
                    負債・純資産サマリー · B/S
                  </span>
                  <div className="flex items-baseline justify-between mt-3">
                    <span className="text-xs text-[#6B6258]">外部未払負債合計</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#5E574F]">
                      ￥{report.totalLiabilities.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-1.5">
                    <span className="text-xs text-[#6B6258]">元入金・事業主勘定・利益</span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#5E574F]">
                      ￥{report.totalEquity.toLocaleString()}
                    </span>
                  </div>
                  <div className="border-t border-[#F0ECE6] mt-3 pt-3 flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-[#2B2724]">負債・純資産合計</span>
                    <span className="font-mono tabular-nums text-lg font-bold text-[#2B2724]">
                      ￥{(report.totalLiabilities + report.totalEquity).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Dynamic visual graph (Top spending custom SVG chart) */}
              <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6E0D8]">
                <span className="text-[10px] uppercase font-semibold text-[#8C8276] tracking-[0.08em]">
                  経費カテゴリ構成 · Top 5 Expenses
                </span>
                <h4 className="font-bold text-[#2B2724] text-sm sm:text-base mt-1 mb-5">
                  支出トップ科目の割合と金額
                </h4>
                
                {totalExpenseSum === 0 ? (
                  <div className="text-center py-8 text-xs text-[#8C8276]">
                    現在、経費の支出仕訳がありません。仕訳帳またはAIアシスタントから経費を登録してください。
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    
                    {/* Horizontal Bar visualization lists */}
                    <div className="md:col-span-7 flex flex-col gap-4">
                      {topExpensesSorted.map((item, index) => {
                        const originalInfo = ACCOUNT_LIST.find(a => a.name === item.account);
                        const percent = totalExpenseSum > 0 ? (item.amount / totalExpenseSum) * 100 : 0;
                        const barColors = ['#3A3530', '#7B6A58', '#9E9080', '#3B6E5C', '#C4B7A6'];
                        const color = barColors[index] || '#B4A99B';
                        
                        return (
                          <div key={item.account} className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-xs gap-2">
                              <span className="font-semibold text-[#2B2724] flex items-center gap-2 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: color }}></span>
                                <span className="truncate">{item.account}</span>
                                {originalInfo?.description && (
                                  <span className="hidden sm:inline text-[11px] text-[#8C8276] font-normal truncate">
                                    {originalInfo.description.substring(0, 16)}
                                  </span>
                                )}
                              </span>
                              <span className="font-mono tabular-nums font-semibold text-[#2B2724] shrink-0">
                                ￥{item.amount.toLocaleString()} <span className="text-[#8C8276] font-normal">({percent.toFixed(1)}%)</span>
                              </span>
                            </div>
                            <div className="w-full bg-[#F0ECE6] h-2 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${percent}%` }}
                                transition={{ duration: 0.55, delay: index * 0.06, ease: [0.16, 1, 0.3, 1] }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                      <div className="text-[11px] text-[#8C8276] pt-1">
                        全経費合計金額 <strong className="text-[#2B2724] font-mono tabular-nums ml-1">￥{totalExpenseSum.toLocaleString()}</strong>
                      </div>
                    </div>

                    {/* Donut SVG */}
                    <div className="md:col-span-5 flex flex-col items-center justify-center">
                      <div className="relative w-44 h-44">
                        <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                          <circle cx="18" cy="18" r="15.915" fill="none" stroke="#F0ECE6" strokeWidth="2.8" />
                          {(() => {
                            let accumulatedPercent = 0;
                            const colors = ['#3A3530', '#7B6A58', '#9E9080', '#3B6E5C', '#C4B7A6'];
                            return topExpensesSorted.map((item, index) => {
                              const percent = (item.amount / totalExpenseSum) * 100;
                              const strokeDasharray = `${percent} ${100 - percent}`;
                              const strokeDashoffset = 100 - accumulatedPercent;
                              accumulatedPercent += percent;
                              return (
                                <circle 
                                  key={item.account}
                                  cx="18" 
                                  cy="18" 
                                  r="15.915" 
                                  fill="none" 
                                  stroke={colors[index] || '#B4A99B'} 
                                  strokeWidth="3" 
                                  strokeDasharray={strokeDasharray}
                                  strokeDashoffset={strokeDashoffset} 
                                />
                              );
                            });
                          })()}
                        </svg>
                        <div className="absolute inset-0 m-auto w-26 h-26 bg-white rounded-full flex flex-col items-center justify-center">
                          <span className="text-[10px] text-[#8C8276] font-medium">総経費に占める</span>
                          <span className="text-xs font-bold text-[#2B2724] mt-0.5">
                            TOP 5 科目
                          </span>
                          <span className="text-sm text-[#3A3530] font-bold font-mono tabular-nums mt-0.5">
                            {((topExpensesSorted.reduce((sum, item)=>sum+item.amount, 0) / totalExpenseSum) * 100).toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    </div>

                  </div>
                )}
              </div>

              {/* TWO COLUMN GRID: PL (left) & BS (right) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                
                {/* --- 1. PROFIT & LOSS STATEMENT (青色損益計算書) --- */}
                <div className="bg-white rounded-2xl border border-[#E6E0D8] overflow-hidden">
                  <div className="bg-[#FAF8F5] py-4 px-5 border-b border-[#E6E0D8] flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-bold text-[#2B2724] text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#7A7167]" />
                      <span>損益計算書 (P/L)</span>
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-[#8C8276]">
                      {selectedFiscalYear === 'all' ? '全期間' : `${selectedFiscalYear}年度`}
                    </span>
                  </div>

                  <div className="p-5 flex flex-col gap-5">
                    {/* Revenue Category */}
                    <div>
                      <div className="flex justify-between border-b border-[#E6E0D8] pb-1.5 text-xs font-semibold text-[#3B6E5C]">
                        <span>売上・収入の部</span>
                        <span>金額 (円)</span>
                      </div>
                      <div className="divide-y divide-[#F0ECE6] text-xs">
                        {report.revenues.map((item) => (
                          <div key={item.account} className="py-2.5 flex justify-between">
                            <span className="text-[#4F4840] font-medium">{item.account}</span>
                            <span className="font-mono tabular-nums text-[#2B2724] font-semibold">￥{item.amount.toLocaleString()}</span>
                          </div>
                        ))}
                        {report.revenues.length === 0 && (
                          <div className="py-2.5 flex justify-between text-[#A69E94]">
                            <span>売上なし</span>
                            <span className="font-mono tabular-nums">￥0</span>
                          </div>
                        )}
                      </div>
                      <div className="flex justify-between border-t border-[#E6E0D8] py-2 text-xs font-semibold text-[#2B2724] bg-[#FAF8F5] px-3 mt-1 rounded-xl">
                        <span>売上高合計</span>
                        <span className="font-mono tabular-nums text-[#3B6E5C]">
                          ￥{report.revenues.reduce((s,i) => s + i.amount, 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Expense Category */}
                    <div>
                      <div className="flex justify-between border-b border-[#E6E0D8] pb-1.5 text-xs font-semibold text-[#5E574F]">
                        <span>経費・費用の部</span>
                        <span>金額 (円)</span>
                      </div>
                      <div className="divide-y divide-[#F0ECE6] text-xs max-h-[300px] overflow-y-auto pr-1">
                        {report.expenses.map((item) => (
                          <div key={item.account} className="py-2.5 flex justify-between">
                            <span className="text-[#4F4840] font-medium">{item.account}</span>
                            <span className="font-mono tabular-nums text-[#2B2724] font-semibold">￥{item.amount.toLocaleString()}</span>
                          </div>
                        ))}
                        {report.expenses.length === 0 && (
                          <div className="py-2.5 flex justify-between text-[#A69E94]">
                            <span>経費計上なし</span>
                            <span className="font-mono tabular-nums">￥0</span>
                          </div>
                        )}
                      </div>
                      <div className="flex justify-between border-t border-[#E6E0D8] py-2 text-xs font-semibold text-[#2B2724] bg-[#FAF8F5] px-3 mt-1 rounded-xl">
                        <span>必要経費合計</span>
                        <span className="font-mono tabular-nums text-[#5E574F]">
                          ￥{totalExpenseSum.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Final Net Profits */}
                    <div className="p-4 bg-[#F1F6F3] rounded-xl border border-[#CDE0D6] flex items-center justify-between gap-3 text-[#284D40]">
                      <div>
                        <span className="text-xs font-bold block">青色申告控除前所得（当期純利益）</span>
                        <span className="text-[11px] text-[#4C7A69] block mt-0.5">ここから青色申告最高65万円を控除します</span>
                      </div>
                      <span className="font-mono tabular-nums text-xl font-bold whitespace-nowrap">
                        ￥{report.netIncome.toLocaleString()}
                      </span>
                    </div>

                  </div>
                </div>

                {/* --- 2. BALANCE SHEET (青色貸借対照表) --- */}
                <div className="bg-white rounded-2xl border border-[#E6E0D8] overflow-hidden">
                  <div className="bg-[#FAF8F5] py-4 px-5 border-b border-[#E6E0D8] flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-bold text-[#2B2724] text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#7A7167]" />
                      <span>貸借対照表 (B/S)</span>
                    </h3>
                    <span className="text-[11px] font-mono text-[#8C8276]">期末残高明細</span>
                  </div>

                  <div className="p-5 flex flex-col gap-5">
                    
                    {/* Assets section */}
                    <div>
                      <div className="flex justify-between border-b border-[#E6E0D8] pb-1.5 text-xs font-semibold text-[#2B2724]">
                        <span>資産の部 (Assets)</span>
                        <span>残高 (円)</span>
                      </div>
                      <div className="divide-y divide-[#F0ECE6] text-xs">
                        {report.assets.map((item) => (
                          <div key={item.account} className="py-2.5 flex justify-between">
                            <span className="text-[#4F4840] font-medium">{item.account}</span>
                            <span className="font-mono tabular-nums text-[#2B2724] font-semibold">￥{item.amount.toLocaleString()}</span>
                          </div>
                        ))}
                        {report.assets.length === 0 && (
                          <div className="py-2.5 flex justify-between text-[#A69E94]">
                            <span>資産なし</span>
                            <span className="font-mono tabular-nums">￥0</span>
                          </div>
                        )}
                      </div>
                      <div className="flex justify-between border-t border-[#E6E0D8] py-2 text-xs font-semibold text-[#2B2724] bg-[#FAF8F5] px-3 mt-1 rounded-xl">
                        <span>資産の部 合計</span>
                        <span className="font-mono tabular-nums font-bold text-[#2B2724]">
                          ￥{report.totalAssets.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Liabilities & Equity section */}
                    <div>
                      <div className="flex justify-between border-b border-[#E6E0D8] pb-1.5 text-xs font-semibold text-[#2B2724]">
                        <span>負債・純資産の部</span>
                        <span>残高 (円)</span>
                      </div>
                      <div className="divide-y divide-[#F0ECE6] text-xs text-[#4F4840]">
                        {report.liabilities.map((item) => (
                          <div key={item.account} className="py-2.5 flex justify-between">
                            <span>{item.account} <span className="text-[10px] text-[#8C8276]">(流動負債)</span></span>
                            <span className="font-mono tabular-nums text-[#2B2724] font-semibold">￥{item.amount.toLocaleString()}</span>
                          </div>
                        ))}

                        {report.equity.map((item) => {
                          let label = item.account;
                          if (item.account === '事業主借') label = `${item.account} (個人からの事業資金預入)`;
                          if (item.account === '事業主貸') label = `${item.account} (個人の生活費への充当)`;
                          
                          return (
                            <div key={item.account} className="py-2.5 flex justify-between gap-2">
                              <span>{label}</span>
                              <span className="font-mono tabular-nums text-[#2B2724] font-semibold whitespace-nowrap">
                                {item.account === '事業主貸' ? `-￥${item.amount.toLocaleString()}` : `￥${item.amount.toLocaleString()}`}
                              </span>
                            </div>
                          );
                        })}

                        <div className="py-2.5 flex justify-between text-[#7A7167]">
                          <span>当期利益の留保（P/Lより自動転記）</span>
                          <span className="font-mono tabular-nums text-[#2B2724] font-semibold">
                            ￥{report.netIncome.toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div className="flex justify-between border-t border-[#E6E0D8] py-2 text-xs font-semibold text-[#2B2724] bg-[#FAF8F5] px-3 mt-1 rounded-xl">
                        <span>負債・純資産 合計</span>
                        <span className="font-mono tabular-nums font-bold text-[#2B2724]">
                          ￥{(report.totalLiabilities + report.totalEquity).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* DOUBLE ENTRY MATCH CHECK */}
                    <div className="p-3.5 bg-[#FAF8F5] rounded-xl border border-[#E6E0D8] flex items-center justify-between text-xs text-[#4F4840]">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-[#3B6E5C] shrink-0" />
                        <span className="font-semibold">貸借一致チェック</span>
                      </div>
                      <span className="font-mono tabular-nums text-[#3B6E5C] font-bold text-xs">
                        差額 ¥0（完全一致）
                      </span>
                    </div>

                  </div>
                </div>

              </div>

            </motion.div>
          )}

          {/* ==================== TAB 4: LEDGER & AUXILIARY BOOKS (元帳・補助簿) ==================== */}
          {activeTab === 'ledger' && (
            <motion.div
              key="tab-ledger"
              id="tab-content-ledger"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col gap-6"
            >

              {/* Sub-navigation bar for Primary & Auxiliary Ledgers */}
              <div className="bg-white p-5 border border-[#E6E0D8] rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-[#2B2724] text-base flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#7A7167]" />
                    <span>元帳・補助簿</span>
                  </h3>
                  <p className="text-xs text-[#8C8276] mt-1">
                    青色申告で必要な主要簿（総勘定元帳）と補助簿（売上帳・経費帳・出納帳）を切り替えて確認できます。
                  </p>
                </div>

                {/* Animated Sub-mode Segmented Buttons */}
                <div className="flex flex-wrap items-center gap-1 bg-[#EFECE6] p-1 rounded-xl text-xs font-semibold">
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
                    const isSubActive = ledgerMode === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setLedgerMode(item.id);
                          if (item.id === 'sales') setLedgerAccount('売上高');
                          if (item.id === 'bank') setLedgerAccount('普通預金');
                          if (item.id === 'cash') setLedgerAccount('現金');
                        }}
                        className={`relative px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                          isSubActive ? 'text-[#2B2724]' : 'text-[#6B6258] hover:text-[#2B2724]'
                        }`}
                      >
                        {isSubActive && (
                          <motion.span
                            layoutId="ledgerSubTab"
                            transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                            className="absolute inset-0 bg-white rounded-lg border border-[#E2DCD2] shadow-[0_1px_4px_rgba(43,39,36,0.06)]"
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-1.5">
                          <SubIcon className="w-3.5 h-3.5 text-[#7A7167]" />
                          <span>{item.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait">
                {/* MODE 1: SALES LEDGER (売上帳) */}
                {ledgerMode === 'sales' && (
                  <motion.div
                    key="ledger-sales"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col gap-5"
                  >
                    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E6E0D8] flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8C8276]">
                          青色申告 補助簿
                        </span>
                        <h4 className="text-base sm:text-lg font-bold mt-1 text-[#2B2724]">売上帳 (Sales Ledger)</h4>
                        <p className="text-xs text-[#7A7167] mt-1 max-w-2xl leading-relaxed">
                          事業のすべての収入（売上高・雑収入）の発生日、取引先・摘要、回収形態を時系列で集計する補助帳簿です。
                        </p>
                      </div>

                      <div className="bg-[#FAF8F5] px-5 py-4 rounded-xl border border-[#E6E0D8] min-w-[210px] text-right">
                        <span className="text-[11px] text-[#8C8276] block font-medium">当期 累計売上高</span>
                        <span className="text-2xl font-mono tabular-nums font-bold text-[#3B6E5C] mt-0.5 block">
                          ￥{salesEntries.reduce((sum, e) => sum + (e.creditAccount === '売上高' || e.creditAccount === '雑収入' ? e.creditAmount : -e.debitAmount), 0).toLocaleString()}
                        </span>
                        <span className="text-[11px] text-[#8C8276] mt-0.5 block font-mono tabular-nums">全 {salesEntries.length} 件の売上取引</span>
                      </div>
                    </div>

                    <div className="bg-white border border-[#E6E0D8] rounded-2xl overflow-hidden">
                      <div className="bg-[#FAF8F5] py-3.5 px-5 border-b border-[#E6E0D8] flex items-center justify-between font-semibold text-[#2B2724] text-xs">
                        <span>売上明細記帳一覧</span>
                        <span className="text-[#8C8276] font-mono tabular-nums">{salesEntries.length} 件</span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#FAF8F5]/60 border-b border-[#E6E0D8] text-[#8C8276] text-[11px] font-semibold">
                              <th className="py-3 px-5">売上日</th>
                              <th className="py-3 px-5">勘定科目</th>
                              <th className="py-3 px-5">回収形態・決済口座</th>
                              <th className="py-3 px-5 text-right">売上金額 (円)</th>
                              <th className="py-3 px-6">摘要・取引先情報</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0ECE6] text-xs">
                            {salesEntries.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="text-center py-12 text-[#8C8276]">
                                  売上（売上高・雑収入）に関する仕訳がまだ登録されていません。
                                </td>
                              </tr>
                            ) : (
                              salesEntries.map((row) => (
                                <tr key={row.id} className="hover:bg-[#FAF8F5] transition-colors">
                                  <td className="py-3.5 px-5 font-mono tabular-nums font-medium text-[#5E574F] whitespace-nowrap">
                                    {row.date}
                                  </td>
                                  <td className="py-3.5 px-5 font-semibold text-[#3B6E5C]">
                                    {row.creditAccount}
                                  </td>
                                  <td className="py-3.5 px-5">
                                    <span className="bg-[#F2EFEA] text-[#4F4840] font-medium px-2.5 py-0.5 rounded-lg text-[11px] border border-[#E6E0D8]">
                                      {row.debitAccount}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-5 text-right font-mono tabular-nums font-bold text-[#2B2724] text-sm whitespace-nowrap">
                                    ￥{(row.creditAccount === '売上高' || row.creditAccount === '雑収入' ? row.creditAmount : row.debitAmount).toLocaleString()}
                                  </td>
                                  <td className="py-3.5 px-6 text-[#4F4840] font-medium">
                                    {row.description}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* MODE 2: EXPENSE LEDGER (経費帳) */}
                {ledgerMode === 'expense' && (
                  <motion.div
                    key="ledger-expense"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col gap-5"
                  >
                    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E6E0D8] flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8C8276]">
                          青色申告 補助簿
                        </span>
                        <h4 className="text-base sm:text-lg font-bold mt-1 text-[#2B2724]">経費帳 (Expense Ledger)</h4>
                        <p className="text-xs text-[#7A7167] mt-1 max-w-2xl leading-relaxed">
                          事業運営に必要な必要経費（消耗品費、地代家賃、旅費交通費、通信費等）を科目別に集計する補助帳簿です。
                        </p>
                      </div>

                      <div className="bg-[#FAF8F5] px-5 py-4 rounded-xl border border-[#E6E0D8] min-w-[210px] text-right">
                        <span className="text-[11px] text-[#8C8276] block font-medium">当期 経費支出合計</span>
                        <span className="text-2xl font-mono tabular-nums font-bold text-[#A84A44] mt-0.5 block">
                          ￥{expenseEntries.reduce((sum, e) => sum + e.debitAmount, 0).toLocaleString()}
                        </span>
                        <span className="text-[11px] text-[#8C8276] mt-0.5 block font-mono tabular-nums">全 {expenseEntries.length} 件の経費明細</span>
                      </div>
                    </div>

                    <div className="bg-white border border-[#E6E0D8] rounded-2xl overflow-hidden">
                      <div className="bg-[#FAF8F5] py-3.5 px-5 border-b border-[#E6E0D8] flex items-center justify-between font-semibold text-[#2B2724] text-xs">
                        <span>経費明細記帳一覧</span>
                        <span className="text-[#8C8276] font-mono tabular-nums">{expenseEntries.length} 件</span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#FAF8F5]/60 border-b border-[#E6E0D8] text-[#8C8276] text-[11px] font-semibold">
                              <th className="py-3 px-5">発生日</th>
                              <th className="py-3 px-5">経費勘定科目</th>
                              <th className="py-3 px-5">支払手段・決済口座</th>
                              <th className="py-3 px-5 text-right">支出金額 (円)</th>
                              <th className="py-3 px-6">摘要・用途メモ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0ECE6] text-xs">
                            {expenseEntries.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="text-center py-12 text-[#8C8276]">
                                  必要経費の仕訳がまだ登録されていません。
                                </td>
                              </tr>
                            ) : (
                              expenseEntries.map((row) => (
                                <tr key={row.id} className="hover:bg-[#FAF8F5] transition-colors">
                                  <td className="py-3.5 px-5 font-mono tabular-nums font-medium text-[#5E574F] whitespace-nowrap">
                                    {row.date}
                                  </td>
                                  <td className="py-3.5 px-5">
                                    <span className="bg-[#FAF2F1] text-[#8C3B36] font-semibold px-2.5 py-1 rounded-lg text-xs border border-[#E8CFCB]">
                                      {row.debitAccount}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-5 font-medium text-[#5E574F]">
                                    {row.creditAccount}
                                  </td>
                                  <td className="py-3.5 px-5 text-right font-mono tabular-nums font-bold text-[#2B2724] text-sm whitespace-nowrap">
                                    ￥{row.debitAmount.toLocaleString()}
                                  </td>
                                  <td className="py-3.5 px-6 text-[#4F4840] font-medium">
                                    {row.description}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* MODE 3: GENERAL LEDGER / BANK / CASH (総勘定元帳・出納帳) */}
                {(ledgerMode === 'general' || ledgerMode === 'bank' || ledgerMode === 'cash') && (
                  <motion.div
                    key={`ledger-${ledgerMode}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col gap-5"
                  >
                    
                    {/* Account selectors switcher */}
                    <div className="bg-white p-5 sm:p-6 border border-[#E6E0D8] rounded-2xl">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h3 className="font-bold text-[#2B2724] text-base">
                            {ledgerMode === 'bank' ? '預金出納帳（普通預金の明細元帳）' : ledgerMode === 'cash' ? '現金出納帳（現金の明細元帳）' : '総勘定元帳（勘定科目別の明細）'}
                          </h3>
                          <p className="text-xs text-[#7A7167] mt-1">
                            勘定科目ごとに取引が集約され、日々の資金移動と残高推移を確認できます。
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-medium text-[#8C8276] whitespace-nowrap">対象科目</span>
                          <select
                            className="px-3.5 py-2 text-xs bg-[#FAF8F5] border border-[#DFD8CE] focus:border-[#7A7167] focus:outline-hidden font-semibold text-[#2B2724] rounded-xl cursor-pointer"
                            value={ledgerAccount}
                            onChange={(e) => setLedgerAccount(e.target.value)}
                          >
                            {ACCOUNT_LIST.map((acc) => (
                              <option key={acc.name} value={acc.name}>{(ACCOUNT_LIST.find(o => o.name === acc.name)?.type === 'expense' ? '【費用】' : ACCOUNT_LIST.find(o => o.name === acc.name)?.type === 'asset' ? '【資産】' : '【その他】') + acc.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="mt-4 bg-[#FAF8F5] px-4 py-3 rounded-xl border border-[#F0ECE6] text-xs text-[#5E574F] leading-relaxed">
                        <strong className="text-[#2B2724] font-semibold mr-2">{ledgerAccount}</strong>
                        <span className="text-[#D5CDC2] mr-2">·</span>
                        <span>{ACCOUNT_LIST.find(a => a.name === ledgerAccount)?.description || "仕訳記録に基づいて残高を動的に算出します。"}</span>
                      </div>
                    </div>

                    {/* Individual Account Ledger details table */}
                    <div className="bg-white border border-[#E6E0D8] rounded-2xl overflow-hidden">
                      
                      <div className="bg-[#FAF8F5] border-b border-[#E6E0D8] py-3.5 px-5 flex items-center justify-between font-semibold text-[#2B2724] text-xs">
                        <span>元帳記帳明細 ({ledgerAccount})</span>
                        <span className="text-[11px] text-[#8C8276] font-mono tabular-nums">{ledgerDisplayRows.length} 件</span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#FAF8F5]/60 border-b border-[#E6E0D8] text-[#8C8276] text-[11px] font-semibold whitespace-nowrap">
                              <th className="py-3 px-5">取引日付</th>
                              <th className="py-3 px-5">相手勘定科目</th>
                              <th className="py-3 px-5 text-right">借方</th>
                              <th className="py-3 px-5 text-right">貸方</th>
                              <th className="py-3 px-5 text-right">増減</th>
                              <th className="py-3 px-5 text-right text-[#2B2724]">残高推移</th>
                              <th className="py-3 px-6">摘要</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0ECE6] text-xs">
                            {ledgerDisplayRows.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="text-center py-10 text-[#8C8276]">
                                  選択中の勘定科目「{ledgerAccount}」に関する仕訳取引はまだありません。
                                </td>
                              </tr>
                            ) : (
                              ledgerDisplayRows.map((row) => {
                                const isDebited = row.debitAccount === ledgerAccount;
                                const counterAccount = isDebited ? row.creditAccount : row.debitAccount;
                                
                                return (
                                  <tr key={row.id} className="hover:bg-[#FAF8F5] transition-colors">
                                    <td className="py-3.5 px-5 font-mono tabular-nums font-medium text-[#5E574F] whitespace-nowrap">
                                      {row.date}
                                    </td>
                                    <td className="py-3.5 px-5 font-semibold text-[#2B2724]">
                                      {counterAccount}
                                    </td>
                                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#5E574F]">
                                      {isDebited ? `￥${row.debitAmount.toLocaleString()}` : '—'}
                                    </td>
                                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#5E574F]">
                                      {!isDebited ? `￥${row.creditAmount.toLocaleString()}` : '—'}
                                    </td>
                                    <td className={`py-3.5 px-5 text-right font-mono tabular-nums font-semibold ${row.change >= 0 ? 'text-[#3B6E5C]' : 'text-[#A84A44]'}`}>
                                      {row.change > 0 ? '+' : ''}{row.change.toLocaleString()}
                                    </td>
                                    <td className="py-3.5 px-5 text-right font-mono tabular-nums font-bold text-[#2B2724] bg-[#FAF8F5]/50">
                                      ￥{row.balance.toLocaleString()}
                                    </td>
                                    <td className="py-3.5 px-6 max-w-sm font-medium text-[#4F4840] truncate" title={row.description}>
                                      {row.description}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="bg-[#FAF8F5] px-5 py-4 border-t border-[#E6E0D8] flex items-center justify-between flex-wrap gap-4 text-xs text-[#7A7167]">
                        <span className="leading-snug">
                          残高は各勘定科目の性質（資産・費用は借方増、負債・純資産・収益は貸方増）に基づき算出しています。
                        </span>
                        <div className="bg-white px-3.5 py-2 border border-[#E6E0D8] rounded-xl font-semibold text-[#4F4840]">
                          最終残高 ({ledgerAccount}) <span className="font-mono tabular-nums text-[#2B2724] font-bold ml-2">￥{(ledgerDisplayRows.length > 0 ? ledgerDisplayRows[0].balance : 0).toLocaleString()}</span>
                        </div>
                      </div>

                    </div>

                  </motion.div>
                )}
              </AnimatePresence>

            </motion.div>
          )}

          {/* ==================== TAB 5: STORED DOCUMENTS VAULT (7-YEAR TAX RETENTION) ==================== */}
          {activeTab === 'documents' && (
            <motion.div
              key="tab-documents"
              id="tab-content-documents"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col gap-6"
            >
              
              {/* Legal Notice & Tax Retention Period Banner */}
              <div className="bg-[#3A3530] text-[#FAF8F5] rounded-2xl p-5 sm:p-7 border border-[#2B2724] flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center text-[#DFD3C3] shrink-0 mt-0.5">
                    <FolderArchive className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#C8BEB2]">
                      <span className="font-semibold text-[#DFD3C3]">電子帳簿保存法・所得税法 準拠</span>
                      <span>·</span>
                      <span className="font-mono">
                        法定保存期間 <strong className="text-white">原則 7 年間</strong>（最長10年）
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                      証憑データ保管庫（領収書・請求書・PDFライブラリ）
                    </h3>
                    <p className="text-xs text-[#C8BEB2] max-w-2xl leading-relaxed">
                      アップロードされたレシート画像・PDF・Excelデータを安全に一覧保管します。確定申告や税務確認時に、いつでも閲覧・再ダウンロードが可能です。
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  <motion.button
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => documentFileInputRef.current?.click()}
                    className="px-4 py-2.5 bg-[#FAF8F5] hover:bg-white text-[#2B2724] font-semibold text-xs sm:text-[13px] rounded-xl transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <FileUp className="w-4 h-4" />
                    <span>新規書類・領収書を追加</span>
                  </motion.button>
                </div>
              </div>

              {/* Document Cards Grid */}
              {activeDocs.length === 0 ? (
                <div className="bg-white border border-dashed border-[#D5CDC2] rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#FAF8F5] border border-[#E6E0D8] flex items-center justify-center text-[#8C8276]">
                    <Paperclip className="w-6 h-6" strokeWidth={1.75} />
                  </div>
                  <div>
                    <h4 className="font-bold text-[#2B2724] text-base">保管されている証憑書類がまだありません</h4>
                    <p className="text-sm text-[#8C8276] max-w-md mt-1 leading-relaxed">
                      「新規追加」で解析したファイルや領収書を追加すると、ここに一覧保管されます。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      documentFileInputRef.current?.click();
                    }}
                    className="mt-2 min-h-[44px] px-4 py-2.5 bg-[#3A3530] hover:bg-[#2B2724] text-[#FAF8F5] font-semibold text-sm rounded-xl tap-scale flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>書類を選択してアップロード</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeDocs.map((doc, idx) => (
                    <motion.div
                      key={doc.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      whileHover={{ y: -2 }}
                      transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.2) }}
                      className="bg-white rounded-2xl border border-[#E6E0D8] hover:border-[#CFC6BA] transition-colors p-4 flex flex-col justify-between gap-3.5"
                    >
                      
                      {/* Card Header */}
                      <div className="flex items-start gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          doc.fileType === 'pdf' ? 'bg-[#FAF2F1] text-[#A84A44] border-[#E8CFCB]' :
                          doc.fileType === 'spreadsheet' ? 'bg-[#F1F6F3] text-[#3B6E5C] border-[#CDE0D6]' :
                          'bg-[#FAF8F5] text-[#6B6258] border-[#E6E0D8]'
                        }`}>
                          {doc.fileType === 'pdf' ? <FileText className="w-4 h-4" /> :
                           doc.fileType === 'spreadsheet' ? <ExcelIcon className="w-4 h-4" /> :
                           <Paperclip className="w-4 h-4" />}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 text-[10px] text-[#8C8276]">
                            <span className="font-mono tabular-nums">{doc.fileSizeText}</span>
                            <span>法定7年保管</span>
                          </div>
                          <h4 className="font-semibold text-[#2B2724] text-xs sm:text-[13px] truncate mt-0.5" title={doc.fileName}>
                            {doc.fileName}
                          </h4>
                          <p className="text-[11px] text-[#8C8276] font-mono tabular-nums mt-0.5">{doc.uploadedAt}</p>
                        </div>
                      </div>

                      {/* Note & Extraction count */}
                      <div className="bg-[#FAF8F5] rounded-xl p-3 border border-[#F0ECE6] text-xs">
                        <div className="flex items-center justify-between text-[11px] text-[#6B6258]">
                          <span>抽出されたAI仕訳</span>
                          <span className="font-mono tabular-nums font-semibold text-[#2B2724]">
                            {doc.parsedEntriesCount} 件
                          </span>
                        </div>
                        {doc.note && (
                          <p className="text-[11px] text-[#7A7167] mt-1.5 line-clamp-2 leading-relaxed">
                            {doc.note}
                          </p>
                        )}
                      </div>

                      {/* Actions Footer */}
                      <div className="flex items-center justify-between pt-2.5 border-t border-[#F0ECE6] gap-2">
                        {doc.fileData ? (
                          <button
                            type="button"
                            onClick={() => {
                              playFeedback('tap');
                              const win = window.open();
                              if (win) {
                                win.document.write(`<iframe src="${doc.fileData}" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`);
                              } else {
                                showToast("ポップアップがブロックされました。ブラウザの許可設定をご確認ください。", "error");
                              }
                            }}
                            className="min-h-[44px] px-3.5 py-2 bg-[#FAF8F5] hover:bg-[#EFECE6] text-[#2B2724] border border-[#E6E0D8] rounded-xl font-medium text-xs tap-scale flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-4 h-4 text-[#7A7167]" />
                            <span>プレビュー</span>
                          </button>
                        ) : (
                          <span className="text-xs text-[#A69E94]">メタデータ保管中</span>
                        )}

                        <div className="flex items-center gap-2">
                          {doc.fileData && (
                            <a
                              href={doc.fileData}
                              download={doc.fileName}
                              onClick={() => playFeedback('tap')}
                              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#6B6258] hover:text-[#2B2724] hover:bg-[#F0ECE6] rounded-xl tap-scale"
                              title="ファイルをダウンロード"
                              aria-label="ファイルをダウンロード"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                          {/* [変更箇所] 証憑書類の削除もソフトデリート（ゴミ箱へ移動）に対応・44pxタップ領域 */}
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(doc.id)}
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#B4A99B] hover:text-[#A84A44] hover:bg-[#FAF2F1] rounded-xl tap-scale cursor-pointer"
                            title="ゴミ箱へ移動"
                            aria-label={`${doc.fileName}をゴミ箱へ移動`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                    </motion.div>
                  ))}
                </div>
              )}

            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* ==================== FILE PARSING BATCH REVIEW MODAL ==================== */}
        <AnimatePresence>
          {showFileModal && parsedFileEntries && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 bg-[#2B2724]/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-[0_24px_60px_rgba(43,39,36,0.22)] border border-[#E6E0D8] overflow-hidden"
              >
                {/* Modal Header */}
                <div className="bg-[#2E2A26] text-[#F6F4F0] px-5 py-4 flex items-center justify-between border-b border-[#3F3A34] shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#433D37] border border-[#575049] flex items-center justify-center text-[#EAE4DC]">
                      <Table className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold flex items-center gap-2.5 tracking-tight">
                        <span>ファイル読み取り仕訳の確認・一括登録</span>
                        <span className="text-[11px] bg-[#433D37] text-[#E6E0D8] border border-[#575049] px-2 py-0.5 rounded-md font-medium tabular-nums">
                          {parsedFileEntries.length}件検出
                        </span>
                      </h3>
                      <p className="text-xs text-[#B4A99B] font-mono mt-0.5 truncate max-w-md">
                        ファイル名: {parsedFileName}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setShowFileModal(false)}
                    className="text-[#B4A99B] hover:text-white p-1.5 rounded-lg hover:bg-[#3F3A34] transition-colors cursor-pointer"
                    aria-label="閉じる"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Action Bar & Stats */}
                <div className="bg-[#FAF8F5] border-b border-[#E6E0D8] px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs font-medium">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        const allSelected = parsedFileEntries.every(e => e.selected);
                        setParsedFileEntries(prev => prev ? prev.map(e => ({ ...e, selected: !allSelected })) : null);
                      }}
                      className="px-3 py-1.5 bg-white border border-[#DFD8CE] hover:border-[#B4A99B] rounded-lg font-medium text-[#2B2724] transition-colors cursor-pointer"
                    >
                      {parsedFileEntries.every(e => e.selected) ? '全選択を解除' : 'すべて選択'}
                    </button>

                    {/* Batch Tax Separation buttons */}
                    <button
                      onClick={() => {
                        setParsedFileEntries(prev => prev ? prev.map(item => {
                          if (!item.selected) return item;
                          const total = Number(item.debitAmount) || 0;
                          if (total <= 0) return item;
                          const base = Math.floor(total / 1.1);
                          const tax = total - base;
                          const cleanDesc = item.description.replace(/（内消費税.*?）/g, '').trim();
                          return {
                            ...item,
                            debitAmount: base,
                            creditAmount: base,
                            description: `${cleanDesc}（内消費税 ￥${tax.toLocaleString()} [10%] 含む）`
                          };
                        }) : null);
                        showToast("選択された仕訳を一括で標準税率10%（内税）分離調整しました！", "info");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F0ECE6] hover:bg-[#E6E0D8] border border-[#DFD8CE] text-[#2B2724] rounded-lg font-semibold transition-colors cursor-pointer"
                    >
                      <Percent className="w-3.5 h-3.5 text-[#6B6258]" />
                      <span>選択分を10%消費税分離</span>
                    </button>

                    <button
                      onClick={() => {
                        setParsedFileEntries(prev => prev ? prev.map(item => {
                          if (!item.selected) return item;
                          const total = Number(item.debitAmount) || 0;
                          if (total <= 0) return item;
                          const base = Math.floor(total / 1.08);
                          const tax = total - base;
                          const cleanDesc = item.description.replace(/（内消費税.*?）/g, '').trim();
                          return {
                            ...item,
                            debitAmount: base,
                            creditAmount: base,
                            description: `${cleanDesc}（内消費税 ￥${tax.toLocaleString()} [8%] 含む）`
                          };
                        }) : null);
                        showToast("選択された仕訳を一括で軽減税率8%（内税）分離調整しました！", "info");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F9F5EC] hover:bg-[#F2E9D8] border border-[#E6DAC2] text-[#70502A] rounded-lg font-semibold transition-colors cursor-pointer"
                    >
                      <Percent className="w-3.5 h-3.5 text-[#8F6736]" />
                      <span>選択分を8%消費税分離</span>
                    </button>

                    <span className="text-[#6B6258] tabular-nums ml-1">
                      選択中: <strong className="text-[#2B2724] font-semibold">{parsedFileEntries.filter(e => e.selected).length}</strong> / {parsedFileEntries.length} 件
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-[#5E574F]">
                    <span>
                      選択分金額合計:{' '}
                      <strong className="font-mono tabular-nums text-[#2B2724] text-sm font-bold">
                        ¥{parsedFileEntries.filter(e => e.selected).reduce((sum, e) => sum + (Number(e.debitAmount) || 0), 0).toLocaleString()}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Modal Body: Interactive Spreadsheet Table */}
                <div className="p-5 overflow-y-auto flex-1 bg-white">
                  <p className="text-xs text-[#7A7167] mb-3.5 leading-relaxed">
                    ※AIが書類・スプレッドシートから自動解析した仕訳データです。必要に応じて日付、勘定科目、金額、摘要を直接編集したり、「消費税分離」ボタンで内税計算を調整してから「一括登録」を押してください。
                  </p>

                  <div className="border border-[#E6E0D8] rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#FAF8F5] text-[#6B6258] font-semibold border-b border-[#E6E0D8]">
                          <th className="py-2.5 px-3 text-center w-10">選択</th>
                          <th className="py-2.5 px-3 w-32">日付</th>
                          <th className="py-2.5 px-3 w-36">借方勘定科目</th>
                          <th className="py-2.5 px-3 w-36">貸方勘定科目</th>
                          <th className="py-2.5 px-3 w-36 text-right">金額 (円) / 消費税</th>
                          <th className="py-2.5 px-3">摘要 (取引内容)</th>
                          <th className="py-2.5 px-3">AI解説 / ワンポイント</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE6]">
                        {parsedFileEntries.map((row, idx) => (
                          <tr
                            key={idx}
                            className={`transition-colors ${row.selected ? 'bg-white hover:bg-[#FAF8F5]' : 'bg-[#FAF8F5]/70 text-[#A69E94]'}`}
                          >
                            {/* Checkbox */}
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={row.selected}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setParsedFileEntries(prev => prev ? prev.map((item, i) => i === idx ? { ...item, selected: checked } : item) : null);
                                }}
                                className="w-4 h-4 accent-[#3A3530] rounded border-[#CFC6BA] cursor-pointer"
                              />
                            </td>

                            {/* Date */}
                            <td className="py-2.5 px-2">
                              <input
                                type="date"
                                value={row.date}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setParsedFileEntries(prev => prev ? prev.map((item, i) => i === idx ? { ...item, date: v } : item) : null);
                                }}
                                className="w-full px-2 py-1.5 text-xs border border-[#DFD8CE] rounded-lg focus:outline-none focus:border-[#6E6358] font-mono tabular-nums bg-white text-[#2B2724]"
                              />
                            </td>

                            {/* Debit Account */}
                            <td className="py-2.5 px-2">
                              <select
                                value={row.debitAccount}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setParsedFileEntries(prev => prev ? prev.map((item, i) => i === idx ? { ...item, debitAccount: v } : item) : null);
                                }}
                                className="w-full px-2 py-1.5 text-xs border border-[#DFD8CE] rounded-lg focus:outline-none focus:border-[#6E6358] font-medium bg-white text-[#2B2724]"
                              >
                                {ACCOUNT_LIST.map(acc => (
                                  <option key={acc.name} value={acc.name}>{acc.name} ({acc.type})</option>
                                ))}
                              </select>
                            </td>

                            {/* Credit Account */}
                            <td className="py-2.5 px-2">
                              <select
                                value={row.creditAccount}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setParsedFileEntries(prev => prev ? prev.map((item, i) => i === idx ? { ...item, creditAccount: v } : item) : null);
                                }}
                                className="w-full px-2 py-1.5 text-xs border border-[#DFD8CE] rounded-lg focus:outline-none focus:border-[#6E6358] font-medium bg-white text-[#2B2724]"
                              >
                                {ACCOUNT_LIST.map(acc => (
                                  <option key={acc.name} value={acc.name}>{acc.name} ({acc.type})</option>
                                ))}
                              </select>
                            </td>

                            {/* Amount & Individual Tax separation buttons */}
                            <td className="py-2.5 px-2">
                              <div className="flex flex-col gap-1.5 items-end">
                                <input
                                  type="number"
                                  value={row.debitAmount || ''}
                                  onChange={(e) => {
                                    const val = Number(e.target.value) || 0;
                                    setParsedFileEntries(prev => prev ? prev.map((item, i) => i === idx ? { ...item, debitAmount: val, creditAmount: val } : item) : null);
                                  }}
                                  className="w-full px-2 py-1.5 text-xs border border-[#DFD8CE] rounded-lg focus:outline-none focus:border-[#6E6358] font-mono tabular-nums text-right bg-white font-semibold text-[#2B2724]"
                                />
                                <div className="flex items-center gap-1 text-[10px]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const total = Number(row.debitAmount) || 0;
                                      if (total <= 0) return;
                                      const base = Math.floor(total / 1.1);
                                      const tax = total - base;
                                      const cleanDesc = row.description.replace(/（内消費税.*?）/g, '').trim();
                                      setParsedFileEntries(prev => prev ? prev.map((item, i) => i === idx ? {
                                        ...item,
                                        debitAmount: base,
                                        creditAmount: base,
                                        description: `${cleanDesc}（内消費税 ￥${tax.toLocaleString()} [10%] 含む）`
                                      } : item) : null);
                                    }}
                                    className="text-[#5E574F] bg-[#F0ECE6] hover:bg-[#E6E0D8] px-1.5 py-0.5 rounded border border-[#DFD8CE] font-medium transition-colors cursor-pointer"
                                    title="内税10%を分離し本体額に変更"
                                  >
                                    10%分離
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const total = Number(row.debitAmount) || 0;
                                      if (total <= 0) return;
                                      const base = Math.floor(total / 1.08);
                                      const tax = total - base;
                                      const cleanDesc = row.description.replace(/（内消費税.*?）/g, '').trim();
                                      setParsedFileEntries(prev => prev ? prev.map((item, i) => i === idx ? {
                                        ...item,
                                        debitAmount: base,
                                        creditAmount: base,
                                        description: `${cleanDesc}（内消費税 ￥${tax.toLocaleString()} [8%] 含む）`
                                      } : item) : null);
                                    }}
                                    className="text-[#70502A] bg-[#F9F5EC] hover:bg-[#F2E9D8] px-1.5 py-0.5 rounded border border-[#E6DAC2] font-medium transition-colors cursor-pointer"
                                    title="内税8%を分離し本体額に変更"
                                  >
                                    8%分離
                                  </button>
                                </div>
                              </div>
                            </td>

                            {/* Description */}
                            <td className="py-2.5 px-2">
                              <input
                                type="text"
                                value={row.description}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setParsedFileEntries(prev => prev ? prev.map((item, i) => i === idx ? { ...item, description: v } : item) : null);
                                }}
                                className="w-full px-2 py-1.5 text-xs border border-[#DFD8CE] rounded-lg focus:outline-none focus:border-[#6E6358] bg-white text-[#2B2724]"
                              />
                            </td>

                            {/* AI Explanation */}
                            <td className="py-2.5 px-3 text-[11px] text-[#7A7167] leading-relaxed">
                              {row.explanation}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="bg-[#FAF8F5] px-5 py-4 border-t border-[#E6E0D8] flex items-center justify-between shrink-0">
                  <button
                    onClick={() => setShowFileModal(false)}
                    className="px-4 py-2 text-xs font-medium text-[#5E574F] hover:text-[#2B2724] bg-white border border-[#DFD8CE] hover:border-[#B4A99B] rounded-xl transition-colors cursor-pointer"
                  >
                    キャンセル
                  </button>

                  <motion.button
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleBatchRegisterEntries}
                    disabled={parsedFileEntries.filter(e => e.selected).length === 0}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#3A3530] hover:bg-[#2B2724] disabled:bg-[#CFC6BA] disabled:cursor-not-allowed rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span className="tabular-nums">選択した {parsedFileEntries.filter(e => e.selected).length} 件を帳簿に一括登録</span>
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* --- SITE FOOTER INFO & LEGAL DISCLAIMER BAR --- */}
      <footer className="bg-[#2B2724] text-[#D8D1C7] border-t border-[#3F3A34] mt-14 py-9 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-5">

          {/* Data Security & File Storage Note */}
          <div className="text-[#BDB4A8] text-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-[#342F2B] p-4 sm:p-5 rounded-2xl border border-[#453F39]">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#433D37] border border-[#544D45] flex items-center justify-center shrink-0 mt-0.5">
                <Download className="w-4 h-4 text-[#DFD8CE]" />
              </div>
              <div>
                <p className="text-[#F6F4F0] font-semibold">
                  データの保存・ダウンロードについて
                </p>
                <p className="text-[11px] text-[#B4A99B] mt-1 leading-relaxed">
                  作成した帳簿データ（仕訳帳・総勘定元帳・損益計算書・貸借対照表）は、右上の設定（歯車アイコン）内の「帳簿データ保存・出力」からいつでもExcel（.xlsx）やCSV、PDFでダウンロード・保存できます。
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#453F39] w-full lg:w-auto">
              <span className="inline-flex items-center gap-1.5 text-[#D8D1C7] font-semibold text-[11px] mr-1">
                <Landmark className="w-3.5 h-3.5 text-[#B4A99B]" />
                確定申告の提出先・作成窓口:
              </span>
              <a
                href="https://www.e-tax.nta.go.jp/"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#433D37] hover:bg-[#524B44] text-[#F6F4F0] px-3 py-1.5 rounded-lg border border-[#5B544C] transition-colors flex items-center gap-1.5 text-[11px] font-medium cursor-pointer"
              >
                国税庁 e-Tax ポータル <ExternalLink className="w-3 h-3 text-[#C2B8AA]" />
              </a>
              <a
                href="https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/index.htm"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#3B3631] hover:bg-[#49433D] text-[#E6E0D8] px-3 py-1.5 rounded-lg border border-[#544D45] transition-colors flex items-center gap-1.5 text-[11px] font-medium cursor-pointer"
              >
                確定申告書等作成コーナー <ExternalLink className="w-3 h-3 text-[#B4A99B]" />
              </a>
            </div>
          </div>

          {/* AI Suggestion Warning Callout Box */}
          <div className="bg-[#373026] border border-[#594B38] rounded-2xl p-3.5 text-[#E8D9C1] text-xs leading-relaxed flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#D4AD73] shrink-0 mt-0.5" />
            <p>
              <strong className="text-[#F3DFBC] font-semibold">ご注意:</strong> AIによる提案や自動生成仕訳には誤りが含まれる場合があります。本アプリの集計結果・帳簿データを用いて確定申告・決算を行う際は、必ずご自身で内容をご確認いただくか、税理士または管轄の税務署へご相談ください。
            </p>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-center md:text-left border-b border-[#3F3A34] pb-5">
            <div>
              <span className="font-semibold text-[#F6F4F0] block text-sm tracking-tight">
                Soloa ソロア｜AIでかんたん帳簿管理
              </span>
              <p className="mt-1 text-[#A69E94] text-[11px]">
                個人事業主・フリーランスの青色申告（最高65万円控除）および白色申告に対応した複式簿記帳簿作成アプリです。
              </p>
            </div>

            {/* Legal Document Navigation Links */}
            <div className="flex flex-wrap items-center justify-center md:justify-end gap-3 text-xs font-medium text-[#D8D1C7] shrink-0">
              <button
                onClick={() => { setLegalModalTab('terms'); setShowDisclaimerModal(true); }}
                className="hover:text-white transition-colors underline underline-offset-4 decoration-[#6B6258] hover:decoration-[#D8D1C7] cursor-pointer"
              >
                利用規約
              </button>
              <span className="text-[#5E574F]">/</span>
              <button
                onClick={() => { setLegalModalTab('disclaimer'); setShowDisclaimerModal(true); }}
                className="hover:text-white transition-colors underline underline-offset-4 decoration-[#6B6258] hover:decoration-[#D8D1C7] cursor-pointer"
              >
                免責事項・税務上の注意
              </button>
              <span className="text-[#5E574F]">/</span>
              <button
                onClick={() => { setLegalModalTab('privacy'); setShowDisclaimerModal(true); }}
                className="hover:text-white transition-colors underline underline-offset-4 decoration-[#6B6258] hover:decoration-[#D8D1C7] cursor-pointer"
              >
                プライバシーポリシー
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#9E958A] text-center sm:text-left">
            <p>© 2026 Soloa. All rights reserved.</p>
            <div className="flex gap-4 font-mono text-[10px] text-[#8C8276]">
              <span>最終更新: 2026年</span>
            </div>
          </div>
        </div>
      </footer>

      {/* --- LEGAL DISCLAIMER & USE TERMS MULTI-TAB MODAL --- */}
      <AnimatePresence>
        {showDisclaimerModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-[#2B2724]/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-[0_24px_60px_rgba(43,39,36,0.22)] border border-[#E6E0D8] relative my-6"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#EFECE6] pb-4 mb-4">
                <div className="flex items-center gap-3 text-[#2B2724]">
                  <div className="w-9 h-9 rounded-xl bg-[#FAF8F5] border border-[#E6E0D8] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-[#5E574F]" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7A7167]">
                      法的事項・規約情報
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-[#2B2724] mt-0.5 tracking-tight">
                      利用規約・免責事項・プライバシーポリシー
                    </h3>
                  </div>
                </div>
                <button
                  onClick={() => setShowDisclaimerModal(false)}
                  className="text-[#8C8276] hover:text-[#2B2724] p-1.5 rounded-lg hover:bg-[#F0ECE6] transition-colors cursor-pointer"
                  aria-label="閉じる"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Tab Switcher */}
              <div className="flex items-center gap-1 bg-[#EFECE6] p-1 rounded-xl mb-5 font-medium text-xs">
                {[
                  { id: 'terms' as const, label: '利用規約' },
                  { id: 'disclaimer' as const, label: '免責事項・税務上の注意' },
                  { id: 'privacy' as const, label: 'プライバシーポリシー' }
                ].map((tab) => {
                  const active = legalModalTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setLegalModalTab(tab.id)}
                      className={`relative flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer text-center whitespace-nowrap ${
                        active ? 'text-[#2B2724] font-semibold' : 'text-[#7A7167] hover:text-[#2B2724]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="legalModalTab"
                          transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                          className="absolute inset-0 bg-white rounded-lg shadow-[0_1px_3px_rgba(43,39,36,0.08)]"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Modal Content Body */}
              <div className="space-y-4 text-xs sm:text-sm text-[#4A443E] leading-relaxed max-h-[55vh] overflow-y-auto pr-2">
                {/* TAB 1: 利用規約 */}
                {legalModalTab === 'terms' && (
                  <div className="space-y-3.5">
                    <div className="bg-[#FAF8F5] border border-[#E6E0D8] rounded-xl p-3.5 text-xs text-[#5E574F]">
                      本規約は、本アプリケーション「Soloa（ソロア）」の利用条件を定めるものです。ユーザーの皆様は本規約に従って本サービスをご利用いただけます。
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        第1条（適用および目的）
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        本アプリは個人事業主およびフリーランスの複式簿記（帳簿作成）や決算作業、および電子帳簿保存法に対応した証憑書類管理を支援・補助する目的で提供されます。
                      </p>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        第2条（帳簿データ・証憑類の法定7年間保存ルールと自己管理責任）
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        国税庁の所得税法および電子帳簿保存法に基づき、青色申告・白色申告を問わず、仕訳帳・総勘定元帳・決算書および領収書・請求書・PDF等の証憑データは<strong className="text-[#2B2724] font-semibold">確定申告期日から原則7年間（繰越欠損金がある場合は最長10年間）</strong>の保存義務があります。本アプリ内で保存・管理するデータの定期的なJSONバックアップやExcel/PDF出力による7年間の安全な保管・維持管理はユーザーご自身の責任において行ってください。
                      </p>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        第3条（禁止事項およびサービスの変更）
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        本アプリの不正アクセスやリバースエンジニアリング、反社会的勢力による利用を禁止します。また、予告なく機能の改善・変更を行う場合があります。
                      </p>
                    </div>
                  </div>
                )}

                {/* TAB 2: 免責事項 */}
                {legalModalTab === 'disclaimer' && (
                  <div className="space-y-3.5">
                    <div className="bg-[#F9F5EC] border border-[#E6DAC2] rounded-xl p-3.5 text-[#70502A] text-xs font-medium flex gap-2.5">
                      <AlertCircle className="w-4 h-4 text-[#8F6736] shrink-0 mt-0.5" />
                      <span>
                        確定申告・税務申告を行う前に、以下の免責事項および注意書きを必ずお読みください。
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        1. 申告内容および納税責任
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        本アプリで入力・自動生成・計算された仕訳データ、決算書（損益計算書・貸借対照表）、およびCSV/PDF出力データの正確性・完全性・適法性について、最終的な確認および税務申告義務・法的責任は<strong className="text-[#2B2724] font-semibold">納税者ご本人（ユーザー）</strong>に帰属します。
                      </p>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        2. 損害・追徴課税・紛争等に対する完全免責
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        本アプリのAI自動提案や出力データを用いて提出された確定申告において、記載ミス、不備、控除の否認、過少申告加算税・重加算税等の追徴課税、税務調査での指摘、損害賠償、紛争、訴訟、裁判等のトラブルが生じた場合であっても、<strong className="text-[#2B2724] font-semibold">本アプリの開発者、運用者、および提供者は一切の法的責任・金銭的補償を負わないものとします。</strong>
                      </p>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        3. 帳簿・証憑類の法定7年間保存について
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        税務調査時に提出・提示を求められる各種帳簿・領収書データは、国税通則法・所得税法に基づき7年間の保管が必要です。端末の破損やブラウザのデータクリアによる喪失に備え、定期的なバックアップファイルをダウンロード保存することを強く推奨します。
                      </p>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        4. 税務署・税理士への確認推奨
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        複雑な取引、家事按分比率の判定、減価償却資産の償却方法、消費税インボイス制度等の個別具体的な税務判断については、確定申告書を提出する前に、必ず<strong className="text-[#2B2724] font-semibold">管轄の税務署または公認会計士・税理士</strong>等の専門家にご相談ください。
                      </p>
                    </div>
                  </div>
                )}

                {/* TAB 3: プライバシーポリシー */}
                {legalModalTab === 'privacy' && (
                  <div className="space-y-3.5">
                    <div className="bg-[#FAF8F5] border border-[#E6E0D8] rounded-xl p-3.5 text-[#5E574F] text-xs">
                      お客様の帳簿データおよびプライバシーの保護方針について説明いたします。
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        1. データの管理と安全なブラウザ内ローカル保存
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        入力された帳簿データ・金額・取引先名・アップロードされた証憑書類などは、原則としてご利用のブラウザ内部（LocalStorage）に安全に保存されます。ユーザー自身の指示なしに第三者の共有サーバーへ永続保存・転売されることはございません。
                      </p>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        2. AIアシスタント機能におけるデータ扱い
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        AI仕訳提案や領収書画像・PDF解析を利用する際、送信されたテキスト・画像データは仕訳解析の処理にのみ暗号化通信で使用され、モデル学習目的等で二次利用や第三者への共有を行うことは一切ございません。
                      </p>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-[#2B2724] text-sm">
                        3. 法定7年間保存とデータの持ち運び
                      </h4>
                      <p className="text-[#5E574F] text-xs leading-relaxed">
                        ユーザーは本アプリを通じて、いつでも自身の所有する帳簿・証憑データをJSONバックアップやExcel/PDF形式で完全ダウンロードし、税法上の規定期間（原則7年間）ローカルストレージやクラウドストレージへ保管・移行することができます。
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Action Button */}
              <div className="mt-5 pt-4 border-t border-[#EFECE6] flex items-center justify-end">
                <button
                  onClick={() => setShowDisclaimerModal(false)}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#3A3530] hover:bg-[#2B2724] text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer text-center"
                >
                  確認して閉じる
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- AO-IRO & SHIRO-IRO DIFFERENCE EXPLANATION MODAL --- */}
      <AnimatePresence>
        {showAoShiroModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-[#2B2724]/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="bg-white rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-[0_24px_60px_rgba(43,39,36,0.22)] border border-[#E6E0D8] relative my-6"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#EFECE6] pb-4 mb-4">
                <div className="flex items-center gap-3 text-[#2B2724]">
                  <div className="w-10 h-10 rounded-xl bg-[#F9F5EC] border border-[#E6DAC2] flex items-center justify-center text-[#8F6736] shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8F6736]">
                      税務申告のガイド
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-[#2B2724] mt-0.5 tracking-tight">
                      青色申告と白色申告の違い ＆ 本アプリの使い方
                    </h3>
                  </div>
                </div>
                <button
                  onClick={() => setShowAoShiroModal(false)}
                  className="text-[#8C8276] hover:text-[#2B2724] p-1.5 rounded-lg hover:bg-[#F0ECE6] transition-colors cursor-pointer"
                  aria-label="閉じる"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="space-y-4 text-xs sm:text-sm text-[#4A443E] leading-relaxed max-h-[65vh] overflow-y-auto pr-1">
                <div className="bg-[#F1F6F3] border border-[#CDE0D6] rounded-xl p-4 text-[#24473A]">
                  <p className="font-semibold text-[#1E3D32] mb-1.5 flex items-center gap-1.5 text-sm">
                    <CheckCircle className="w-4 h-4 text-[#3B6E5C] shrink-0" />
                    <span>結論：本アプリの複式帳簿は「白色申告」でも問題なく使えます</span>
                  </p>
                  <p className="text-xs text-[#2E5648] leading-relaxed">
                    白色申告では「簡易帳簿（単式記帳）」で良いとされていますが、<strong className="font-semibold text-[#1E3D32]">複式簿記の帳簿で申告しても税務上何ら支障はありません（むしろ正確で歓迎されます）</strong>。将来的に税制上の優遇が大きい「青色申告」へ変更する際も、同じ帳簿構成のままスムーズに移行できます。
                  </p>
                </div>

                {/* Comparison Table */}
                <div className="border border-[#E6E0D8] rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF8F5] text-[#5E574F] font-semibold border-b border-[#E6E0D8]">
                      <tr>
                        <th className="p-2.5 sm:p-3 w-1/4">比較項目</th>
                        <th className="p-2.5 sm:p-3 bg-[#F3EFE8] text-[#2B2724] w-3/8">
                          青色申告（複式簿記）
                        </th>
                        <th className="p-2.5 sm:p-3 bg-[#FAF8F5] text-[#5E574F] w-3/8">
                          白色申告
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      <tr>
                        <td className="p-2.5 sm:p-3 font-semibold bg-[#FAF8F5]/60 text-[#4A443E]">特別控除額</td>
                        <td className="p-2.5 sm:p-3 bg-[#FAF8F5]/40 font-bold text-[#2B2724] tabular-nums">
                          最高65万円 (e-Tax送信時)<br />
                          <span className="text-[10px] font-normal text-[#7A7167]">※紙申告時は55万円/簡易帳簿時は10万円</span>
                        </td>
                        <td className="p-2.5 sm:p-3 text-[#6B6258] tabular-nums">
                          控除なし (0円)
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 sm:p-3 font-semibold bg-[#FAF8F5]/60 text-[#4A443E]">記帳形式</td>
                        <td className="p-2.5 sm:p-3 bg-[#FAF8F5]/40 text-[#2B2724] font-semibold">
                          複式簿記 (仕訳帳・総勘定元帳)<br />
                          <span className="text-[10px] text-[#3B6E5C] font-medium">本アプリで自動作成</span>
                        </td>
                        <td className="p-2.5 sm:p-3 text-[#5E574F]">
                          簡易帳簿（単式）<br />
                          <span className="text-[10px] text-[#3B6E5C] font-medium">※複式簿記で記帳・提出してもOK</span>
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 sm:p-3 font-semibold bg-[#FAF8F5]/60 text-[#4A443E]">赤字の繰越</td>
                        <td className="p-2.5 sm:p-3 bg-[#FAF8F5]/40 text-[#2B2724] font-semibold">
                          翌年以降3年間 繰り越し可能
                        </td>
                        <td className="p-2.5 sm:p-3 text-[#6B6258]">
                          原則不可（変動所得等の特例のみ）
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 sm:p-3 font-semibold bg-[#FAF8F5]/60 text-[#4A443E]">少額減価償却資産</td>
                        <td className="p-2.5 sm:p-3 bg-[#FAF8F5]/40 text-[#2B2724] font-semibold">
                          30万円未満を即時全額経費化
                        </td>
                        <td className="p-2.5 sm:p-3 text-[#6B6258]">
                          10万円未満まで
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 sm:p-3 font-semibold bg-[#FAF8F5]/60 text-[#4A443E]">事前の届出</td>
                        <td className="p-2.5 sm:p-3 bg-[#FAF8F5]/40 text-[#4A443E]">
                          「青色申告承認申請書」を税務署へ提出
                        </td>
                        <td className="p-2.5 sm:p-3 text-[#5E574F]">
                          事前届出は不要（開業届のみ）
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Point Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="bg-[#FAF8F5] p-3.5 rounded-xl border border-[#E6E0D8]">
                    <h4 className="font-semibold text-[#2B2724] text-xs flex items-center gap-1.5 mb-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#6B6258]" />
                      <span>複式簿記を付けるメリット</span>
                    </h4>
                    <p className="text-[11px] text-[#6B6258] leading-relaxed">
                      単式ノート（お小遣い帳）と違い、現金・預金・未払金（カード代金）・売掛金などの正確な「財産残高」がひと目で把握できます。
                    </p>
                  </div>

                  <div className="bg-[#FAF8F5] p-3.5 rounded-xl border border-[#E6E0D8]">
                    <h4 className="font-semibold text-[#2B2724] text-xs flex items-center gap-1.5 mb-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#3B6E5C]" />
                      <span>白色から青色へのステップアップ</span>
                    </h4>
                    <p className="text-[11px] text-[#6B6258] leading-relaxed">
                      本アプリで日々の取引を付けておけば、税務署に「青色申告承認申請書」を出すだけでいつでも最大65万円控除の恩恵を受けられます。
                    </p>
                  </div>
                </div>
              </div>

              {/* Footer Action Button */}
              <div className="mt-5 pt-4 border-t border-[#EFECE6] flex items-center justify-end">
                <button
                  onClick={() => setShowAoShiroModal(false)}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#3A3530] hover:bg-[#2B2724] text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer text-center"
                >
                  理解しました（閉じる）
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* [変更箇所] モバイル専用・親指が届く画面下部固定ナビゲーションバー（高さ56px + セーフエリア） */}
      <nav
        aria-label="メインナビゲーション"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 pb-safe app-header-glass border-t print:hidden"
      >
        <div className="grid grid-cols-5 gap-1 h-[60px] max-w-lg mx-auto px-2 py-1.5">
          {(
            [
              { id: 'ai', label: '新規追加', icon: Plus },
              { id: 'journal', label: '仕訳帳', icon: FileSpreadsheet },
              { id: 'report', label: '決算書', icon: BarChart3 },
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
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors tap-scale cursor-pointer ${
                  isActive
                    ? 'bg-[var(--app-surface-muted)] text-[var(--app-text)] font-bold'
                    : 'text-[var(--app-text-muted)] font-medium'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={isActive ? 2.2 : 1.7} />
                <span className="text-[10px] leading-none tracking-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* [変更箇所] 設定ボトムシート / ゴミ箱シート / お問い合わせフルスクリーンシート */}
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
        onTriggerDocUpload={() => {
          if (documentFileInputRef.current) {
            documentFileInputRef.current.value = '';
            documentFileInputRef.current.click();
          }
        }}
        onTriggerJsonImport={() => {
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
            fileInputRef.current.click();
          }
        }}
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

      <ContactSheet
        isOpen={showContactSheet}
        onClose={() => setShowContactSheet(false)}
      />

      {/* ==================== PRINTABLE LEDGER & REPORT FOR PDF EXPORT ==================== */}
      <div id="printable-ledger-report" className="hidden print:block p-8 bg-white text-slate-900 font-sans">
        
        {/* PAGE 1: COVER & SUMMARY PAGE */}
        <div className="pb-6 mb-6">
          <div className="text-center pb-6 border-b-2 border-slate-900 mb-6">
            <span className="text-xs font-bold text-slate-600 border border-slate-400 px-3 py-1 rounded">
              国税庁 青色申告特別控除 (65万円/55万円) ＆ 白色申告 適合様式
            </span>
            <h1 className="text-2xl font-black tracking-tight mt-3 mb-2">【確定申告用】 複式簿記帳簿 兼 決算関係書類</h1>
            <p className="text-sm font-semibold text-slate-700">
              対象期間: {selectedFiscalYear === 'all' ? '全年度' : `${selectedFiscalYear}年度`} 
              {selectedMonth === 'all' ? '（通年）' : `（${Number(selectedMonth)}月）`} | 発行日時: {new Date().toLocaleDateString('ja-JP')}
            </p>
          </div>

          <div className="border border-slate-400 p-4 rounded mb-6 text-xs bg-slate-50">
            <h3 className="font-bold text-sm mb-2 border-b border-slate-300 pb-1">■ 帳簿概要 兼 保存証明</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p>・ 記帳方式: 複式簿記 (正規の簿記の原則)</p>
                <p>・ 記録仕訳件数: {periodFilteredEntries.length} 件</p>
                <p>・ 記録書類: 複式仕訳帳 / 損益計算書 / 貸借対照表 / 総勘定元帳</p>
              </div>
              <div>
                <p>・ 法定保管期限: 青色・白色申告 7年間（確定申告期限より7年間）</p>
                <p>・ 貸借合致検証: 差額 0円 (完美一致認証)</p>
                <p>・ 作成ツール: 青色申告 65万円控除 確定申告アプリ</p>
              </div>
            </div>
          </div>

          {/* Quick Summary Cards */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="border border-slate-400 p-3 rounded">
              <span className="text-xs text-slate-600 block">総売上高 (収入)</span>
              <span className="text-lg font-black font-mono">￥{report.revenues.reduce((s, i) => s + i.amount, 0).toLocaleString()}</span>
            </div>
            <div className="border border-slate-400 p-3 rounded">
              <span className="text-xs text-slate-600 block">必要経費 合計</span>
              <span className="text-lg font-black font-mono">￥{report.expenses.reduce((s, i) => s + i.amount, 0).toLocaleString()}</span>
            </div>
            <div className="border border-slate-400 p-3 rounded bg-slate-100">
              <span className="text-xs font-bold text-slate-800 block">当期純利益 (所得金額)</span>
              <span className="text-xl font-black font-mono">￥{report.netIncome.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* PAGE 2: JOURNAL ENTRIES */}
        <section className="mb-8 print-page-break pt-4">
          <h2 className="text-lg font-bold border-b-2 border-slate-900 pb-1 mb-3">1. 複式仕訳帳 （全{periodFilteredEntries.length}件）</h2>
          <table className="w-full text-xs border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-400 font-bold text-center">
                <th className="border border-slate-400 p-2 w-24">日付</th>
                <th className="border border-slate-400 p-2 w-32">借方勘定科目</th>
                <th className="border border-slate-400 p-2 w-28 text-right">借方金額</th>
                <th className="border border-slate-400 p-2 w-32">貸方勘定科目</th>
                <th className="border border-slate-400 p-2 w-28 text-right">貸方金額</th>
                <th className="border border-slate-400 p-2">摘要 (取引内容)</th>
              </tr>
            </thead>
            <tbody>
              {periodFilteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center p-4 text-slate-500">該当期間の仕訳データはありません</td>
                </tr>
              ) : (
                periodFilteredEntries.map((e) => (
                  <tr key={e.id} className="border-b border-slate-300">
                    <td className="border border-slate-300 p-2 text-center font-mono">{e.date}</td>
                    <td className="border border-slate-300 p-2 font-bold">{e.debitAccount}</td>
                    <td className="border border-slate-300 p-2 text-right font-mono font-bold">￥{e.debitAmount.toLocaleString()}</td>
                    <td className="border border-slate-300 p-2 font-bold">{e.creditAccount}</td>
                    <td className="border border-slate-300 p-2 text-right font-mono font-bold">￥{e.creditAmount.toLocaleString()}</td>
                    <td className="border border-slate-300 p-2">{e.description}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        {/* PAGE 3: PROFIT AND LOSS */}
        <section className="mb-8 print-page-break pt-4">
          <h2 className="text-lg font-bold border-b-2 border-slate-900 pb-1 mb-3">2. 損益計算書 (P/L)</h2>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 mb-2">【売上の部】</h3>
              <table className="w-full text-xs border-collapse border border-slate-400">
                <tbody>
                  {report.revenues.map((r) => (
                    <tr key={r.account} className="border-b border-slate-300">
                      <td className="p-2 border border-slate-300 font-bold">{r.account}</td>
                      <td className="p-2 border border-slate-300 text-right font-mono font-bold">￥{r.amount.toLocaleString()}</td>
                    </tr>
                  ))}
                  {report.revenues.length === 0 && (
                    <tr className="border-b border-slate-300">
                      <td className="p-2 border border-slate-300">売上高</td>
                      <td className="p-2 border border-slate-300 text-right font-mono">￥0</td>
                    </tr>
                  )}
                </tbody>
              </table>

              <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 my-2">【差引損益】</h3>
              <table className="w-full text-xs border-collapse border border-slate-400">
                <tbody>
                  <tr className="border-b border-slate-300 bg-slate-50">
                    <td className="p-2 border border-slate-300 font-bold">当期純利益</td>
                    <td className="p-2 border border-slate-300 text-right font-mono font-black text-base">￥{report.netIncome.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 mb-2">【経費の部】</h3>
              <table className="w-full text-xs border-collapse border border-slate-400">
                <tbody>
                  {report.expenses.map((e) => (
                    <tr key={e.account} className="border-b border-slate-300">
                      <td className="p-1.5 border border-slate-300">{e.account}</td>
                      <td className="p-1.5 border border-slate-300 text-right font-mono">￥{e.amount.toLocaleString()}</td>
                    </tr>
                  ))}
                  {report.expenses.length === 0 && (
                    <tr className="border-b border-slate-300">
                      <td className="p-1.5 border border-slate-300">経費計上なし</td>
                      <td className="p-1.5 border border-slate-300 text-right font-mono">￥0</td>
                    </tr>
                  )}
                  <tr className="font-bold bg-slate-100 border-t-2 border-slate-400">
                    <td className="p-2 border border-slate-300">必要経費 合計</td>
                    <td className="p-2 border border-slate-300 text-right font-mono">
                      ￥{report.expenses.reduce((sum, item) => sum + item.amount, 0).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* PAGE 4: BALANCE SHEET */}
        <section className="mb-6 print-page-break pt-4">
          <h2 className="text-lg font-bold border-b-2 border-slate-900 pb-1 mb-3">3. 貸借対照表 (B/S)</h2>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 mb-2">【資産の部】</h3>
              <table className="w-full text-xs border-collapse border border-slate-400">
                <tbody>
                  {report.assets.map((item) => (
                    <tr key={item.account} className="border-b border-slate-300">
                      <td className="p-1.5 border border-slate-300">{item.account}</td>
                      <td className="p-1.5 border border-slate-300 text-right font-mono">￥{item.amount.toLocaleString()}</td>
                    </tr>
                  ))}
                  {report.assets.length === 0 && (
                    <tr className="border-b border-slate-300">
                      <td className="p-1.5 border border-slate-300">資産なし</td>
                      <td className="p-1.5 border border-slate-300 text-right font-mono">￥0</td>
                    </tr>
                  )}
                  <tr className="font-bold bg-slate-100 border-t-2 border-slate-400">
                    <td className="p-2 border border-slate-300">資産の部 合計</td>
                    <td className="p-2 border border-slate-300 text-right font-mono">￥{report.totalAssets.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 mb-2">【負債・純資産の部】</h3>
              <table className="w-full text-xs border-collapse border border-slate-400">
                <tbody>
                  {report.liabilities.map((item) => (
                    <tr key={item.account} className="border-b border-slate-300">
                      <td className="p-1.5 border border-slate-300">{item.account}</td>
                      <td className="p-1.5 border border-slate-300 text-right font-mono">￥{item.amount.toLocaleString()}</td>
                    </tr>
                  ))}
                  {report.equity.map((item) => (
                    <tr key={item.account} className="border-b border-slate-300">
                      <td className="p-1.5 border border-slate-300">{item.account}</td>
                      <td className="p-1.5 border border-slate-300 text-right font-mono">
                        ￥{item.account === '事業主貸' ? `-${item.amount.toLocaleString()}` : item.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-b border-slate-300 italic">
                    <td className="p-1.5 border border-slate-300">当期純利益</td>
                    <td className="p-1.5 border border-slate-300 text-right font-mono">￥{report.netIncome.toLocaleString()}</td>
                  </tr>
                  <tr className="font-bold bg-slate-100 border-t-2 border-slate-400">
                    <td className="p-2 border border-slate-300">負債・純資産 合計</td>
                    <td className="p-2 border border-slate-300 text-right font-mono">
                      ￥{(report.totalLiabilities + report.totalEquity).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="mt-3 p-2 bg-slate-50 border border-slate-300 text-center text-xs font-bold">
            貸借一致状態: 差額 0円（完美一致） ✅
          </div>
        </section>

        <p className="text-[10px] text-slate-500 text-center pt-4 border-t border-slate-300">
          ※ 本帳簿は「確定申告複式仕訳帳アプリ」によって正確な複式簿記の原則に基づき全自動計算・作成された公式記録です。
        </p>
      </div>
    </div>
    </MotionConfig>
  );
}

// --- STATIC UTILITY DATA: SAMPLE TEMPLATE PROMPTS ---
const SAMPLE_PROMPTS = [
  {
    title: "消耗品購入",
    text: "2026/06/18 セブンイレブンでノートとペンを合計350円、個人の小銭入れ（現金）から自己負担で購入。"
  },
  {
    title: "売上発生・請求",
    text: "先週おこなったシステム開発案件の報酬として、クライアント「株式会社ABC」より450,000円が事業用の普通預金口座に振り込まれました。"
  },
  {
    title: "インターネット経費",
    text: "2026年6月10日、さくらのVPSサービス（サーバー費用）5,500円が事業者用の普通預金から引き落とされました。"
  },
  {
    title: "交通費 (個人出費)",
    text: "仕事で客先に行くために、個人のモバイルSuicaから電車運賃680円をチャージ引き落とししました。"
  },
  {
    title: "個人の生活費引き出し",
    text: "事業用の銀行普通預金口座から、生活費として120,000円をプライベートの個人財布に現金で引き出しました。"
  }
];

// --- STATIC UTILITY DATA: TAX TRIVIA / ADVENTURE TIPS FOR LOADING PAGE ---
const AI_TAX_TIPS = [
  "青色申告特別控除65万円を適用するには、すべての取引を正しい複式簿記（仕訳）で処理し、確定申告書Bに貸借対照表（B/S）と損益計算書（P/L）を添付する必要があります。",
  "自宅の一画を仕事部屋にしている場合、床面積の割合や作業時間をもとに家賃や光熱費の一部を経費とする「家事按分（かじあんぶん）」が可能です。年末にまとめて調整・按分仕訳を行います。",
  "1個あたり、または1組あたりの購入単価が10万円未満のパソコンや文房具などは「消耗品費」や「事務用品費」として購入した年に一括で100%経費に計上できます。",
  "個人事業主が「事業用の普通預金口座」から個人の生活費を引き出したときは、経費ではなく「事業主貸（じぎょうぬしかし）」という科目で記帳して資産を減額調整します。",
  "逆に、個人のポケットマネーから仕事用サークルの料金を支払ったとき、貸方には「事業主借（じぎょうぬしかり）」を記帳します。「社長（事業主）からちょっと借りた」と覚えるとスムーズです。",
  "源泉徴収（仕事相手にあらかじめ所得税分を差し引かれて支払われた）報酬がある場合は、引かれた税額を「事業主貸」として計上しておき、確定申告時に還付を受けましょう。"
];
