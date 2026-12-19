import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, PanInfo } from 'motion/react';
import {
  X,
  Volume2,
  VolumeX,
  Vibrate,
  Palette,
  Trash2,
  Mail,
  ChevronRight,
  ChevronDown,
  Download,
  FileUp,
  HelpCircle,
  RefreshCw,
  Printer,
  FileSpreadsheet,
  Save,
  Upload,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { AppTheme, UserSettings } from '../types';
import { playFeedback } from '../utils/soundEngine';

// [変更箇所] モバイルファースト設定パネル（ボトムシート）
// ・250ms ease-out の開閉アニメーション、暗いオーバーレイ
// ・下にスワイプまたは背景タップで閉じる
// ・効果音オン/オフ、音量スライダー、バイブレーション、テーマ、ゴミ箱(件数バッジ)、お問い合わせ
// ・モバイルから親指で届きやすいデータ保存/読込クイック操作も整理して格納

interface SettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => void;
  trashCount: number;
  onOpenTrash: () => void;
  onOpenContact: () => void;
  onExcelExport: () => void;
  onPrintPdf: () => void;
  onCsvExport: () => void;
  onJsonBackup: () => void;
  onTriggerDocUpload: () => void;
  onTriggerJsonImport: () => void;
  onOpenAoShiro: () => void;
  onResetDefault: () => void;
  selectedFiscalYear: string;
  availableFiscalYears: string[];
  carriedOverYears: string[];
  onYearEndClosing: (fromYear: string) => void;
  onUndoYearEndClosing: (targetYear?: string) => void;
  onUndoAllCarryForward: () => void;
}

const THEME_OPTIONS: { id: AppTheme; label: string; bgSwatch: string; accentSwatch: string }[] = [
  { id: 'greige', label: 'グレージュ', bgSwatch: '#F5F2EC', accentSwatch: '#342F2A' },
  { id: 'cool-gray', label: 'クールグレー', bgSwatch: '#EEF2F6', accentSwatch: '#223042' },
  { id: 'light', label: 'シンプルホワイト', bgSwatch: '#FFFFFF', accentSwatch: '#18181B' },
  { id: 'muted-green', label: 'くすみグリーン', bgSwatch: '#ECF1ED', accentSwatch: '#2B4F40' },
  { id: 'dark', label: 'ダークモード', bgSwatch: '#201E1C', accentSwatch: '#EAE3D9' },
];

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  trashCount,
  onOpenTrash,
  onOpenContact,
  onExcelExport,
  onPrintPdf,
  onCsvExport,
  onJsonBackup,
  onTriggerDocUpload,
  onTriggerJsonImport,
  onOpenAoShiro,
  onResetDefault,
  selectedFiscalYear,
  availableFiscalYears,
  carriedOverYears,
  onYearEndClosing,
  onUndoYearEndClosing,
  onUndoAllCarryForward,
}) => {
  const [closingYear, setClosingYear] = useState<string>(
    selectedFiscalYear !== 'all' ? selectedFiscalYear : availableFiscalYears[0] || String(new Date().getFullYear())
  );
  const [confirmClosing, setConfirmClosing] = useState(false);

  // シートを開くたびに現在の選択年度に同期＆確認状態をリセット
  useEffect(() => {
    if (isOpen) {
      setClosingYear(
        selectedFiscalYear !== 'all'
          ? selectedFiscalYear
          : availableFiscalYears[0] || String(new Date().getFullYear())
      );
      setConfirmClosing(false);
    }
  }, [isOpen, selectedFiscalYear, availableFiscalYears]);

  // ESCキーで閉じる & 背景スクロールロック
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
    if (info.offset.y > 90 || info.velocity.y > 350) {
      handleClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="アプリ設定"
        >
          {/* 暗いオーバーレイ（背景タップで閉じる） */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* ボトムシート本体（250ms ease-out & 下スワイプ閉じ対応） */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            onDragEnd={handleDragEnd}
            className="relative z-10 w-full max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl border-t shadow-[0_-16px_48px_rgba(0,0,0,0.22)] app-surface overflow-hidden"
          >
            {/* ドラッグハンドル */}
            <div className="pt-3 pb-1 flex justify-center shrink-0 cursor-grab active:cursor-grabbing">
              <div className="w-10 h-1.5 rounded-full bg-[var(--app-border-strong)]" />
            </div>

            {/* シートヘッダー */}
            <div className="flex items-center justify-between px-4 pb-3 border-b border-[var(--app-border)] shrink-0">
              <h2 className="text-lg font-bold tracking-tight text-[var(--app-text)]">
                KAKUTEI 設定・メニュー
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
                aria-label="設定パネルを閉じる"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* スクロール可能な設定コンテンツ */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6 pb-safe">
              {/* セクション1: サウンド・触覚設定 */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1">
                  サウンド・フィードバック
                </h3>

                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] divide-y divide-[var(--app-border)] overflow-hidden">
                  {/* 効果音オン/オフ */}
                  <div className="flex items-center justify-between gap-4 px-4 py-3 min-h-[56px]">
                    <div className="flex items-center gap-3 min-w-0">
                      {settings.soundEnabled ? (
                        <Volume2 className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                      ) : (
                        <VolumeX className="w-5 h-5 text-[var(--app-text-muted)] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-base font-medium text-[var(--app-text)] leading-snug">
                          効果音
                        </div>
                        <div className="text-xs text-[var(--app-text-muted)]">
                          タップ・完了・削除などの操作音
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.soundEnabled}
                      aria-label="効果音のオン・オフ"
                      onClick={() => {
                        const next = { ...settings, soundEnabled: !settings.soundEnabled };
                        onUpdateSettings(next);
                        if (next.soundEnabled) {
                          setTimeout(() => playFeedback('tap', next.soundVolume), 20);
                        }
                      }}
                      className="min-w-[52px] min-h-[44px] flex items-center justify-end cursor-pointer tap-scale shrink-0"
                    >
                      <span
                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${
                          settings.soundEnabled
                            ? 'bg-[var(--app-accent)]'
                            : 'bg-[var(--app-border-strong)]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-[var(--app-surface)] shadow-sm transition-transform duration-200 ${
                            settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </span>
                    </button>
                  </div>

                  {/* 音量スライダー */}
                  <div className={`px-4 py-3.5 transition-opacity ${settings.soundEnabled ? 'opacity-100' : 'opacity-45'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="kakutei-volume-slider" className="text-sm font-medium text-[var(--app-text-secondary)]">
                        音量
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono tabular-nums font-semibold text-[var(--app-text)]">
                          {Math.round(settings.soundVolume * 100)}%
                        </span>
                        <button
                          type="button"
                          disabled={!settings.soundEnabled}
                          onClick={() => playFeedback('success', settings.soundVolume)}
                          className="min-h-[36px] px-3 rounded-lg text-xs font-semibold border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] disabled:opacity-40 tap-scale cursor-pointer"
                        >
                          試聴
                        </button>
                      </div>
                    </div>
                    <div className="min-h-[44px] flex items-center">
                      <input
                        id="kakutei-volume-slider"
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        disabled={!settings.soundEnabled}
                        value={Math.round(settings.soundVolume * 100)}
                        onChange={(e) => {
                          const vol = Number(e.target.value) / 100;
                          onUpdateSettings({ ...settings, soundVolume: vol });
                        }}
                        onPointerUp={() => {
                          if (settings.soundEnabled) playFeedback('tap', settings.soundVolume);
                        }}
                        className="w-full kakutei-slider disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* バイブレーションオン/オフ */}
                  <div className="flex items-center justify-between gap-4 px-4 py-3 min-h-[56px]">
                    <div className="flex items-center gap-3 min-w-0">
                      <Vibrate className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-base font-medium text-[var(--app-text)] leading-snug">
                          バイブレーション
                        </div>
                        <div className="text-xs text-[var(--app-text-muted)]">
                          対応端末での軽い触覚フィードバック
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.vibrationEnabled}
                      aria-label="バイブレーションのオン・オフ"
                      onClick={() => {
                        const next = { ...settings, vibrationEnabled: !settings.vibrationEnabled };
                        onUpdateSettings(next);
                        if (next.vibrationEnabled) {
                          playFeedback('tap');
                        }
                      }}
                      className="min-w-[52px] min-h-[44px] flex items-center justify-end cursor-pointer tap-scale shrink-0"
                    >
                      <span
                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${
                          settings.vibrationEnabled
                            ? 'bg-[var(--app-accent)]'
                            : 'bg-[var(--app-border-strong)]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-[var(--app-surface)] shadow-sm transition-transform duration-200 ${
                            settings.vibrationEnabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>
              </section>

              {/* セクション2: テーマカラー設定（5色） */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5" />
                  <span>テーマカラー（5色）</span>
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {THEME_OPTIONS.map((opt) => {
                    const active = settings.theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ ...settings, theme: opt.id });
                          playFeedback('tap');
                        }}
                        aria-pressed={active}
                        className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-between gap-2 tap-scale cursor-pointer ${
                          active
                            ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-[var(--app-accent-text)] shadow-sm'
                            : 'border-[var(--app-border)] bg-[var(--app-surface-subtle)] text-[var(--app-text)] hover:bg-[var(--app-surface-muted)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded-full border border-black/15 shrink-0 flex items-center justify-center shadow-inner"
                            style={{ backgroundColor: opt.bgSwatch }}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: opt.accentSwatch }}
                            />
                          </span>
                          <span className="truncate">{opt.label}</span>
                        </span>
                        {active && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white/15 shrink-0">
                            選択中
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* セクション3: ゴミ箱 & お問い合わせ */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1">
                  管理・サポート
                </h3>
                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] divide-y divide-[var(--app-border)] overflow-hidden">
                  {/* ゴミ箱（件数バッジ付き） */}
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onOpenTrash();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 min-h-[56px] text-left hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Trash2 className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-base font-medium text-[var(--app-text)]">
                          ゴミ箱
                        </div>
                        <div className="text-xs text-[var(--app-text-muted)]">
                          削除から30日以内の仕訳・証憑を復元
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`min-w-[26px] h-6 px-2 rounded-full text-xs font-mono tabular-nums font-bold inline-flex items-center justify-center ${
                          trashCount > 0
                            ? 'bg-[var(--app-clay)] text-white'
                            : 'bg-[var(--app-surface-muted)] text-[var(--app-text-muted)]'
                        }`}
                      >
                        {trashCount}
                      </span>
                      <ChevronRight className="w-5 h-5 text-[var(--app-text-muted)]" />
                    </div>
                  </button>

                  {/* お問い合わせ */}
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onOpenContact();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 min-h-[56px] text-left hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Mail className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-base font-medium text-[var(--app-text)]">
                          お問い合わせ
                        </div>
                        <div className="text-xs text-[var(--app-text-muted)]">
                          不具合報告・機能のご要望を送る
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[var(--app-text-muted)] shrink-0" />
                  </button>
                </div>
              </section>

              {/* セクション4: 帳簿データ保存・出力 */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5" />
                  <span>帳簿データ保存・出力</span>
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onClose();
                      onExcelExport();
                    }}
                    className="min-h-[56px] px-3 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-left flex items-center gap-2.5 tap-scale cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[var(--app-sage)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">Excel保存</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">.xlsx 完全版</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onClose();
                      onPrintPdf();
                    }}
                    className="min-h-[56px] px-3 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-left flex items-center gap-2.5 tap-scale cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-[var(--app-clay)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">印刷・PDF保存</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">確定申告用</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onClose();
                      onCsvExport();
                    }}
                    className="min-h-[56px] px-3 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-left flex items-center gap-2.5 tap-scale cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[var(--app-text-secondary)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">CSV一括出力</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">仕訳・PL・BS</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onClose();
                      onJsonBackup();
                    }}
                    className="min-h-[56px] px-3 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-left flex items-center gap-2.5 tap-scale cursor-pointer"
                  >
                    <Save className="w-4 h-4 text-[var(--app-ochre)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">JSON保存</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">バックアップ</div>
                    </div>
                  </button>
                </div>
              </section>

              {/* セクション5: ファイル読込 */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5" />
                  <span>ファイル読込</span>
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onClose();
                      onTriggerDocUpload();
                    }}
                    className="min-h-[56px] px-3 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-left flex items-center gap-2.5 tap-scale cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-[var(--app-text-secondary)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">書類・領収書</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">写真/PDF/Excel</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onClose();
                      onTriggerJsonImport();
                    }}
                    className="min-h-[56px] px-3 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-left flex items-center gap-2.5 tap-scale cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[var(--app-text-secondary)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">JSON復元</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">バックアップ読込</div>
                    </div>
                  </button>
                </div>
              </section>

              {/* セクション6: 年度繰越処理（誤操作防止の確認付き＋元に戻す機能） */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>年度繰越処理</span>
                </h3>
                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] p-3.5 space-y-3">
                  <p className="text-xs text-[var(--app-text-muted)] leading-relaxed">
                    年度末の全資産（現金・普通預金・売掛金・仮払消費税・備品等）と全負債（買掛金・未払金・借入金・預り金等）の残高を集計し、翌年度の期首残高および新元入金へ正確に繰り越します。
                  </p>

                  {/* 対象年度選択 + 繰越実行 */}
                  <div className="flex items-center gap-2">
                    <div className="relative h-[44px] w-[124px] shrink-0 flex items-center app-surface rounded-xl border border-[var(--app-border)]">
                      <select
                        aria-label="繰越対象年度"
                        value={closingYear}
                        onChange={(e) => {
                          playFeedback('tap');
                          setClosingYear(e.target.value);
                          setConfirmClosing(false);
                        }}
                        className="appearance-none bg-transparent text-[var(--app-text)] text-base sm:text-sm font-semibold font-mono tabular-nums focus:outline-hidden cursor-pointer w-full h-full pl-3 pr-7 desktop-compact"
                      >
                        {availableFiscalYears.map((y) => (
                          <option key={y} value={y}>
                            {y}年度
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[var(--app-text-muted)] absolute right-2 pointer-events-none" />
                    </div>

                    {!confirmClosing ? (
                      <button
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          setConfirmClosing(true);
                        }}
                        className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-muted)] text-xs sm:text-sm font-semibold text-[var(--app-text)] flex items-center justify-center gap-1.5 tap-scale cursor-pointer whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5 text-[var(--app-text-muted)] shrink-0" />
                        <span>{closingYear}年度を繰越</span>
                      </button>
                    ) : (
                      <div className="flex-1 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmClosing(false);
                            onYearEndClosing(closingYear);
                          }}
                          className="flex-1 min-h-[44px] px-2.5 rounded-xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] text-xs font-semibold flex items-center justify-center tap-scale cursor-pointer whitespace-nowrap"
                        >
                          {Number(closingYear) + 1}年度へ実行
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playFeedback('tap');
                            setConfirmClosing(false);
                          }}
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-medium text-[var(--app-text-secondary)] tap-scale cursor-pointer whitespace-nowrap"
                        >
                          やめる
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 繰越を元に戻す（繰越済み年度がある場合のみ表示） */}
                  {carriedOverYears.length > 0 && (
                    <div className="pt-2.5 border-t border-[var(--app-border)] space-y-2">
                      <div className="text-[11px] font-medium text-[var(--app-text-muted)]">
                        繰越済みの年度: {carriedOverYears.map((y) => `${y}年度`).join('・')}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const target =
                            selectedFiscalYear !== 'all' && carriedOverYears.includes(selectedFiscalYear)
                              ? selectedFiscalYear
                              : carriedOverYears[0];
                          setConfirmClosing(false);
                          onUndoYearEndClosing(target);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-muted)] text-xs sm:text-sm font-semibold text-[var(--app-clay)] flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4 shrink-0" />
                        <span>
                          {(selectedFiscalYear !== 'all' && carriedOverYears.includes(selectedFiscalYear)
                            ? selectedFiscalYear
                            : carriedOverYears[0])}
                          年度の繰越を元に戻す（
                          {Number(
                            selectedFiscalYear !== 'all' && carriedOverYears.includes(selectedFiscalYear)
                              ? selectedFiscalYear
                              : carriedOverYears[0]
                          ) - 1}
                          年度へ）
                        </span>
                      </button>

                      {carriedOverYears.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmClosing(false);
                            onUndoAllCarryForward();
                          }}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--app-border)] bg-transparent hover:bg-[var(--app-surface-muted)] text-xs font-semibold text-[var(--app-text-secondary)] flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            繰越をすべて取り消して
                            {Number(carriedOverYears[carriedOverYears.length - 1]) - 1}
                            年度へ戻す
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* 補助リンク */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onClose();
                      onOpenAoShiro();
                    }}
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-muted)] text-xs font-medium text-[var(--app-text-secondary)] flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4 shrink-0" />
                    <span>青色・白色の違い</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      onClose();
                      onResetDefault();
                    }}
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-muted)] text-xs font-medium text-[var(--app-text-secondary)] flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 shrink-0" />
                    <span>サンプルへ戻す</span>
                  </button>
                </div>
              </section>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
