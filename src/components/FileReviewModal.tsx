import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Table, Percent, Layers, Check } from 'lucide-react';
import { ACCOUNT_LIST } from '../types';
import { playFeedback } from '../utils/soundEngine';

export interface ParsedFileEntryDraft {
  selected: boolean;
  date: string;
  debitAccount: string;
  debitAmount: number;
  creditAccount: string;
  creditAmount: number;
  description: string;
  explanation: string;
}

interface FileReviewModalProps {
  isOpen: boolean;
  fileName: string | null;
  entries: ParsedFileEntryDraft[] | null;
  onChangeEntries: React.Dispatch<React.SetStateAction<ParsedFileEntryDraft[] | null>>;
  onClose: () => void;
  onConfirmBatch: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const FileReviewModal: React.FC<FileReviewModalProps> = ({
  isOpen,
  fileName,
  entries,
  onChangeEntries,
  onClose,
  onConfirmBatch,
  onNotify,
}) => {
  if (!entries) return null;

  const selectedCount = entries.filter(e => e.selected).length;
  const selectedTotal = entries
    .filter(e => e.selected)
    .reduce((sum, e) => sum + (Number(e.debitAmount) || 0), 0);

  // 税込経理：金額を変えず（現金・預金残高ズレ防止）、内消費税メモを追記
  const appendTaxNoteBatch = (ratePercent: 10 | 8) => {
    const divisor = ratePercent === 10 ? 1.1 : 1.08;
    onChangeEntries(prev =>
      prev
        ? prev.map(item => {
            if (!item.selected) return item;
            const total = Number(item.debitAmount) || 0;
            if (total <= 0) return item;
            const base = Math.floor(total / divisor);
            const tax = total - base;
            const cleanDesc = item.description.replace(/（内消費税.*?）/g, '').trim();
            return {
              ...item,
              description: `${cleanDesc}（内消費税 ¥${tax.toLocaleString()} [${ratePercent}%]）`,
            };
          })
        : null
    );
    onNotify(`税込金額を保ったまま、選択分へ内消費税(${ratePercent}%)メモを追記しました。`, 'info');
  };

  // 税抜経理：選択行を「本体行＋仮払消費税行」の2行へ展開（合計支払額が完全一致）
  const splitTaxIntoTwoRowsBatch = (ratePercent: 10 | 8) => {
    const divisor = ratePercent === 10 ? 1.1 : 1.08;
    onChangeEntries(prev => {
      if (!prev) return null;
      const expanded: ParsedFileEntryDraft[] = [];
      for (const item of prev) {
        if (!item.selected || item.debitAccount === '仮払消費税') {
          expanded.push(item);
          continue;
        }
        const total = Number(item.debitAmount) || 0;
        const base = Math.floor(total / divisor);
        const tax = total - base;
        if (base <= 0 || tax <= 0) {
          expanded.push(item);
          continue;
        }
        const cleanDesc = item.description.replace(/（内消費税.*?）/g, '').trim();
        expanded.push({
          ...item,
          debitAmount: base,
          creditAmount: base,
          description: `${cleanDesc}（本体額）`,
        });
        expanded.push({
          selected: true,
          date: item.date,
          debitAccount: '仮払消費税',
          debitAmount: tax,
          creditAccount: item.creditAccount,
          creditAmount: tax,
          description: `${cleanDesc}（仮払消費税 ${ratePercent}%）`,
          explanation: `税込¥${total.toLocaleString()}から${ratePercent}%消費税を税抜2行分離`,
        });
      }
      return expanded;
    });
    onNotify(`選択分を本体額＋仮払消費税(${ratePercent}%)の2行に展開しました（決済合計は一致）。`, 'info');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="app-surface rounded-2xl max-w-5xl w-full max-h-[92dvh] flex flex-col shadow-2xl border overflow-hidden"
          >
            {/* Header */}
            <div className="bg-[var(--app-accent)] text-[var(--app-accent-text)] px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                  <Table className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold flex items-center gap-2 tracking-tight flex-wrap">
                    <span>ファイル読み取り仕訳の確認</span>
                    <span className="text-xs bg-white/15 px-2 py-0.5 rounded-md font-mono tabular-nums">
                      {entries.length}件
                    </span>
                  </h3>
                  <p className="text-xs opacity-75 font-mono mt-0.5 truncate">
                    {fileName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Action Bar */}
            <div className="bg-[var(--app-surface-subtle)] border-b border-[var(--app-border)] px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playFeedback('tap');
                    const allSelected = entries.every(e => e.selected);
                    onChangeEntries(prev => (prev ? prev.map(e => ({ ...e, selected: !allSelected })) : null));
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-text)] font-semibold tap-scale cursor-pointer"
                >
                  {entries.every(e => e.selected) ? '全選択を解除' : 'すべて選択'}
                </button>
                <button
                  type="button"
                  onClick={() => appendTaxNoteBatch(10)}
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] font-semibold inline-flex items-center gap-1.5 tap-scale cursor-pointer"
                >
                  <Percent className="w-3.5 h-3.5" />
                  <span>内税10%メモ追記</span>
                </button>
                <button
                  type="button"
                  onClick={() => splitTaxIntoTwoRowsBatch(10)}
                  className="min-h-[38px] px-3 rounded-xl border font-semibold inline-flex items-center gap-1.5 tap-scale cursor-pointer"
                  style={{
                    backgroundColor: 'var(--app-sage-bg)',
                    borderColor: 'var(--app-sage-border)',
                    color: 'var(--app-sage)',
                  }}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>税抜10%（2行分離）</span>
                </button>
                <button
                  type="button"
                  onClick={() => splitTaxIntoTwoRowsBatch(8)}
                  className="min-h-[38px] px-3 rounded-xl border font-semibold inline-flex items-center gap-1.5 tap-scale cursor-pointer"
                  style={{
                    backgroundColor: 'var(--app-ochre-bg)',
                    borderColor: 'var(--app-ochre-border)',
                    color: 'var(--app-ochre)',
                  }}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>税抜8%（2行分離）</span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-[var(--app-text-secondary)]">
                <span className="tabular-nums">
                  選択: <strong className="text-[var(--app-text)]">{selectedCount}</strong> / {entries.length}件
                </span>
                <span className="tabular-nums">
                  合計:{' '}
                  <strong className="font-mono text-sm font-bold text-[var(--app-text)]">
                    ¥{selectedTotal.toLocaleString()}
                  </strong>
                </span>
              </div>
            </div>

            {/* Table Body */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1">
              <p className="text-xs text-[var(--app-text-muted)] mb-3.5 leading-relaxed">
                AIが抽出した仕訳候補です。日付・勘定科目・金額・摘要を確認・修正して一括登録してください。
              </p>

              <div className="border border-[var(--app-border)] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[720px]">
                  <thead>
                    <tr className="bg-[var(--app-surface-subtle)] text-[var(--app-text-muted)] font-semibold border-b border-[var(--app-border)]">
                      <th className="py-3 px-3 text-center w-10">選択</th>
                      <th className="py-3 px-2.5 w-36">日付</th>
                      <th className="py-3 px-2.5 w-36">借方科目</th>
                      <th className="py-3 px-2.5 w-36">貸方科目</th>
                      <th className="py-3 px-2.5 w-32 text-right">金額 (円)</th>
                      <th className="py-3 px-2.5">摘要</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {entries.map((row, idx) => (
                      <tr
                        key={idx}
                        className={row.selected ? 'bg-[var(--app-surface)]' : 'bg-[var(--app-surface-subtle)] opacity-55'}
                      >
                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              onChangeEntries(prev =>
                                prev ? prev.map((it, i) => (i === idx ? { ...it, selected: checked } : it)) : null
                              );
                            }}
                            className="w-4 h-4 accent-[var(--app-accent)] cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="date"
                            value={row.date}
                            onChange={(e) => {
                              const v = e.target.value;
                              onChangeEntries(prev =>
                                prev ? prev.map((it, i) => (i === idx ? { ...it, date: v } : it)) : null
                              );
                            }}
                            className="w-full px-2.5 py-2 rounded-lg app-input font-mono tabular-nums text-xs desktop-compact"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <select
                            value={row.debitAccount}
                            onChange={(e) => {
                              const v = e.target.value;
                              onChangeEntries(prev =>
                                prev ? prev.map((it, i) => (i === idx ? { ...it, debitAccount: v } : it)) : null
                              );
                            }}
                            className="w-full px-2.5 py-2 rounded-lg app-input text-xs font-semibold desktop-compact"
                          >
                            {ACCOUNT_LIST.map(acc => (
                              <option key={acc.name} value={acc.name}>{acc.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-2">
                          <select
                            value={row.creditAccount}
                            onChange={(e) => {
                              const v = e.target.value;
                              onChangeEntries(prev =>
                                prev ? prev.map((it, i) => (i === idx ? { ...it, creditAccount: v } : it)) : null
                              );
                            }}
                            className="w-full px-2.5 py-2 rounded-lg app-input text-xs font-semibold desktop-compact"
                          >
                            {ACCOUNT_LIST.map(acc => (
                              <option key={acc.name} value={acc.name}>{acc.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="number"
                            value={row.debitAmount || ''}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              onChangeEntries(prev =>
                                prev
                                  ? prev.map((it, i) => (i === idx ? { ...it, debitAmount: val, creditAmount: val } : it))
                                  : null
                              );
                            }}
                            className="w-full px-2.5 py-2 rounded-lg app-input font-mono tabular-nums text-right text-xs font-bold desktop-compact"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="text"
                            value={row.description}
                            onChange={(e) => {
                              const v = e.target.value;
                              onChangeEntries(prev =>
                                prev ? prev.map((it, i) => (i === idx ? { ...it, description: v } : it)) : null
                              );
                            }}
                            className="w-full px-2.5 py-2 rounded-lg app-input text-xs desktop-compact"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-4 pb-safe border-t border-[var(--app-border)] bg-[var(--app-surface-subtle)] flex flex-col sm:flex-row items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[46px] px-5 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] font-semibold text-sm tap-scale cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onConfirmBatch}
                className="w-full sm:w-auto min-h-[46px] px-6 rounded-xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-45 tap-scale cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>選択した {selectedCount} 件を帳簿に一括登録</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
