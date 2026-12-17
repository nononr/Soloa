import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, PanInfo } from 'motion/react';
import {
  X,
  Trash2,
  RotateCcw,
  AlertTriangle,
  FileSpreadsheet,
  FolderArchive,
  Clock,
} from 'lucide-react';
import { JournalEntry, StoredDocument } from '../types';
import { playFeedback } from '../utils/soundEngine';

// [変更箇所] ゴミ箱シート（ソフトデリート一覧・復元・完全削除・30日自動削除カウントダウン）

export const TRASH_RETENTION_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** 削除日時から残り保持日数を計算 */
export function getRemainingTrashDays(deletedAt?: string): number {
  if (!deletedAt) return TRASH_RETENTION_DAYS;
  const elapsedMs = Date.now() - new Date(deletedAt).getTime();
  if (Number.isNaN(elapsedMs) || elapsedMs < 0) return TRASH_RETENTION_DAYS;
  const elapsedDays = Math.floor(elapsedMs / MS_PER_DAY);
  return Math.max(0, TRASH_RETENTION_DAYS - elapsedDays);
}

/** 30日経過済みかどうか判定 */
export function isTrashExpired(deletedAt?: string): boolean {
  if (!deletedAt) return false;
  const elapsedMs = Date.now() - new Date(deletedAt).getTime();
  return !Number.isNaN(elapsedMs) && elapsedMs >= TRASH_RETENTION_DAYS * MS_PER_DAY;
}

interface TrashSheetProps {
  isOpen: boolean;
  onClose: () => void;
  deletedEntries: JournalEntry[];
  deletedDocs: StoredDocument[];
  onRestoreEntry: (id: string) => void;
  onPermanentDeleteEntry: (id: string) => void;
  onRestoreDoc: (id: string) => void;
  onPermanentDeleteDoc: (id: string) => void;
  onEmptyTrash: () => void;
}

type ConfirmAction =
  | { kind: 'entry'; id: string; label: string }
  | { kind: 'doc'; id: string; label: string }
  | { kind: 'empty' };

export const TrashSheet: React.FC<TrashSheetProps> = ({
  isOpen,
  onClose,
  deletedEntries,
  deletedDocs,
  onRestoreEntry,
  onPermanentDeleteEntry,
  onRestoreDoc,
  onPermanentDeleteDoc,
  onEmptyTrash,
}) => {
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmAction(null);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmAction) {
          setConfirmAction(null);
        } else {
          playFeedback('sheetClose');
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, confirmAction]);

  const handleClose = () => {
    playFeedback('sheetClose');
    onClose();
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 350) {
      handleClose();
    }
  };

  const totalCount = deletedEntries.length + deletedDocs.length;

  const sortedEntries = [...deletedEntries].sort(
    (a, b) => new Date(b.deletedAt || 0).getTime() - new Date(a.deletedAt || 0).getTime()
  );
  const sortedDocs = [...deletedDocs].sort(
    (a, b) => new Date(b.deletedAt || 0).getTime() - new Date(a.deletedAt || 0).getTime()
  );

  const executeConfirm = () => {
    if (!confirmAction) return;
    if (confirmAction.kind === 'entry') {
      onPermanentDeleteEntry(confirmAction.id);
    } else if (confirmAction.kind === 'doc') {
      onPermanentDeleteDoc(confirmAction.id);
    } else if (confirmAction.kind === 'empty') {
      onEmptyTrash();
    }
    setConfirmAction(null);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="ゴミ箱"
        >
          {/* 暗いオーバーレイ */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* ゴミ箱ボトムシート */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            onDragEnd={handleDragEnd}
            className="relative z-10 w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-t-3xl border-t shadow-[0_-16px_48px_rgba(0,0,0,0.22)] app-surface overflow-hidden"
          >
            {/* ドラッグハンドル */}
            <div className="pt-3 pb-1 flex justify-center shrink-0 cursor-grab active:cursor-grabbing">
              <div className="w-10 h-1.5 rounded-full bg-[var(--app-border-strong)]" />
            </div>

            {/* ヘッダー */}
            <div className="flex items-center justify-between gap-2 px-4 pb-3 border-b border-[var(--app-border)] shrink-0">
              <div className="min-w-0">
                <h2 className="text-lg font-bold tracking-tight text-[var(--app-text)] flex items-center gap-2">
                  <Trash2 className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                  <span>ゴミ箱</span>
                  <span className="text-sm font-mono tabular-nums text-[var(--app-text-muted)] font-normal">
                    ({totalCount}件)
                  </span>
                </h2>
                <p className="text-xs text-[var(--app-text-muted)] mt-0.5">
                  削除から30日経過した項目は自動で完全削除されます
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer shrink-0"
                aria-label="ゴミ箱を閉じる"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* 一覧ボディ */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {totalCount === 0 ? (
                <div className="py-12 px-4 text-center flex flex-col items-center justify-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] flex items-center justify-center">
                    <Trash2 className="w-7 h-7 text-[var(--app-text-muted)]" strokeWidth={1.5} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-base font-semibold text-[var(--app-text)]">
                      ゴミ箱は空です
                    </p>
                    <p className="text-sm text-[var(--app-text-muted)] max-w-xs mx-auto leading-relaxed">
                      削除した仕訳や証憑書類はここに30日間保管され、いつでも元に戻せます。
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* 削除済み仕訳 */}
                  {sortedEntries.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--app-text-muted)] flex items-center gap-1.5 px-1">
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>削除された仕訳 ({sortedEntries.length}件)</span>
                      </h3>
                      {sortedEntries.map((entry) => {
                        const daysLeft = getRemainingTrashDays(entry.deletedAt);
                        return (
                          <div
                            key={entry.id}
                            className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2 text-xs text-[var(--app-text-muted)] font-mono tabular-nums">
                                  <span>{entry.date}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 text-[var(--app-ochre)] font-sans font-medium">
                                    <Clock className="w-3 h-3" />
                                    あと{daysLeft}日で削除
                                  </span>
                                </div>
                                <p className="text-base font-semibold text-[var(--app-text)] break-words">
                                  {entry.description || '仕訳データ'}
                                </p>
                                <p className="text-xs text-[var(--app-text-secondary)]">
                                  {entry.debitAccount} / {entry.creditAccount}
                                </p>
                              </div>
                              <div className="font-mono tabular-nums text-base font-bold text-[var(--app-text)] shrink-0">
                                ¥{entry.debitAmount.toLocaleString()}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => onRestoreEntry(entry.id)}
                                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] font-semibold text-sm flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                              >
                                <RotateCcw className="w-4 h-4" />
                                <span>復元</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playFeedback('tap');
                                  setConfirmAction({
                                    kind: 'entry',
                                    id: entry.id,
                                    label: `${entry.date}「${entry.description}」`,
                                  });
                                }}
                                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-clay)] font-semibold text-sm flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>完全に削除</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* 削除済み証憑書類 */}
                  {sortedDocs.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--app-text-muted)] flex items-center gap-1.5 px-1">
                        <FolderArchive className="w-3.5 h-3.5" />
                        <span>削除された証憑書類 ({sortedDocs.length}件)</span>
                      </h3>
                      {sortedDocs.map((doc) => {
                        const daysLeft = getRemainingTrashDays(doc.deletedAt);
                        return (
                          <div
                            key={doc.id}
                            className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] p-4 space-y-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 text-xs text-[var(--app-text-muted)] font-mono tabular-nums">
                                <span>{doc.uploadedAt}</span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-[var(--app-ochre)] font-sans font-medium">
                                  <Clock className="w-3 h-3" />
                                  あと{daysLeft}日で削除
                                </span>
                              </div>
                              <p className="text-base font-semibold text-[var(--app-text)] break-all">
                                {doc.fileName}
                              </p>
                              <p className="text-xs text-[var(--app-text-secondary)]">
                                {doc.fileSizeText} {doc.note ? `· ${doc.note}` : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => onRestoreDoc(doc.id)}
                                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] font-semibold text-sm flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                              >
                                <RotateCcw className="w-4 h-4" />
                                <span>復元</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playFeedback('tap');
                                  setConfirmAction({
                                    kind: 'doc',
                                    id: doc.id,
                                    label: `「${doc.fileName}」`,
                                  });
                                }}
                                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-clay)] font-semibold text-sm flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>完全に削除</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* フッター：親指が届く下部に「ゴミ箱を空にする」ボタン */}
            {totalCount > 0 && (
              <div className="px-4 py-3 pb-safe border-t border-[var(--app-border)] bg-[var(--app-surface-subtle)] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playFeedback('tap');
                    setConfirmAction({ kind: 'empty' });
                  }}
                  className="w-full min-h-[48px] rounded-xl border border-[var(--app-clay)]/40 bg-[var(--app-surface)] text-[var(--app-clay)] hover:bg-[var(--app-clay)]/10 font-semibold text-base flex items-center justify-center gap-2 tap-scale cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>ゴミ箱を空にする ({totalCount}件)</span>
                </button>
              </div>
            )}
          </motion.div>

          {/* 完全削除・ゴミ箱を空にする 確認ダイアログ */}
          <AnimatePresence>
            {confirmAction && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 6 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="w-full max-w-sm rounded-2xl border p-5 shadow-2xl app-surface space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--app-clay)]/15 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5 text-[var(--app-clay)]" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-[var(--app-text)]">
                        {confirmAction.kind === 'empty'
                          ? 'ゴミ箱を空にしますか？'
                          : '完全に削除しますか？'}
                      </h3>
                      <p className="text-sm text-[var(--app-text-secondary)] leading-relaxed">
                        {confirmAction.kind === 'empty'
                          ? `ゴミ箱内の ${totalCount} 件のデータをすべて完全に削除します。この操作は取り消せません。`
                          : `${confirmAction.label} を完全に削除します。この操作は取り消せません。`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setConfirmAction(null);
                      }}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface-subtle)] text-[var(--app-text)] font-semibold text-sm tap-scale cursor-pointer"
                    >
                      キャンセル
                    </button>
                    <button
                      type="button"
                      onClick={executeConfirm}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--app-clay)] text-white font-semibold text-sm tap-scale cursor-pointer"
                    >
                      完全に削除
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>
  );
};
