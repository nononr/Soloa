import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, PanInfo } from 'motion/react';
import {
  X,
  Plus,
  Sparkles,
  FileUp,
  Edit3,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  ArrowLeftRight,
  Layers,
  Percent,
  Trash2,
} from 'lucide-react';
import { ACCOUNT_LIST, JournalEntry } from '../types';
import { playFeedback } from '../utils/soundEngine';

export type QuickEntryMode = 'manual' | 'ai' | 'file';

export interface AiSuggestionDraft {
  date: string;
  debitAccount: string;
  creditAccount: string;
  amount: number;
  description: string;
  explanation: string;
}

interface QuickEntrySheetProps {
  isOpen: boolean;
  initialMode?: QuickEntryMode;
  editingEntry?: JournalEntry | null;
  onClose: () => void;
  onRegisterEntry: (
    date: string,
    debitAccount: string,
    debitAmount: number,
    creditAccount: string,
    creditAmount: number,
    description: string,
    explanation?: string,
    isAi?: boolean
  ) => boolean;
  onUpdateEntry?: (updated: JournalEntry) => void;
  onDeleteEntry?: (id: string) => void;
  onTriggerDocUpload: () => void;
  onDropFile: (file: File) => void;
  isFileLoading: boolean;
  parsedFileName: string | null;
  fileParseError: string | null;
  samplePrompts: { title: string; text: string }[];
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const PRESETS = [
  { label: '経費（現金）', debit: '消耗品費', credit: '現金' },
  { label: '経費（口座）', debit: '通信費', credit: '普通預金' },
  { label: '売上入金', debit: '普通預金', credit: '売上' },
  { label: '生活費引出', debit: '事業主貸', credit: '普通預金' },
];

export const QuickEntrySheet: React.FC<QuickEntrySheetProps> = ({
  isOpen,
  initialMode = 'manual',
  editingEntry = null,
  onClose,
  onRegisterEntry,
  onUpdateEntry,
  onDeleteEntry,
  onTriggerDocUpload,
  onDropFile,
  isFileLoading,
  parsedFileName,
  fileParseError,
  samplePrompts,
  onNotify,
}) => {
  const [mode, setMode] = useState<QuickEntryMode>(initialMode);

  // Manual / Edit fields
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [amountStr, setAmountStr] = useState('');
  const [debitAccount, setDebitAccount] = useState('消耗品費');
  const [creditAccount, setCreditAccount] = useState('現金');
  const [description, setDescription] = useState('');
  const [taxSplitMode, setTaxSplitMode] = useState<'none' | '10' | '8'>('none');

  // AI fields
  const [prompt, setPrompt] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<AiSuggestionDraft | null>(null);

  // File drag state
  const [isDragging, setIsDragging] = useState(false);

  const assetsGroup = ACCOUNT_LIST.filter(a => a.type === 'asset');
  const liabilitiesGroup = ACCOUNT_LIST.filter(a => a.type === 'liability');
  const equityGroup = ACCOUNT_LIST.filter(a => a.type === 'equity');
  const revenueGroup = ACCOUNT_LIST.filter(a => a.type === 'revenue');
  const expenseGroup = ACCOUNT_LIST.filter(a => a.type === 'expense');

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setMode('manual');
      setDate(editingEntry.date);
      setAmountStr(String(editingEntry.debitAmount));
      setDebitAccount(editingEntry.debitAccount);
      setCreditAccount(editingEntry.creditAccount);
      setDescription(editingEntry.description);
      setTaxSplitMode('none');
    } else {
      setMode(initialMode);
      setDate(new Date().toISOString().split('T')[0]);
      setAmountStr('');
      setDebitAccount('消耗品費');
      setCreditAccount('現金');
      setDescription('');
      setTaxSplitMode('none');
      setAiError(null);
    }
  }, [isOpen, initialMode, editingEntry]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playFeedback('sheetClose');
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleClose = () => {
    playFeedback('sheetClose');
    onClose();
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 100 || info.velocity.y > 380) {
      handleClose();
    }
  };

  const numericAmount = Number(amountStr) || 0;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      onNotify('金額には1円以上の数値を入力してください。', 'error');
      return;
    }

    if (editingEntry && onUpdateEntry) {
      onUpdateEntry({
        ...editingEntry,
        date,
        debitAccount,
        debitAmount: numericAmount,
        creditAccount,
        creditAmount: numericAmount,
        description: description.trim() || `${debitAccount}支払代金`,
      });
      onClose();
      return;
    }

    // 税抜2行分離記帳（現金・預金残高の合計を完全一致させたまま仮払消費税を資産計上）
    if (taxSplitMode !== 'none') {
      const rate = taxSplitMode === '10' ? 1.1 : 1.08;
      const base = Math.floor(numericAmount / rate);
      const tax = numericAmount - base;
      const baseDesc = description.trim() || `${debitAccount}支払代金`;

      if (base > 0 && tax > 0) {
        const ok1 = onRegisterEntry(
          date,
          debitAccount,
          base,
          creditAccount,
          base,
          `${baseDesc}（本体額）`,
          `税込¥${numericAmount.toLocaleString()}から${taxSplitMode}%消費税を税抜2行分離記帳しました。`,
          false
        );
        const ok2 = onRegisterEntry(
          date,
          '仮払消費税',
          tax,
          creditAccount,
          tax,
          `${baseDesc}（仮払消費税 ${taxSplitMode}%）`,
          `税抜経理の仮払消費税（流動資産）として計上。貸方合計は税込¥${numericAmount.toLocaleString()}と一致します。`,
          false
        );
        if (ok1 && ok2) {
          onNotify(`本体 ¥${base.toLocaleString()} と 仮払消費税 ¥${tax.toLocaleString()} を2行で記帳しました！`, 'success');
          onClose();
        }
        return;
      }
    }

    const ok = onRegisterEntry(
      date,
      debitAccount,
      numericAmount,
      creditAccount,
      numericAmount,
      description.trim() || `${debitAccount}支払代金`,
      '手動登録された仕訳です。',
      false
    );
    if (ok) {
      onClose();
    }
  };

  const handleAiAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setIsAiLoading(true);
    setAiError(null);
    setAiDraft(null);
    playFeedback('tap');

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
      setAiDraft(data.journal);
      onNotify('AIが仕訳候補を作成しました。内容を確認してください。', 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI仕訳の生成中にエラーが発生しました。';
      setAiError(msg);
      onNotify('仕訳判定でエラーが発生しました。', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleRegisterAiTaxSeparated = (ratePercent: 10 | 8) => {
    if (!aiDraft || aiDraft.amount <= 0) return;
    const total = aiDraft.amount;
    const base = Math.floor(total / (1 + ratePercent / 100));
    const tax = total - base;
    const cleanDesc = aiDraft.description.replace(/（内消費税.*?）/g, '').trim();

    if (base <= 0 || tax <= 0) {
      onNotify('消費税分離できる金額ではありません。', 'error');
      return;
    }

    const ok1 = onRegisterEntry(
      aiDraft.date,
      aiDraft.debitAccount,
      base,
      aiDraft.creditAccount,
      base,
      `${cleanDesc}（本体額）`,
      aiDraft.explanation,
      true
    );
    const ok2 = onRegisterEntry(
      aiDraft.date,
      '仮払消費税',
      tax,
      aiDraft.creditAccount,
      tax,
      `${cleanDesc}（仮払消費税 ${ratePercent}%）`,
      `税込¥${total.toLocaleString()}から${ratePercent}%消費税を税抜2行分離記帳（流動資産・仮払消費税）。`,
      true
    );
    if (ok1 && ok2) {
      setAiDraft(null);
      setPrompt('');
      onNotify(`本体 ¥${base.toLocaleString()} ＋ 仮払消費税 ¥${tax.toLocaleString()} を2行で記帳しました！`, 'success');
      onClose();
    }
  };

  const handleAppendTaxNoteOnly = (ratePercent: 10 | 8) => {
    if (!aiDraft || aiDraft.amount <= 0) return;
    const total = aiDraft.amount;
    const base = Math.floor(total / (1 + ratePercent / 100));
    const tax = total - base;
    const cleanDesc = aiDraft.description.replace(/（内消費税.*?）/g, '').trim();
    setAiDraft({
      ...aiDraft,
      // 税込経理では仕訳金額をそのまま保持し、現金・預金残高の不一致を防ぐ
      description: `${cleanDesc}（内消費税 ¥${tax.toLocaleString()} [${ratePercent}%]・税込経理）`,
      explanation: `税込¥${total.toLocaleString()}（本体¥${base.toLocaleString()} / 消費税${ratePercent}% ¥${tax.toLocaleString()}）を税込経理で記録します。`,
    });
    onNotify(`税込金額（¥${total.toLocaleString()}）を保ったまま内消費税メモを追記しました。`, 'info');
  };

  const renderAccountOptGroups = (expenseFirst: boolean) => (
    <>
      {expenseFirst ? (
        <>
          <optgroup label="経費の部">
            {expenseGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
          <optgroup label="資産の部">
            {assetsGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
          <optgroup label="純資産（事業主勘定）">
            {equityGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
          <optgroup label="負債の部">
            {liabilitiesGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
          <optgroup label="売上・収入">
            {revenueGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
        </>
      ) : (
        <>
          <optgroup label="資産の部">
            {assetsGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
          <optgroup label="売上・収入">
            {revenueGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
          <optgroup label="純資産（事業主勘定）">
            {equityGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
          <optgroup label="負債の部">
            {liabilitiesGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
          <optgroup label="経費の部">
            {expenseGroup.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}
          </optgroup>
        </>
      )}
    </>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingEntry ? '仕訳を編集' : '仕訳を記帳'}
        >
          {/* 暗いオーバーレイ */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* ボトムシート本体 */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0, bottom: 0.3 }}
            onDragEnd={handleDragEnd}
            className="relative z-10 w-full max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border-t sm:border shadow-[0_-16px_48px_rgba(0,0,0,0.24)] app-surface overflow-hidden"
          >
            {/* ドラッグハンドル（モバイル） */}
            <div className="pt-3 pb-1 flex justify-center shrink-0 sm:hidden cursor-grab active:cursor-grabbing">
              <div className="w-11 h-1.5 rounded-full bg-[var(--app-border-strong)]" />
            </div>

            {/* ヘッダー */}
            <div className="flex items-center justify-between px-5 pt-2 sm:pt-5 pb-3.5 border-b border-[var(--app-border)] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] flex items-center justify-center shrink-0">
                  {editingEntry ? <Edit3 className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-[var(--app-text)]">
                    {editingEntry ? '仕訳を編集' : 'かんたん記帳'}
                  </h2>
                  <p className="text-xs text-[var(--app-text-muted)]">
                    {editingEntry ? '日付・金額・科目・摘要を修正できます' : '手入力・AI文章・領収書読込を切り替え'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
                aria-label="閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 3モード切替セグメント（新規作成時のみ表示） */}
            {!editingEntry && (
              <div className="px-5 pt-4 pb-1 shrink-0">
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--app-surface-muted)] border border-[var(--app-border)]">
                  {(
                    [
                      { id: 'manual', label: '手入力', icon: Edit3 },
                      { id: 'ai', label: 'AI文章', icon: Sparkles },
                      { id: 'file', label: '書類読込', icon: FileUp },
                    ] as const
                  ).map(tab => {
                    const Icon = tab.icon;
                    const active = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setMode(tab.id);
                        }}
                        className={`min-h-[42px] px-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all tap-scale cursor-pointer ${
                          active
                            ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-sm border border-[var(--app-border)]'
                            : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* コンテンツ本体 */}
            {mode === 'manual' && (
              <form onSubmit={handleManualSubmit} className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
                  {/* クイックプリセット（新規時） */}
                  {!editingEntry && (
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[var(--app-text-muted)]">
                        よく使うパターン
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {PRESETS.map(p => {
                          const isSelected = debitAccount === p.debit && creditAccount === p.credit;
                          return (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => {
                                playFeedback('tap');
                                setDebitAccount(p.debit);
                                setCreditAccount(p.credit);
                              }}
                              className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-semibold tap-scale cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[var(--app-accent)] text-[var(--app-accent-text)] border-[var(--app-accent)]'
                                  : 'bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)] border-[var(--app-border)] hover:bg-[var(--app-surface-muted)]'
                              }`}
                            >
                              {p.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 金額（主役・大きく入力しやすく） */}
                  <div className="space-y-1.5">
                    <label htmlFor="qe-amount" className="block text-xs font-semibold text-[var(--app-text-secondary)]">
                      金額 (円) <span className="text-[var(--app-clay)]">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-mono font-bold text-[var(--app-text-muted)]">
                        ¥
                      </span>
                      <input
                        id="qe-amount"
                        type="number"
                        required
                        min="1"
                        inputMode="numeric"
                        placeholder="0"
                        value={amountStr}
                        onChange={(e) => setAmountStr(e.target.value)}
                        className="w-full h-[56px] pl-10 pr-4 rounded-2xl app-input font-mono tabular-nums text-2xl font-bold text-[var(--app-text)]"
                      />
                    </div>
                  </div>

                  {/* 取引日付 */}
                  <div className="space-y-1.5">
                    <label htmlFor="qe-date" className="block text-xs font-semibold text-[var(--app-text-secondary)]">
                      取引日付 <span className="text-[var(--app-clay)]">*</span>
                    </label>
                    <input
                      id="qe-date"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full h-[48px] px-4 rounded-xl app-input font-mono tabular-nums font-semibold"
                    />
                  </div>

                  {/* 借方・貸方科目（入れ替えボタン付き） */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                        借方・貸方（複式仕訳）
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setDebitAccount(creditAccount);
                          setCreditAccount(debitAccount);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] bg-[var(--app-surface-subtle)] border border-[var(--app-border)] inline-flex items-center gap-1 tap-scale cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>左右入替</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="qe-debit" className="block text-xs font-medium text-[var(--app-text-muted)]">
                          借方（費用・入金先）
                        </label>
                        <select
                          id="qe-debit"
                          value={debitAccount}
                          onChange={(e) => setDebitAccount(e.target.value)}
                          className="w-full h-[48px] px-3.5 rounded-xl app-input font-semibold"
                        >
                          {renderAccountOptGroups(true)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="qe-credit" className="block text-xs font-medium text-[var(--app-text-muted)]">
                          貸方（支払元・売上）
                        </label>
                        <select
                          id="qe-credit"
                          value={creditAccount}
                          onChange={(e) => setCreditAccount(e.target.value)}
                          className="w-full h-[48px] px-3.5 rounded-xl app-input font-semibold"
                        >
                          {renderAccountOptGroups(false)}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* 摘要・メモ */}
                  <div className="space-y-1.5">
                    <label htmlFor="qe-desc" className="block text-xs font-semibold text-[var(--app-text-secondary)]">
                      摘要・取引先メモ
                    </label>
                    <input
                      id="qe-desc"
                      type="text"
                      placeholder="例：文具購入、カフェ打合せ、デザイン売上など"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full h-[48px] px-4 rounded-xl app-input"
                    />
                  </div>

                  {/* 税抜2行分離オプション（新規登録時のみ） */}
                  {!editingEntry && (
                    <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--app-text)] flex items-center gap-1.5">
                          <Percent className="w-3.5 h-3.5 text-[var(--app-ochre)]" />
                          <span>消費税の経理方式</span>
                        </span>
                        <span className="text-[11px] text-[var(--app-text-muted)]">
                          {taxSplitMode === 'none' ? '税込1行で記帳' : '本体＋仮払消費税の2行記帳'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'none', label: '税込（標準）' },
                            { id: '10', label: '税抜 10%' },
                            { id: '8', label: '税抜 8%' },
                          ] as const
                        ).map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              playFeedback('tap');
                              setTaxSplitMode(opt.id);
                            }}
                            className={`min-h-[40px] px-2 rounded-xl border text-xs font-semibold tap-scale cursor-pointer ${
                              taxSplitMode === opt.id
                                ? 'bg-[var(--app-accent)] text-[var(--app-accent-text)] border-[var(--app-accent)]'
                                : 'bg-[var(--app-surface)] text-[var(--app-text-secondary)] border-[var(--app-border)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      {taxSplitMode !== 'none' && numericAmount > 0 && (
                        <p className="text-xs text-[var(--app-text-secondary)] font-mono tabular-nums pt-0.5">
                          本体 ¥{Math.floor(numericAmount / (taxSplitMode === '10' ? 1.1 : 1.08)).toLocaleString()} ＋ 仮払消費税 ¥{(numericAmount - Math.floor(numericAmount / (taxSplitMode === '10' ? 1.1 : 1.08))).toLocaleString()} ＝ 合計 ¥{numericAmount.toLocaleString()}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* 下部固定の親指操作フッター */}
                <div className="shrink-0 px-5 py-3.5 pb-safe border-t border-[var(--app-border)] bg-[var(--app-surface)] flex items-center gap-2.5">
                  {editingEntry && onDeleteEntry && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEntry(editingEntry.id);
                        onClose();
                      }}
                      className="min-h-[50px] px-4 rounded-2xl border border-[var(--app-clay-border)] bg-[var(--app-clay-bg)] text-[var(--app-clay)] font-semibold text-sm inline-flex items-center justify-center gap-1.5 tap-scale cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>削除</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex-1 min-h-[50px] px-5 rounded-2xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-base flex items-center justify-center gap-2 tap-scale cursor-pointer shadow-sm"
                  >
                    <CheckCircle className="w-5 h-5" />
                    <span>{editingEntry ? '変更を保存する' : '仕訳を登録する'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* AI文章仕訳モード */}
            {mode === 'ai' && !editingEntry && (
              <div className="flex-1 overflow-y-auto px-5 py-5 pb-safe space-y-5">
                <form onSubmit={handleAiAnalyze} className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="qe-ai-prompt" className="block text-xs font-semibold text-[var(--app-text-secondary)]">
                      取引メモを自然な日本語で入力
                    </label>
                    <textarea
                      id="qe-ai-prompt"
                      rows={3}
                      placeholder="例：6月18日、カフェで取引先と打ち合わせ。現金で1,320円支払った。"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-2xl app-input resize-none leading-relaxed"
                    />
                  </div>

                  {/* サンプルチップ */}
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {samplePrompts.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setPrompt(s.text);
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] border border-[var(--app-border)] text-xs font-semibold text-[var(--app-text-secondary)] whitespace-nowrap shrink-0 tap-scale cursor-pointer"
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={isAiLoading || !prompt.trim()}
                    className="w-full min-h-[50px] px-5 rounded-2xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-base flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed tap-scale cursor-pointer"
                  >
                    {isAiLoading ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>AIが仕訳を解析中...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>文章から仕訳を作成する</span>
                      </>
                    )}
                  </button>
                </form>

                {aiError && (
                  <div className="p-4 rounded-2xl border border-[var(--app-clay-border)] bg-[var(--app-clay-bg)] text-[var(--app-clay)] text-sm flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>{aiError}</span>
                  </div>
                )}

                {aiDraft && !isAiLoading && (
                  <div className="rounded-2xl border border-[var(--app-border-strong)] bg-[var(--app-surface-subtle)] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--app-sage)] flex items-center gap-1.5">
                        <CheckCircle className="w-4 h-4" />
                        <span>AI仕訳候補（編集して登録できます）</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">日付</label>
                        <input
                          type="date"
                          value={aiDraft.date}
                          onChange={(e) => setAiDraft({ ...aiDraft, date: e.target.value })}
                          className="w-full h-[46px] px-3.5 rounded-xl app-input font-mono tabular-nums font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">金額 (円)</label>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={aiDraft.amount || ''}
                          onChange={(e) => setAiDraft({ ...aiDraft, amount: Number(e.target.value) || 0 })}
                          className="w-full h-[46px] px-3.5 rounded-xl app-input font-mono tabular-nums text-lg font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">借方科目</label>
                        <select
                          value={aiDraft.debitAccount}
                          onChange={(e) => setAiDraft({ ...aiDraft, debitAccount: e.target.value })}
                          className="w-full h-[46px] px-3 rounded-xl app-input font-semibold"
                        >
                          {renderAccountOptGroups(true)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">貸方科目</label>
                        <select
                          value={aiDraft.creditAccount}
                          onChange={(e) => setAiDraft({ ...aiDraft, creditAccount: e.target.value })}
                          className="w-full h-[46px] px-3 rounded-xl app-input font-semibold"
                        >
                          {renderAccountOptGroups(false)}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">摘要</label>
                      <input
                        type="text"
                        value={aiDraft.description}
                        onChange={(e) => setAiDraft({ ...aiDraft, description: e.target.value })}
                        className="w-full h-[46px] px-3.5 rounded-xl app-input"
                      />
                    </div>

                    {aiDraft.explanation && (
                      <p className="text-xs text-[var(--app-text-secondary)] bg-[var(--app-surface)] p-3 rounded-xl border border-[var(--app-border)] leading-relaxed">
                        {aiDraft.explanation}
                      </p>
                    )}

                    {/* 正しい消費税処理オプション */}
                    <div className="space-y-2 pt-1">
                      <span className="text-[11px] font-semibold text-[var(--app-text-muted)] flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5" />
                        <span>消費税オプション（残高ズレ防止対応）</span>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleAppendTaxNoteOnly(10)}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold text-[var(--app-text-secondary)] tap-scale cursor-pointer"
                        >
                          税込メモ追記 (10%)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRegisterAiTaxSeparated(10)}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--app-sage-border)] bg-[var(--app-sage-bg)] text-xs font-semibold text-[var(--app-sage)] tap-scale cursor-pointer"
                        >
                          税抜10%で2行記帳
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRegisterAiTaxSeparated(8)}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--app-ochre-border)] bg-[var(--app-ochre-bg)] text-xs font-semibold text-[var(--app-ochre)] tap-scale cursor-pointer"
                        >
                          税抜8%で2行記帳
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const ok = onRegisterEntry(
                          aiDraft.date,
                          aiDraft.debitAccount,
                          aiDraft.amount,
                          aiDraft.creditAccount,
                          aiDraft.amount,
                          aiDraft.description,
                          aiDraft.explanation,
                          true
                        );
                        if (ok) {
                          setAiDraft(null);
                          setPrompt('');
                          onClose();
                        }
                      }}
                      className="w-full min-h-[50px] px-5 rounded-2xl bg-[var(--app-sage)] text-white font-bold text-base flex items-center justify-center gap-2 tap-scale cursor-pointer"
                    >
                      <Plus className="w-5 h-5" />
                      <span>この仕訳を帳簿に登録する</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 領収書・書類読込モード */}
            {mode === 'file' && !editingEntry && (
              <div className="flex-1 overflow-y-auto px-5 py-6 pb-safe space-y-4">
                <div
                  onClick={() => {
                    playFeedback('tap');
                    onTriggerDocUpload();
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) {
                      onDropFile(file);
                    }
                  }}
                  className={`min-h-[220px] p-6 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center gap-3.5 cursor-pointer transition-colors tap-scale ${
                    isDragging
                      ? 'border-[var(--app-accent)] bg-[var(--app-surface-muted)]'
                      : 'border-[var(--app-border-strong)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)]'
                  }`}
                >
                  {isFileLoading ? (
                    <>
                      <RefreshCw className="w-8 h-8 text-[var(--app-accent)] animate-spin" />
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-[var(--app-text)]">
                          「{parsedFileName}」をAI解析中...
                        </p>
                        <p className="text-xs text-[var(--app-text-muted)]">
                          金額・日付・店舗名を自動で読み取っています
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="w-14 h-14 rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)] flex items-center justify-center text-[var(--app-accent)] shadow-sm">
                        <FileUp className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-base font-bold text-[var(--app-text)]">
                          タップして領収書・書類を選択
                        </p>
                        <p className="text-xs text-[var(--app-text-secondary)]">
                          写真 (.jpg / .png) ・ 請求書PDF ・ Excel (.xlsx) ・ CSV
                        </p>
                      </div>
                      <span className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-text-secondary)]">
                        証憑保管庫（7年保存）にも同時保存
                      </span>
                    </>
                  )}
                </div>

                {fileParseError && (
                  <div className="p-4 rounded-2xl border border-[var(--app-clay-border)] bg-[var(--app-clay-bg)] text-[var(--app-clay)] text-sm flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>{fileParseError}</span>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
