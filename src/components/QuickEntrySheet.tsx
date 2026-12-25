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
import { apiUrl, aiRequestHeaders, AiQuotaStatus } from '../utils/api';
import { useI18n } from '../i18n/translations';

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
  aiQuota?: AiQuotaStatus | null;
  onQuotaUpdate?: (quota: AiQuotaStatus) => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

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
  aiQuota = null,
  onQuotaUpdate,
  onNotify,
}) => {
  const { lang, t, accountName, accountGroupLabel } = useI18n();
  const [mode, setMode] = useState<QuickEntryMode>(initialMode);

  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [amountStr, setAmountStr] = useState('');
  const [debitAccount, setDebitAccount] = useState('消耗品費');
  const [creditAccount, setCreditAccount] = useState('現金');
  const [description, setDescription] = useState('');
  const [taxSplitMode, setTaxSplitMode] = useState<'none' | '10' | '8'>('none');

  const [prompt, setPrompt] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<AiSuggestionDraft | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const assetsGroup = ACCOUNT_LIST.filter((a) => a.type === 'asset');
  const liabilitiesGroup = ACCOUNT_LIST.filter((a) => a.type === 'liability');
  const equityGroup = ACCOUNT_LIST.filter((a) => a.type === 'equity');
  const revenueGroup = ACCOUNT_LIST.filter((a) => a.type === 'revenue');
  const expenseGroup = ACCOUNT_LIST.filter((a) => a.type === 'expense');

  const presets = [
    { label: t.qePresetExpenseCash, debit: '消耗品費', credit: '現金' },
    { label: t.qePresetExpenseBank, debit: '通信費', credit: '普通預金' },
    { label: t.qePresetSales, debit: '普通預金', credit: '売上' },
    { label: t.qePresetDrawings, debit: '事業主貸', credit: '普通預金' },
  ];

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
      onNotify(t.qeAmountLabel, 'error');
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
        description: description.trim() || accountName(debitAccount),
      });
      onClose();
      return;
    }

    if (taxSplitMode !== 'none') {
      const rate = taxSplitMode === '10' ? 1.1 : 1.08;
      const base = Math.floor(numericAmount / rate);
      const tax = numericAmount - base;
      const baseDesc = description.trim() || accountName(debitAccount);
      const baseSuffix = lang === 'en' ? ' (Base)' : lang === 'ko' ? '（본체액）' : lang === 'zh' ? '（本体额）' : '（本体額）';
      const splitNote =
        lang === 'en'
          ? `Tax-exclusive split (${taxSplitMode}%)`
          : lang === 'ko'
            ? `부가세 별도 2행 분리 (${taxSplitMode}%)`
            : lang === 'zh'
              ? `不含税两行拆分（${taxSplitMode}%）`
              : `税抜2行分離（${taxSplitMode}%）`;
      const taxNote =
        lang === 'en'
          ? `Input Consumption Tax ${taxSplitMode}%`
          : lang === 'ko'
            ? `선급소비세 ${taxSplitMode}%`
            : lang === 'zh'
              ? `暂付消费税 ${taxSplitMode}%`
              : `仮払消費税 ${taxSplitMode}%`;

      if (base > 0 && tax > 0) {
        const ok1 = onRegisterEntry(
          date,
          debitAccount,
          base,
          creditAccount,
          base,
          `${baseDesc}${baseSuffix}`,
          splitNote,
          false
        );
        const ok2 = onRegisterEntry(
          date,
          '仮払消費税',
          tax,
          creditAccount,
          tax,
          `${baseDesc}（${accountName('仮払消費税')} ${taxSplitMode}%）`,
          taxNote,
          false
        );
        if (ok1 && ok2) {
          onNotify(t.qeTaxBreakdown(base.toLocaleString(), tax.toLocaleString(), numericAmount.toLocaleString()), 'success');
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
      description.trim() || accountName(debitAccount),
      '',
      false
    );
    if (ok) onClose();
  };

  const handleAiAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setIsAiLoading(true);
    setAiError(null);
    setAiDraft(null);
    playFeedback('tap');

    try {
      const res = await fetch(apiUrl('/api/suggest-journal'), {
        method: 'POST',
        headers: aiRequestHeaders(),
        body: JSON.stringify({
          prompt,
          currentDate: new Date().toISOString().split('T')[0],
          language: lang,
        }),
      });
      const data = await res.json();
      if (data?.quota && onQuotaUpdate) {
        onQuotaUpdate(data.quota);
      }
      if (!res.ok || !data.success) {
        throw new Error(data.error || t.contactErrGeneric);
      }
      setAiDraft(data.journal);
      onNotify(t.qeAiDraftHeader, 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.contactErrGeneric;
      setAiError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleRegisterAiTaxSeparated = (ratePercent: 10 | 8) => {
    if (!aiDraft || aiDraft.amount <= 0) return;
    const total = aiDraft.amount;
    const base = Math.floor(total / (1 + ratePercent / 100));
    const tax = total - base;
    const cleanDesc = aiDraft.description.replace(/（内消費税.*?）|\(Tax.*?\)/g, '').trim();
    const baseSuffix = lang === 'en' ? ' (Base)' : lang === 'ko' ? '（본체액）' : lang === 'zh' ? '（本体额）' : '（本体額）';
    const taxNote =
      lang === 'en'
        ? `Input Consumption Tax ${ratePercent}%`
        : lang === 'ko'
          ? `선급소비세 ${ratePercent}%`
          : lang === 'zh'
            ? `暂付消费税 ${ratePercent}%`
            : `仮払消費税 ${ratePercent}%`;
    if (base <= 0 || tax <= 0) return;

    const ok1 = onRegisterEntry(
      aiDraft.date,
      aiDraft.debitAccount,
      base,
      aiDraft.creditAccount,
      base,
      `${cleanDesc}${baseSuffix}`,
      aiDraft.explanation,
      true
    );
    const ok2 = onRegisterEntry(
      aiDraft.date,
      '仮払消費税',
      tax,
      aiDraft.creditAccount,
      tax,
      `${cleanDesc}（${accountName('仮払消費税')} ${ratePercent}%）`,
      taxNote,
      true
    );
    if (ok1 && ok2) {
      setAiDraft(null);
      setPrompt('');
      onNotify(t.qeTaxBreakdown(base.toLocaleString(), tax.toLocaleString(), total.toLocaleString()), 'success');
      onClose();
    }
  };

  const handleAppendTaxNoteOnly = (ratePercent: 10 | 8) => {
    if (!aiDraft || aiDraft.amount <= 0) return;
    const total = aiDraft.amount;
    const base = Math.floor(total / (1 + ratePercent / 100));
    const tax = total - base;
    const cleanDesc = aiDraft.description.replace(/（内消費税.*?）|\(Tax.*?\)/g, '').trim();
    const note =
      lang === 'ja'
        ? `（内消費税 ¥${tax.toLocaleString()} [${ratePercent}%]）`
        : `(Tax ¥${tax.toLocaleString()} [${ratePercent}%])`;
    setAiDraft({
      ...aiDraft,
      description: `${cleanDesc} ${note}`,
    });
    onNotify(t.qeAiTaxMemo10, 'info');
  };

  const renderAccountOptGroups = (expenseFirst: boolean) => (
    <>
      {expenseFirst ? (
        <>
          <optgroup label={accountGroupLabel('expense')}>
            {expenseGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
          <optgroup label={accountGroupLabel('asset')}>
            {assetsGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
          <optgroup label={accountGroupLabel('equity')}>
            {equityGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
          <optgroup label={accountGroupLabel('liability')}>
            {liabilitiesGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
          <optgroup label={accountGroupLabel('revenue')}>
            {revenueGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
        </>
      ) : (
        <>
          <optgroup label={accountGroupLabel('asset')}>
            {assetsGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
          <optgroup label={accountGroupLabel('revenue')}>
            {revenueGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
          <optgroup label={accountGroupLabel('equity')}>
            {equityGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
          <optgroup label={accountGroupLabel('liability')}>
            {liabilitiesGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
          </optgroup>
          <optgroup label={accountGroupLabel('expense')}>
            {expenseGroup.map((a) => <option key={a.name} value={a.name}>{accountName(a.name)}</option>)}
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
          aria-label={editingEntry ? t.qeEditTitle : t.qeNewTitle}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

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
            <div className="pt-3 pb-1 flex justify-center shrink-0 sm:hidden cursor-grab active:cursor-grabbing">
              <div className="w-11 h-1.5 rounded-full bg-[var(--app-border-strong)]" />
            </div>

            <div className="flex items-center justify-between px-5 pt-2 sm:pt-5 pb-3.5 border-b border-[var(--app-border)] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] flex items-center justify-center shrink-0">
                  {editingEntry ? <Edit3 className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-[var(--app-text)]">
                    {editingEntry ? t.qeEditTitle : t.qeNewTitle}
                  </h2>
                  <p className="text-xs text-[var(--app-text-muted)]">
                    {editingEntry ? t.qeEditSubtitle : t.qeNewSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
                aria-label={t.cancelBtn}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!editingEntry && (
              <div className="px-5 pt-3.5 pb-2.5 shrink-0">
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--app-surface-muted)] border border-[var(--app-border)]">
                  {(
                    [
                      { id: 'manual', label: t.qeTabManual, icon: Edit3 },
                      { id: 'ai', label: t.qeTabAi, icon: Sparkles },
                      { id: 'file', label: t.qeTabFile, icon: FileUp },
                    ] as const
                  ).map((tab) => {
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

            {mode === 'manual' && (
              <form onSubmit={handleManualSubmit} className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto px-5 pt-4 pb-8 space-y-5">
                  {editingEntry && editingEntry.debitAmount !== editingEntry.creditAmount && (
                    <div
                      role="alert"
                      className="rounded-xl p-3.5 border flex items-start gap-2.5 text-xs leading-relaxed"
                      style={{
                        backgroundColor: 'var(--app-clay-bg)',
                        borderColor: 'var(--app-clay-border)',
                        color: 'var(--app-clay)',
                      }}
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-bold">
                          {lang === 'en'
                            ? `Unbalanced entry: Debit ¥${editingEntry.debitAmount.toLocaleString()} ≠ Credit ¥${editingEntry.creditAmount.toLocaleString()} (Diff ¥${(editingEntry.debitAmount - editingEntry.creditAmount).toLocaleString()})`
                            : lang === 'ko'
                              ? `금액 불일치 분개: 차변 ¥${editingEntry.debitAmount.toLocaleString()} ≠ 대변 ¥${editingEntry.creditAmount.toLocaleString()} (차액 ¥${(editingEntry.debitAmount - editingEntry.creditAmount).toLocaleString()})`
                              : lang === 'zh'
                                ? `金额不一致分录：借方 ¥${editingEntry.debitAmount.toLocaleString()} ≠ 贷方 ¥${editingEntry.creditAmount.toLocaleString()}（差额 ¥${(editingEntry.debitAmount - editingEntry.creditAmount).toLocaleString()}）`
                                : `貸借金額が不一致の仕訳です：借方 ¥${editingEntry.debitAmount.toLocaleString()} ≠ 貸方 ¥${editingEntry.creditAmount.toLocaleString()}（差額 ¥${(editingEntry.debitAmount - editingEntry.creditAmount).toLocaleString()}）`}
                        </strong>
                        <span className="opacity-90 block mt-0.5">
                          {lang === 'en'
                            ? 'Enter the correct unified amount below and save to resolve this imbalance.'
                            : lang === 'ko'
                              ? '아래에 올바른 금액을 입력하고 저장하면 차변과 대변이 일치하도록 수정됩니다.'
                              : lang === 'zh'
                                ? '请在下方输入正确的统一金额并保存，即可消除借贷差额。'
                                : '下に正しい金額を入力して保存すると、借方・貸方が一致した状態へ修復されます。'}
                        </span>
                      </div>
                    </div>
                  )}

                  {debitAccount === creditAccount && (
                    <div
                      role="status"
                      className="rounded-xl p-3 border flex items-center gap-2 text-xs font-medium"
                      style={{
                        backgroundColor: 'var(--app-ochre-bg)',
                        borderColor: 'var(--app-ochre-border)',
                        color: 'var(--app-ochre)',
                      }}
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        {lang === 'en'
                          ? `Debit and Credit are both "${accountName(debitAccount)}". Please verify.`
                          : lang === 'ko'
                            ? `차변과 대변이 모두 "${accountName(debitAccount)}"으로 동일합니다.`
                            : lang === 'zh'
                              ? `借方与贷方均为同一科目「${accountName(debitAccount)}」，请核对。`
                              : `借方と貸方が同じ「${accountName(debitAccount)}」になっています。必要に応じてご確認ください。`}
                      </span>
                    </div>
                  )}

                  {!editingEntry && (
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[var(--app-text-muted)]">{t.qePresetsLabel}</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {presets.map((p) => {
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

                  <div className="space-y-1.5">
                    <label htmlFor="qe-amount" className="block text-xs font-semibold text-[var(--app-text-secondary)]">
                      {t.qeAmountLabel} <span className="text-[var(--app-clay)]">*</span>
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

                  <div className="space-y-1.5">
                    <label htmlFor="qe-date" className="block text-xs font-semibold text-[var(--app-text-secondary)]">
                      {t.qeDateLabel} <span className="text-[var(--app-clay)]">*</span>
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

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--app-text-secondary)]">{t.qeDoubleEntryLabel}</span>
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
                        <span>{t.qeSwapBtn}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="qe-debit" className="block text-xs font-medium text-[var(--app-text-muted)]">
                          {t.qeDebitLabel}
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
                          {t.qeCreditLabel}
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

                  <div className="space-y-1.5">
                    <label htmlFor="qe-desc" className="block text-xs font-semibold text-[var(--app-text-secondary)]">
                      {t.qeDescLabel}
                    </label>
                    <input
                      id="qe-desc"
                      type="text"
                      placeholder={t.qeDescPlaceholder}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full h-[48px] px-4 rounded-xl app-input"
                    />
                  </div>

                  {!editingEntry && (
                    <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-[var(--app-text)] flex items-center gap-1.5">
                          <Percent className="w-3.5 h-3.5 text-[var(--app-ochre)]" />
                          <span>{t.qeTaxSectionLabel}</span>
                        </span>
                        <span className="text-[11px] text-[var(--app-text-muted)]">
                          {taxSplitMode === 'none' ? t.qeTaxInclHint : t.qeTaxExclHint}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'none', label: t.qeTaxNone },
                            { id: '10', label: t.qeTax10 },
                            { id: '8', label: t.qeTax8 },
                          ] as const
                        ).map((opt) => (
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
                          {t.qeTaxBreakdown(
                            Math.floor(numericAmount / (taxSplitMode === '10' ? 1.1 : 1.08)).toLocaleString(),
                            (numericAmount - Math.floor(numericAmount / (taxSplitMode === '10' ? 1.1 : 1.08))).toLocaleString(),
                            numericAmount.toLocaleString()
                          )}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="shrink-0 px-5 pt-3.5 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] border-t border-[var(--app-border)] bg-[var(--app-surface)] flex items-center gap-2.5">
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
                      <span>{t.qeDeleteBtn}</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex-1 min-h-[50px] px-5 rounded-2xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-base flex items-center justify-center gap-2 tap-scale cursor-pointer shadow-sm"
                  >
                    <CheckCircle className="w-5 h-5" />
                    <span>{editingEntry ? t.qeSaveBtn : t.qeRegisterBtn}</span>
                  </button>
                </div>
              </form>
            )}

            {mode === 'ai' && !editingEntry && (
              <div className="flex-1 overflow-y-auto px-5 pt-4 pb-[calc(env(safe-area-inset-bottom,0px)+32px)] space-y-5">
                {aiQuota && (
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-xs ${
                      aiQuota.blockedReason
                        ? 'border-[var(--app-clay-border)] bg-[var(--app-clay-bg)] text-[var(--app-clay)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-semibold truncate">
                        {aiQuota.blockedReason === 'monthly'
                          ? lang === 'en'
                            ? `Monthly free AI limit reached (${aiQuota.monthlyLimit}/mo)`
                            : lang === 'ko'
                              ? `이번 달 무료 AI 한도 도달 (월 ${aiQuota.monthlyLimit}회)`
                              : lang === 'zh'
                                ? `本月免费 AI 额度已用完（${aiQuota.monthlyLimit}次/月）`
                                : `今月の無料AI上限（月${aiQuota.monthlyLimit}回）に達しました`
                          : aiQuota.blockedReason === 'daily'
                            ? lang === 'en'
                              ? `Today's free AI limit reached (${aiQuota.dailyLimit}/day)`
                              : lang === 'ko'
                                ? `오늘 무료 AI 한도 도달 (일 ${aiQuota.dailyLimit}회)`
                                : lang === 'zh'
                                  ? `今日免费 AI 额度已用完（${aiQuota.dailyLimit}次/日）`
                                  : `本日の無料AI上限（1日${aiQuota.dailyLimit}回）に達しました`
                            : lang === 'en'
                              ? `Free AI left: ${aiQuota.dailyRemaining}/${aiQuota.dailyLimit} today · ${aiQuota.monthlyRemaining}/${aiQuota.monthlyLimit} this mo`
                              : lang === 'ko'
                                ? `무료 AI 잔여: 오늘 ${aiQuota.dailyRemaining}/${aiQuota.dailyLimit}회 · 이번 달 ${aiQuota.monthlyRemaining}/${aiQuota.monthlyLimit}회`
                                : lang === 'zh'
                                  ? `免费 AI 剩余：今日 ${aiQuota.dailyRemaining}/${aiQuota.dailyLimit} 次 · 本月 ${aiQuota.monthlyRemaining}/${aiQuota.monthlyLimit} 次`
                                  : `無料AI 残り：本日 ${aiQuota.dailyRemaining}/${aiQuota.dailyLimit}回 ・ 今月 ${aiQuota.monthlyRemaining}/${aiQuota.monthlyLimit}回`}
                      </span>
                    </div>
                    {aiQuota.blockedReason && (
                      <button
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setMode('manual');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border-strong)] text-[var(--app-text)] font-bold text-[11px] whitespace-nowrap shrink-0 tap-scale cursor-pointer"
                      >
                        {lang === 'en' ? 'Manual (Free)' : lang === 'ko' ? '수동 기장' : lang === 'zh' ? '手动记账' : '手動記帳へ'}
                      </button>
                    )}
                  </div>
                )}

                <form onSubmit={handleAiAnalyze} className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="qe-ai-prompt" className="block text-xs font-semibold text-[var(--app-text-secondary)]">
                      {t.qeAiPromptLabel}
                    </label>
                    <textarea
                      id="qe-ai-prompt"
                      rows={3}
                      placeholder={t.qeAiPromptPlaceholder}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-2xl app-input resize-none leading-relaxed"
                    />
                  </div>

                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {t.samplePrompts.map((s, idx) => (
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
                    disabled={isAiLoading || !prompt.trim() || Boolean(aiQuota?.blockedReason)}
                    className="w-full min-h-[50px] px-5 rounded-2xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-base flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed tap-scale cursor-pointer"
                  >
                    {isAiLoading ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>{t.qeAiLoadingBtn}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>{t.qeAiAnalyzeBtn}</span>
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
                    <span className="text-xs font-bold text-[var(--app-sage)] flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4" />
                      <span>{t.qeAiDraftHeader}</span>
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">{t.qeDateLabel}</label>
                        <input
                          type="date"
                          value={aiDraft.date}
                          onChange={(e) => setAiDraft({ ...aiDraft, date: e.target.value })}
                          className="w-full h-[46px] px-3.5 rounded-xl app-input font-mono tabular-nums font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">{t.qeAmountLabel}</label>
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
                        <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">{t.thDebit}</label>
                        <select
                          value={aiDraft.debitAccount}
                          onChange={(e) => setAiDraft({ ...aiDraft, debitAccount: e.target.value })}
                          className="w-full h-[46px] px-3 rounded-xl app-input font-semibold"
                        >
                          {renderAccountOptGroups(true)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">{t.thCredit}</label>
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
                      <label className="block text-xs font-medium text-[var(--app-text-muted)] mb-1">{t.thDescription}</label>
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

                    <div className="space-y-2 pt-1">
                      <span className="text-[11px] font-semibold text-[var(--app-text-muted)] flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5" />
                        <span>{t.qeAiTaxOptionsLabel}</span>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleAppendTaxNoteOnly(10)}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold text-[var(--app-text-secondary)] tap-scale cursor-pointer"
                        >
                          {t.qeAiTaxMemo10}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRegisterAiTaxSeparated(10)}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--app-sage-border)] bg-[var(--app-sage-bg)] text-xs font-semibold text-[var(--app-sage)] tap-scale cursor-pointer"
                        >
                          {t.qeAiTaxSplit10}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRegisterAiTaxSeparated(8)}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--app-ochre-border)] bg-[var(--app-ochre-bg)] text-xs font-semibold text-[var(--app-ochre)] tap-scale cursor-pointer"
                        >
                          {t.qeAiTaxSplit8}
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
                      <span>{t.qeAiRegisterBtn}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === 'file' && !editingEntry && (
              <div className="flex-1 overflow-y-auto px-5 pt-5 pb-[calc(env(safe-area-inset-bottom,0px)+32px)] space-y-4">
                {aiQuota && (
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-xs ${
                      aiQuota.blockedReason
                        ? 'border-[var(--app-clay-border)] bg-[var(--app-clay-bg)] text-[var(--app-clay)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-semibold truncate">
                        {aiQuota.blockedReason === 'monthly'
                          ? lang === 'en'
                            ? `Monthly free AI limit reached (${aiQuota.monthlyLimit}/mo)`
                            : lang === 'ko'
                              ? `이번 달 무료 AI 한도 도달 (월 ${aiQuota.monthlyLimit}회)`
                              : lang === 'zh'
                                ? `本月免费 AI 额度已用完（${aiQuota.monthlyLimit}次/月）`
                                : `今月の無料AI上限（月${aiQuota.monthlyLimit}回）に達しました`
                          : aiQuota.blockedReason === 'daily'
                            ? lang === 'en'
                              ? `Today's free AI limit reached (${aiQuota.dailyLimit}/day)`
                              : lang === 'ko'
                                ? `오늘 무료 AI 한도 도달 (일 ${aiQuota.dailyLimit}회)`
                                : lang === 'zh'
                                  ? `今日免费 AI 额度已用完（${aiQuota.dailyLimit}次/日）`
                                  : `本日の無料AI上限（1日${aiQuota.dailyLimit}回）に達しました`
                            : lang === 'en'
                              ? `Free AI left: ${aiQuota.dailyRemaining}/${aiQuota.dailyLimit} today · ${aiQuota.monthlyRemaining}/${aiQuota.monthlyLimit} this mo`
                              : lang === 'ko'
                                ? `무료 AI 잔여: 오늘 ${aiQuota.dailyRemaining}/${aiQuota.dailyLimit}회 · 이번 달 ${aiQuota.monthlyRemaining}/${aiQuota.monthlyLimit}회`
                                : lang === 'zh'
                                  ? `免费 AI 剩余：今日 ${aiQuota.dailyRemaining}/${aiQuota.dailyLimit} 次 · 本月 ${aiQuota.monthlyRemaining}/${aiQuota.monthlyLimit} 次`
                                  : `無料AI 残り：本日 ${aiQuota.dailyRemaining}/${aiQuota.dailyLimit}回 ・ 今月 ${aiQuota.monthlyRemaining}/${aiQuota.monthlyLimit}回`}
                      </span>
                    </div>
                    {aiQuota.blockedReason && (
                      <button
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setMode('manual');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border-strong)] text-[var(--app-text)] font-bold text-[11px] whitespace-nowrap shrink-0 tap-scale cursor-pointer"
                      >
                        {lang === 'en' ? 'Manual (Free)' : lang === 'ko' ? '수동 기장' : lang === 'zh' ? '手动记账' : '手動記帳へ'}
                      </button>
                    )}
                  </div>
                )}

                <div
                  onClick={() => {
                    if (aiQuota?.blockedReason) return;
                    playFeedback('tap');
                    onTriggerDocUpload();
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!aiQuota?.blockedReason) setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (aiQuota?.blockedReason) return;
                    const file = e.dataTransfer.files?.[0];
                    if (file) onDropFile(file);
                  }}
                  className={`min-h-[220px] p-6 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center gap-3.5 transition-colors ${
                    aiQuota?.blockedReason
                      ? 'opacity-50 cursor-not-allowed border-[var(--app-border)] bg-[var(--app-surface-subtle)]'
                      : isDragging
                        ? 'cursor-pointer tap-scale border-[var(--app-accent)] bg-[var(--app-surface-muted)]'
                        : 'cursor-pointer tap-scale border-[var(--app-border-strong)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)]'
                  }`}
                >
                  {isFileLoading ? (
                    <>
                      <RefreshCw className="w-8 h-8 text-[var(--app-accent)] animate-spin" />
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-[var(--app-text)]">
                          {t.qeFileAnalyzing(parsedFileName || '')}
                        </p>
                        <p className="text-xs text-[var(--app-text-muted)]">{t.qeFileAnalyzingSub}</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="w-14 h-14 rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)] flex items-center justify-center text-[var(--app-accent)] shadow-sm">
                        <FileUp className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-base font-bold text-[var(--app-text)]">{t.qeFileDropTitle}</p>
                        <p className="text-xs text-[var(--app-text-secondary)]">{t.qeFileDropSub}</p>
                      </div>
                      <span className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-text-secondary)]">
                        {t.qeFileVaultBadge}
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
