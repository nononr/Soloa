import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, PanInfo } from 'motion/react';
import {
  X,
  Volume2,
  VolumeX,
  Vibrate,
  Palette,
  Globe,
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
  BarChart3,
} from 'lucide-react';
import { AppTheme, UserSettings } from '../types';
import { playFeedback } from '../utils/soundEngine';
import { LANGUAGE_OPTIONS, useI18n } from '../i18n/translations';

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

const THEME_SWATCHES: { id: AppTheme; bgSwatch: string; accentSwatch: string }[] = [
  { id: 'greige', bgSwatch: '#F5F2EC', accentSwatch: '#342F2A' },
  { id: 'cool-gray', bgSwatch: '#EEF2F6', accentSwatch: '#223042' },
  { id: 'light', bgSwatch: '#FFFFFF', accentSwatch: '#18181B' },
  { id: 'muted-green', bgSwatch: '#ECF1ED', accentSwatch: '#2B4F40' },
  { id: 'dark', bgSwatch: '#201E1C', accentSwatch: '#EAE3D9' },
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
  const { t } = useI18n();
  const [closingYear, setClosingYear] = useState<string>(
    selectedFiscalYear !== 'all' ? selectedFiscalYear : availableFiscalYears[0] || String(new Date().getFullYear())
  );
  const [confirmClosing, setConfirmClosing] = useState(false);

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

  const undoTargetYear =
    selectedFiscalYear !== 'all' && carriedOverYears.includes(selectedFiscalYear)
      ? selectedFiscalYear
      : carriedOverYears[0];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={t.settingsHeader}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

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

            {/* ヘッダー */}
            <div className="flex items-center justify-between px-4 pb-3 border-b border-[var(--app-border)] shrink-0">
              <h2 className="text-lg font-bold tracking-tight text-[var(--app-text)]">
                {t.settingsHeader}
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer"
                aria-label={t.cancelBtn}
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* コンテンツ */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6 pb-safe">
              {/* セクション1: 言語設定（日本語 / English / 한국어 / 中文） */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  <span>{t.settingsLanguageSection}</span>
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = settings.language === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ ...settings, language: opt.id });
                          playFeedback('tap');
                        }}
                        aria-pressed={active}
                        className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-between gap-2 tap-scale cursor-pointer ${
                          active
                            ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-[var(--app-accent-text)] shadow-sm'
                            : 'border-[var(--app-border)] bg-[var(--app-surface-subtle)] text-[var(--app-text)] hover:bg-[var(--app-surface-muted)]'
                        }`}
                      >
                        <span className="truncate">{opt.nativeLabel}</span>
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                            active ? 'bg-white/15' : 'bg-[var(--app-surface-muted)] text-[var(--app-text-muted)]'
                          }`}
                        >
                          {opt.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* セクション2: テーマカラー設定（5色） */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5" />
                  <span>{t.settingsThemeSection}</span>
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {THEME_SWATCHES.map((opt) => {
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
                          <span className="truncate">{t.themeNames[opt.id]}</span>
                        </span>
                        {active && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white/15 shrink-0">
                            {t.themeSelected}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* セクション2.5: 表示設定（収支グラフ ON/OFF） */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>
                    {settings.language === 'en'
                      ? 'Display'
                      : settings.language === 'ko'
                        ? '화면 표시'
                        : settings.language === 'zh'
                          ? '显示设置'
                          : '表示設定'}
                  </span>
                </h3>
                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] overflow-hidden">
                  <div className="flex items-center justify-between gap-4 px-4 py-3 min-h-[56px]">
                    <div className="flex items-center gap-3 min-w-0">
                      <BarChart3 className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-base font-medium text-[var(--app-text)] leading-snug">
                          {settings.language === 'en'
                            ? 'Show Cashflow Chart'
                            : settings.language === 'ko'
                              ? '수지 그래프 표시'
                              : settings.language === 'zh'
                                ? '显示收支图表'
                                : '収支グラフを表示'}
                        </div>
                        <div className="text-xs text-[var(--app-text-muted)]">
                          {settings.language === 'en'
                            ? 'Display monthly revenue, expense & profit chart'
                            : settings.language === 'ko'
                              ? '월별 매출·경비·순이익 추이 그래프를 표시합니다'
                              : settings.language === 'zh'
                                ? '展示按月营业收入、费用与利润趋势图'
                                : '月別の売上・経費・純利益グラフを表示します'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.showIncomeChart}
                      aria-label={
                        settings.language === 'en'
                          ? 'Show Cashflow Chart'
                          : settings.language === 'ko'
                            ? '수지 그래프 표시'
                            : settings.language === 'zh'
                              ? '显示收支图表'
                              : '収支グラフを表示'
                      }
                      onClick={() => {
                        const next = { ...settings, showIncomeChart: !settings.showIncomeChart };
                        onUpdateSettings(next);
                        playFeedback('tap');
                      }}
                      className="min-w-[52px] min-h-[44px] flex items-center justify-end cursor-pointer tap-scale shrink-0"
                    >
                      <span
                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${
                          settings.showIncomeChart ? 'bg-[var(--app-accent)]' : 'bg-[var(--app-border-strong)]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-[var(--app-surface)] shadow-sm transition-transform duration-200 ${
                            settings.showIncomeChart ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>
              </section>

              {/* セクション3: サウンド・触覚設定 */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1">
                  {t.settingsSoundSection}
                </h3>

                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] divide-y divide-[var(--app-border)] overflow-hidden">
                  <div className="flex items-center justify-between gap-4 px-4 py-3 min-h-[56px]">
                    <div className="flex items-center gap-3 min-w-0">
                      {settings.soundEnabled ? (
                        <Volume2 className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                      ) : (
                        <VolumeX className="w-5 h-5 text-[var(--app-text-muted)] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-base font-medium text-[var(--app-text)] leading-snug">
                          {t.soundLabel}
                        </div>
                        <div className="text-xs text-[var(--app-text-muted)]">{t.soundDesc}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.soundEnabled}
                      aria-label={t.soundLabel}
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
                          settings.soundEnabled ? 'bg-[var(--app-accent)]' : 'bg-[var(--app-border-strong)]'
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

                  <div className={`px-4 py-3.5 transition-opacity ${settings.soundEnabled ? 'opacity-100' : 'opacity-45'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="kakutei-volume-slider" className="text-sm font-medium text-[var(--app-text-secondary)]">
                        {t.volumeLabel}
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
                          {t.previewSoundBtn}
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

                  <div className="flex items-center justify-between gap-4 px-4 py-3 min-h-[56px]">
                    <div className="flex items-center gap-3 min-w-0">
                      <Vibrate className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-base font-medium text-[var(--app-text)] leading-snug">
                          {t.vibrationLabel}
                        </div>
                        <div className="text-xs text-[var(--app-text-muted)]">{t.vibrationDesc}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.vibrationEnabled}
                      aria-label={t.vibrationLabel}
                      onClick={() => {
                        const next = { ...settings, vibrationEnabled: !settings.vibrationEnabled };
                        onUpdateSettings(next);
                        if (next.vibrationEnabled) playFeedback('tap');
                      }}
                      className="min-w-[52px] min-h-[44px] flex items-center justify-end cursor-pointer tap-scale shrink-0"
                    >
                      <span
                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${
                          settings.vibrationEnabled ? 'bg-[var(--app-accent)]' : 'bg-[var(--app-border-strong)]'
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

              {/* セクション4: 管理・サポート */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1">
                  {t.settingsManageSection}
                </h3>
                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] divide-y divide-[var(--app-border)] overflow-hidden">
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
                        <div className="text-base font-medium text-[var(--app-text)]">{t.trashTitle}</div>
                        <div className="text-xs text-[var(--app-text-muted)]">{t.trashDesc}</div>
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
                        <div className="text-base font-medium text-[var(--app-text)]">{t.contactTitle}</div>
                        <div className="text-xs text-[var(--app-text-muted)]">{t.contactDesc}</div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[var(--app-text-muted)] shrink-0" />
                  </button>
                </div>
              </section>

              {/* セクション5: 出力 */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.settingsExportSection}</span>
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
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">{t.exportExcelTitle}</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">{t.exportExcelSub}</div>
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
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">{t.exportPdfTitle}</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">{t.exportPdfSub}</div>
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
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">{t.exportCsvTitle}</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">{t.exportCsvSub}</div>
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
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">{t.exportJsonTitle}</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">{t.exportJsonSub}</div>
                    </div>
                  </button>
                </div>
              </section>

              {/* セクション6: 読込 */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{t.settingsImportSection}</span>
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
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">{t.importDocTitle}</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">{t.importDocSub}</div>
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
                      <div className="text-sm font-semibold text-[var(--app-text)] truncate">{t.importJsonTitle}</div>
                      <div className="text-[11px] text-[var(--app-text-muted)] truncate">{t.importJsonSub}</div>
                    </div>
                  </button>
                </div>
              </section>

              {/* セクション7: 年度繰越処理 */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--app-text-muted)] px-1 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t.settingsClosingSection}</span>
                </h3>
                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] p-3.5 space-y-3">
                  <p className="text-xs text-[var(--app-text-muted)] leading-relaxed">{t.closingDesc}</p>

                  <div className="flex items-center gap-2">
                    <div className="relative h-[44px] w-[124px] shrink-0 flex items-center app-surface rounded-xl border border-[var(--app-border)]">
                      <select
                        aria-label={t.yearAria}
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
                            {t.fiscalYearSuffix(y)}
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
                        <span>{t.closingRunBtn(closingYear)}</span>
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
                          {t.closingConfirmBtn(Number(closingYear) + 1)}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playFeedback('tap');
                            setConfirmClosing(false);
                          }}
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-medium text-[var(--app-text-secondary)] tap-scale cursor-pointer whitespace-nowrap"
                        >
                          {t.cancelBtn}
                        </button>
                      </div>
                    )}
                  </div>

                  {carriedOverYears.length > 0 && undoTargetYear && (
                    <div className="pt-2.5 border-t border-[var(--app-border)] space-y-2">
                      <div className="text-[11px] font-medium text-[var(--app-text-muted)]">
                        {t.carriedYearsLabel}: {carriedOverYears.map((y) => t.fiscalYearSuffix(y)).join(' · ')}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmClosing(false);
                          onUndoYearEndClosing(undoTargetYear);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-muted)] text-xs sm:text-sm font-semibold text-[var(--app-clay)] flex items-center justify-center gap-1.5 tap-scale cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4 shrink-0" />
                        <span>{t.undoClosingBtn(undoTargetYear, Number(undoTargetYear) - 1)}</span>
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
                            {t.undoAllClosingBtn(Number(carriedOverYears[carriedOverYears.length - 1]) - 1)}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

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
                    <span>{t.aoShiroGuideBtn}</span>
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
                    <span>{t.resetSampleBtn}</span>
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
