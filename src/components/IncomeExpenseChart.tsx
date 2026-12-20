import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { BarChart3, TrendingUp, EyeOff, Calendar } from 'lucide-react';
import { AppLanguage, JournalEntry } from '../types';
import { buildCashflowSeries, CashflowBucket } from '../utils/bookkeeping';
import { playFeedback } from '../utils/soundEngine';
import { useI18n } from '../i18n/translations';

interface IncomeExpenseChartProps {
  entries: JournalEntry[];
  selectedFiscalYear: string;
  selectedMonth: string;
  onSelectMonth?: (monthKey: string) => void;
  onHide: () => void;
}

interface ChartCopy {
  kicker: string;
  titleMonthly: (year: string) => string;
  titleYearly: string;
  modeBar: string;
  modeCumulative: string;
  hideBtn: string;
  legendRevenue: string;
  legendExpense: string;
  legendNet: string;
  netBalanceLabel: string;
  emptyText: string;
  tapMonthHint: string;
  selectedMonthTag: string;
  resetMonthBtn: string;
}

const CHART_COPY: Record<AppLanguage, ChartCopy> = {
  ja: {
    kicker: '収支グラフ · Cashflow Overview',
    titleMonthly: (y) => `${y}年度 月別 収支推移`,
    titleYearly: '年度別 収支推移',
    modeBar: '月別・収支',
    modeCumulative: '累計推移',
    hideBtn: '非表示',
    legendRevenue: '売上',
    legendExpense: '経費',
    legendNet: '純利益',
    netBalanceLabel: '収支差額',
    emptyText: '表示できる収支データがありません。仕訳を登録するとグラフが自動描画されます。',
    tapMonthHint: '棒グラフをタップするとその月で絞り込めます',
    selectedMonthTag: '選択中',
    resetMonthBtn: '通年に戻す',
  },
  en: {
    kicker: 'Cashflow Chart · Income & Expenses',
    titleMonthly: (y) => `FY ${y} Monthly Income & Expenses`,
    titleYearly: 'Yearly Income & Expenses',
    modeBar: 'By Period',
    modeCumulative: 'Cumulative',
    hideBtn: 'Hide',
    legendRevenue: 'Sales',
    legendExpense: 'Expenses',
    legendNet: 'Net Income',
    netBalanceLabel: 'Net Balance',
    emptyText: 'No revenue or expense data yet. Record entries to visualize your cashflow.',
    tapMonthHint: 'Click or tap any month to filter entries',
    selectedMonthTag: 'Selected',
    resetMonthBtn: 'Full Year',
  },
  ko: {
    kicker: '수지 그래프 · Cashflow Overview',
    titleMonthly: (y) => `${y}년도 월별 수지 추이`,
    titleYearly: '연도별 수지 추이',
    modeBar: '기간별',
    modeCumulative: '누적 추이',
    hideBtn: '숨기기',
    legendRevenue: '매출',
    legendExpense: '경비',
    legendNet: '순이익',
    netBalanceLabel: '수지 차액',
    emptyText: '표시할 수지 데이터가 없습니다. 분개를 등록하면 그래프가 자동으로 그려집니다.',
    tapMonthHint: '월 막대를 탭하면 해당 월로 필터링됩니다',
    selectedMonthTag: '선택됨',
    resetMonthBtn: '연간 보기',
  },
  zh: {
    kicker: '收支图表 · Cashflow Overview',
    titleMonthly: (y) => `${y}年度 月度收支趋势`,
    titleYearly: '年度收支趋势',
    modeBar: '按月/年',
    modeCumulative: '累计趋势',
    hideBtn: '隐藏',
    legendRevenue: '营业收入',
    legendExpense: '费用支出',
    legendNet: '净利润',
    netBalanceLabel: '收支结余',
    emptyText: '暂无可显示的收支数据，登记分录后将自动生成图表。',
    tapMonthHint: '点击或轻触任意月份柱条可筛选该月明细',
    selectedMonthTag: '已选',
    resetMonthBtn: '查看全年',
  },
};

function formatCompactYen(value: number, lang: AppLanguage): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs === 0) return '¥0';
  if (lang === 'en') {
    if (abs >= 1_000_000) return `${sign}¥${(abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`;
    if (abs >= 1_000) return `${sign}¥${Math.round(abs / 1_000)}k`;
    return `${sign}¥${abs}`;
  }
  const manUnit = lang === 'ko' ? '만' : '万';
  if (abs >= 10_000) {
    const man = abs / 10_000;
    const formatted = man >= 100 || Number.isInteger(man) ? Math.round(man).toString() : man.toFixed(1);
    return `${sign}¥${formatted}${manUnit}`;
  }
  if (abs >= 1_000) return `${sign}¥${(abs / 1_000).toFixed(1)}k`;
  return `${sign}¥${abs}`;
}

export const IncomeExpenseChart: React.FC<IncomeExpenseChartProps> = ({
  entries,
  selectedFiscalYear,
  selectedMonth,
  onSelectMonth,
  onHide,
}) => {
  const { lang, t } = useI18n();
  const copy = CHART_COPY[lang];

  const [chartMode, setChartMode] = useState<'bar' | 'cumulative'>('bar');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const series = useMemo(
    () => buildCashflowSeries(entries, selectedFiscalYear),
    [entries, selectedFiscalYear]
  );

  const hasAnyData = useMemo(
    () => series.some((b) => b.revenues !== 0 || b.expenses !== 0),
    [series]
  );

  // Determine which bucket to highlight in the top detail bar
  const focusedBucket: CashflowBucket | null = useMemo(() => {
    if (series.length === 0) return null;
    if (hoveredKey) {
      const hit = series.find((b) => b.key === hoveredKey);
      if (hit) return hit;
    }
    if (selectedFiscalYear !== 'all' && selectedMonth !== 'all') {
      const hit = series.find((b) => b.key === selectedMonth);
      if (hit) return hit;
    }
    // Otherwise pick the latest non-zero bucket
    for (let i = series.length - 1; i >= 0; i--) {
      if (series[i].revenues !== 0 || series[i].expenses !== 0) return series[i];
    }
    return series[0];
  }, [series, hoveredKey, selectedFiscalYear, selectedMonth]);

  // SVG Layout geometry
  const W = 680;
  const H = 228;
  const padL = 56;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const { minVal, maxVal, zeroY, yTicks } = useMemo(() => {
    let hi = 0;
    let lo = 0;
    for (const b of series) {
      if (chartMode === 'bar') {
        hi = Math.max(hi, b.revenues, b.expenses, b.netIncome);
        lo = Math.min(lo, b.revenues, b.expenses, b.netIncome, 0);
      } else {
        hi = Math.max(hi, b.cumRevenues, b.cumExpenses, b.cumNetIncome);
        lo = Math.min(lo, b.cumRevenues, b.cumExpenses, b.cumNetIncome, 0);
      }
    }
    if (hi === 0 && lo === 0) hi = 100_000;
    const paddedHi = hi > 0 ? Math.ceil((hi * 1.12) / 10_000) * 10_000 : 0;
    const paddedLo = lo < 0 ? -Math.ceil((Math.abs(lo) * 1.15) / 10_000) * 10_000 : 0;
    const span = Math.max(paddedHi - paddedLo, 1);
    const zY = padT + (paddedHi / span) * plotH;
    const ticks: number[] = [];
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      ticks.push(paddedLo + (span * i) / steps);
    }
    return { minVal: paddedLo, maxVal: paddedHi, zeroY: zY, yTicks: ticks };
  }, [series, chartMode, plotH]);

  const toY = (val: number) => {
    const span = Math.max(maxVal - minVal, 1);
    return padT + ((maxVal - val) / span) * plotH;
  };

  const count = Math.max(series.length, 1);
  const slotW = plotW / count;
  const xCenter = (idx: number) => padL + slotW * idx + slotW / 2;

  const buildPolyline = (getter: (b: CashflowBucket) => number) =>
    series.map((b, i) => `${xCenter(i).toFixed(1)},${toY(getter(b)).toFixed(1)}`).join(' ');

  const buildAreaPath = (getter: (b: CashflowBucket) => number) => {
    if (series.length === 0) return '';
    const pts = series.map((b, i) => `${xCenter(i).toFixed(1)},${toY(getter(b)).toFixed(1)}`);
    const firstX = xCenter(0).toFixed(1);
    const lastX = xCenter(series.length - 1).toFixed(1);
    return `M ${firstX},${zeroY.toFixed(1)} L ${pts.join(' L ')} L ${lastX},${zeroY.toFixed(1)} Z`;
  };

  const formatBucketTitle = (b: CashflowBucket) => {
    if (selectedFiscalYear !== 'all') {
      return `${selectedFiscalYear} ${t.monthLabel(Number(b.key))}`;
    }
    return t.fiscalYearSuffix(b.key);
  };

  const formatAxisLabel = (b: CashflowBucket) => {
    if (selectedFiscalYear !== 'all') {
      return lang === 'en' ? t.monthLabel(Number(b.key)) : `${Number(b.key)}`;
    }
    return b.label;
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22 }}
      className="app-card rounded-2xl p-4 sm:p-6 flex flex-col gap-4"
      aria-label={selectedFiscalYear === 'all' ? copy.titleYearly : copy.titleMonthly(selectedFiscalYear)}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] uppercase font-bold tracking-wider text-[var(--app-text-muted)] block">
            {copy.kicker}
          </span>
          <h3 className="font-bold text-[var(--app-text)] text-base mt-0.5 flex items-center gap-2 flex-wrap">
            <span>
              {selectedFiscalYear === 'all' ? copy.titleYearly : copy.titleMonthly(selectedFiscalYear)}
            </span>
            {selectedFiscalYear !== 'all' && selectedMonth !== 'all' && onSelectMonth && (
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  onSelectMonth('all');
                }}
                className="text-[11px] font-semibold px-2 py-0.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)] hover:text-[var(--app-text)] cursor-pointer"
              >
                {copy.resetMonthBtn}
              </button>
            )}
          </h3>
        </div>

        {/* Mode Toggle + Hide Button */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center bg-[var(--app-surface-muted)] p-1 rounded-xl border border-[var(--app-border)] text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setChartMode('bar');
              }}
              className={`min-h-[34px] px-2.5 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer ${
                chartMode === 'bar'
                  ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs border border-[var(--app-border)]'
                  : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{copy.modeBar}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setChartMode('cumulative');
              }}
              className={`min-h-[34px] px-2.5 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer ${
                chartMode === 'cumulative'
                  ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs border border-[var(--app-border)]'
                  : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{copy.modeCumulative}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              playFeedback('tap');
              onHide();
            }}
            className="min-h-[42px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-xs font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] inline-flex items-center gap-1.5 tap-scale cursor-pointer"
            title={copy.hideBtn}
            aria-label={copy.hideBtn}
          >
            <EyeOff className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{copy.hideBtn}</span>
          </button>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="rounded-xl bg-[var(--app-surface-subtle)] border border-dashed border-[var(--app-border)] py-10 px-4 text-center text-xs sm:text-sm text-[var(--app-text-muted)]">
          {copy.emptyText}
        </div>
      ) : (
        <>
          {/* Active Bucket Inspection Strip (mobile-friendly tooltip replacement) */}
          {focusedBucket && (
            <div className="rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-[var(--app-text)]">
                <Calendar className="w-3.5 h-3.5 text-[var(--app-text-muted)]" />
                <span className="font-mono tabular-nums">{formatBucketTitle(focusedBucket)}</span>
                {selectedFiscalYear !== 'all' && selectedMonth === focusedBucket.key && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--app-accent)] text-[var(--app-accent-text)]">
                    {copy.selectedMonthTag}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[var(--app-text-secondary)]">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--app-sage)' }} />
                  <span>{copy.legendRevenue}</span>
                  <strong className="text-[var(--app-text)]">
                    ¥{(chartMode === 'bar' ? focusedBucket.revenues : focusedBucket.cumRevenues).toLocaleString()}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--app-text-secondary)]">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--app-clay)' }} />
                  <span>{copy.legendExpense}</span>
                  <strong className="text-[var(--app-text)]">
                    ¥{(chartMode === 'bar' ? focusedBucket.expenses : focusedBucket.cumExpenses).toLocaleString()}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--app-text-secondary)]">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--app-accent)' }} />
                  <span>{copy.netBalanceLabel}</span>
                  <strong
                    style={{
                      color:
                        (chartMode === 'bar' ? focusedBucket.netIncome : focusedBucket.cumNetIncome) >= 0
                          ? 'var(--app-sage)'
                          : 'var(--app-clay)',
                    }}
                  >
                    {(chartMode === 'bar' ? focusedBucket.netIncome : focusedBucket.cumNetIncome) >= 0 ? '+' : ''}
                    ¥{(chartMode === 'bar' ? focusedBucket.netIncome : focusedBucket.cumNetIncome).toLocaleString()}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {/* Responsive SVG Chart */}
          <div className="w-full overflow-x-auto no-scrollbar">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full min-w-[320px] h-auto select-none"
              role="img"
              aria-label={selectedFiscalYear === 'all' ? copy.titleYearly : copy.titleMonthly(selectedFiscalYear)}
              onMouseLeave={() => setHoveredKey(null)}
            >
              {/* Horizontal Gridlines & Y-Axis Ticks */}
              {yTicks.map((val, idx) => {
                const y = toY(val);
                const isZero = Math.abs(val) < 0.01;
                return (
                  <g key={idx}>
                    <line
                      x1={padL}
                      x2={W - padR}
                      y1={y}
                      y2={y}
                      stroke={isZero ? 'var(--app-border-strong)' : 'var(--app-border)'}
                      strokeWidth={isZero ? 1.2 : 0.8}
                      strokeDasharray={isZero ? undefined : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="var(--app-text-muted)"
                      fontSize="10"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {formatCompactYen(Math.round(val), lang)}
                    </text>
                  </g>
                );
              })}

              {/* BAR MODE: Paired Revenue & Expense Bars + Net Profit Line */}
              {chartMode === 'bar' && (
                <>
                  {series.map((b, i) => {
                    const cx = xCenter(i);
                    const barW = Math.min(18, Math.max(7, slotW * 0.28));
                    const gap = 3;
                    const revY = toY(Math.max(b.revenues, 0));
                    const revH = Math.max(0, zeroY - revY);
                    const expY = toY(Math.max(b.expenses, 0));
                    const expH = Math.max(0, zeroY - expY);
                    const isFocused = focusedBucket?.key === b.key;
                    const isSelectedMonth = selectedFiscalYear !== 'all' && selectedMonth === b.key;

                    return (
                      <g
                        key={b.key}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredKey(b.key)}
                        onClick={() => {
                          setHoveredKey(b.key);
                          if (selectedFiscalYear !== 'all' && onSelectMonth) {
                            playFeedback('tap');
                            onSelectMonth(selectedMonth === b.key ? 'all' : b.key);
                          }
                        }}
                      >
                        {/* Hover/Selected Column Backdrop */}
                        <rect
                          x={padL + slotW * i + 2}
                          y={padT}
                          width={Math.max(slotW - 4, 8)}
                          height={plotH}
                          rx={8}
                          fill={isSelectedMonth || isFocused ? 'var(--app-surface-muted)' : 'transparent'}
                          opacity={isSelectedMonth ? 0.9 : isFocused ? 0.65 : 0}
                        />

                        {/* Revenue Bar */}
                        {revH > 0 && (
                          <rect
                            x={cx - barW - gap / 2}
                            y={revY}
                            width={barW}
                            height={Math.max(revH, 2)}
                            rx={3}
                            fill="var(--app-sage)"
                            opacity={isFocused || isSelectedMonth ? 1 : 0.85}
                          />
                        )}

                        {/* Expense Bar */}
                        {expH > 0 && (
                          <rect
                            x={cx + gap / 2}
                            y={expY}
                            width={barW}
                            height={Math.max(expH, 2)}
                            rx={3}
                            fill="var(--app-clay)"
                            opacity={isFocused || isSelectedMonth ? 1 : 0.85}
                          />
                        )}

                        {/* X-axis label */}
                        <text
                          x={cx}
                          y={H - 8}
                          textAnchor="middle"
                          fill={isSelectedMonth || isFocused ? 'var(--app-text)' : 'var(--app-text-muted)'}
                          fontSize="11"
                          fontWeight={isSelectedMonth || isFocused ? 700 : 500}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {formatAxisLabel(b)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Net Income Trend Line */}
                  {series.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="var(--app-accent)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={buildPolyline((b) => b.netIncome)}
                      pointerEvents="none"
                    />
                  )}
                  {series.map((b, i) => {
                    const isFocused = focusedBucket?.key === b.key;
                    return (
                      <circle
                        key={`dot-${b.key}`}
                        cx={xCenter(i)}
                        cy={toY(b.netIncome)}
                        r={isFocused ? 4.5 : 3}
                        fill="var(--app-surface)"
                        stroke="var(--app-accent)"
                        strokeWidth={isFocused ? 2.5 : 2}
                        pointerEvents="none"
                      />
                    );
                  })}
                </>
              )}

              {/* CUMULATIVE MODE: Area & Smooth Lines */}
              {chartMode === 'cumulative' && (
                <>
                  {/* Soft Revenue Fill */}
                  <path d={buildAreaPath((b) => b.cumRevenues)} fill="var(--app-sage)" opacity="0.12" pointerEvents="none" />
                  <path d={buildAreaPath((b) => b.cumExpenses)} fill="var(--app-clay)" opacity="0.10" pointerEvents="none" />

                  {series.length > 1 && (
                    <>
                      <polyline
                        fill="none"
                        stroke="var(--app-sage)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={buildPolyline((b) => b.cumRevenues)}
                        pointerEvents="none"
                      />
                      <polyline
                        fill="none"
                        stroke="var(--app-clay)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={buildPolyline((b) => b.cumExpenses)}
                        pointerEvents="none"
                      />
                      <polyline
                        fill="none"
                        stroke="var(--app-accent)"
                        strokeWidth="2.2"
                        strokeDasharray="4 3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={buildPolyline((b) => b.cumNetIncome)}
                        pointerEvents="none"
                      />
                    </>
                  )}

                  {series.map((b, i) => {
                    const cx = xCenter(i);
                    const isFocused = focusedBucket?.key === b.key;
                    const isSelectedMonth = selectedFiscalYear !== 'all' && selectedMonth === b.key;
                    return (
                      <g
                        key={b.key}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredKey(b.key)}
                        onClick={() => {
                          setHoveredKey(b.key);
                          if (selectedFiscalYear !== 'all' && onSelectMonth) {
                            playFeedback('tap');
                            onSelectMonth(selectedMonth === b.key ? 'all' : b.key);
                          }
                        }}
                      >
                        <rect
                          x={padL + slotW * i}
                          y={padT}
                          width={slotW}
                          height={plotH}
                          fill="transparent"
                        />
                        {isFocused && (
                          <line
                            x1={cx}
                            x2={cx}
                            y1={padT}
                            y2={padT + plotH}
                            stroke="var(--app-border-strong)"
                            strokeWidth="1"
                            strokeDasharray="2 2"
                            pointerEvents="none"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={toY(b.cumRevenues)}
                          r={isFocused ? 4.5 : 2.8}
                          fill="var(--app-sage)"
                          pointerEvents="none"
                        />
                        <circle
                          cx={cx}
                          cy={toY(b.cumExpenses)}
                          r={isFocused ? 4.5 : 2.8}
                          fill="var(--app-clay)"
                          pointerEvents="none"
                        />
                        <circle
                          cx={cx}
                          cy={toY(b.cumNetIncome)}
                          r={isFocused ? 4.5 : 2.8}
                          fill="var(--app-surface)"
                          stroke="var(--app-accent)"
                          strokeWidth="2"
                          pointerEvents="none"
                        />
                        <text
                          x={cx}
                          y={H - 8}
                          textAnchor="middle"
                          fill={isSelectedMonth || isFocused ? 'var(--app-text)' : 'var(--app-text-muted)'}
                          fontSize="11"
                          fontWeight={isSelectedMonth || isFocused ? 700 : 500}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {formatAxisLabel(b)}
                        </text>
                      </g>
                    );
                  })}
                </>
              )}
            </svg>
          </div>

          {/* Legend & Hint Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--app-text-muted)]">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--app-sage)' }} />
                <span>{copy.legendRevenue}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--app-clay)' }} />
                <span>{copy.legendExpense}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-3 h-0.5 rounded-full inline-block" style={{ backgroundColor: 'var(--app-accent)' }} />
                <span>{copy.legendNet}</span>
              </span>
            </div>
            {selectedFiscalYear !== 'all' && onSelectMonth && (
              <span>{copy.tapMonthHint}</span>
            )}
          </div>
        </>
      )}
    </motion.section>
  );
};
