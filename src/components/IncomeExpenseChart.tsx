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
    kicker: '収支グラフ',
    titleMonthly: (y) => `${y}年度 収支推移`,
    titleYearly: '年度別 収支推移',
    modeBar: '月別',
    modeCumulative: '累計',
    hideBtn: '非表示',
    legendRevenue: '売上',
    legendExpense: '経費',
    legendNet: '純利益',
    netBalanceLabel: '収支',
    emptyText: '表示できる収支データがありません。仕訳を登録するとグラフが自動描画されます。',
    tapMonthHint: '各月をタップして絞り込み',
    selectedMonthTag: '選択中',
    resetMonthBtn: '通年へ',
  },
  en: {
    kicker: 'Cashflow Chart',
    titleMonthly: (y) => `FY ${y} Cashflow`,
    titleYearly: 'Yearly Cashflow',
    modeBar: 'Monthly',
    modeCumulative: 'Cumulative',
    hideBtn: 'Hide',
    legendRevenue: 'Sales',
    legendExpense: 'Expenses',
    legendNet: 'Net',
    netBalanceLabel: 'Net',
    emptyText: 'No revenue or expense data yet. Record entries to visualize your cashflow.',
    tapMonthHint: 'Tap a month to filter',
    selectedMonthTag: 'Selected',
    resetMonthBtn: 'Full Year',
  },
  ko: {
    kicker: '수지 그래프',
    titleMonthly: (y) => `${y}년도 수지 추이`,
    titleYearly: '연도별 수지 추이',
    modeBar: '월별',
    modeCumulative: '누적',
    hideBtn: '숨기기',
    legendRevenue: '매출',
    legendExpense: '경비',
    legendNet: '순이익',
    netBalanceLabel: '수지',
    emptyText: '표시할 수지 데이터가 없습니다. 분개를 등록하면 그래프가 자동으로 그려집니다.',
    tapMonthHint: '월을 탭하여 필터링',
    selectedMonthTag: '선택됨',
    resetMonthBtn: '연간',
  },
  zh: {
    kicker: '收支图表',
    titleMonthly: (y) => `${y}年度 收支趋势`,
    titleYearly: '年度收支趋势',
    modeBar: '月度',
    modeCumulative: '累计',
    hideBtn: '隐藏',
    legendRevenue: '收入',
    legendExpense: '支出',
    legendNet: '利润',
    netBalanceLabel: '结余',
    emptyText: '暂无可显示的收支数据，登记分录后将自动生成图表。',
    tapMonthHint: '轻触月份筛选明细',
    selectedMonthTag: '已选',
    resetMonthBtn: '全年',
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
  return `${sign}¥${abs.toLocaleString()}`;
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

  // SVG Layout geometry (compact aspect ratio for mobile & desktop)
  const W = 680;
  const H = 200;
  const padL = 56;
  const padR = 14;
  const padT = 14;
  const padB = 26;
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
        hi = Math.max(hi, b.cumNetIncome, 0);
        lo = Math.min(lo, b.cumNetIncome, 0);
      }
    }
    if (hi === 0 && lo === 0) hi = 100_000;
    const paddedHi = hi > 0 ? Math.ceil((hi * 1.16) / 10_000) * 10_000 : 0;
    const paddedLo = lo < 0 ? -Math.ceil((Math.abs(lo) * 1.18) / 10_000) * 10_000 : 0;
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

  // Latest index with actual recorded revenue or expense (for clean projection styling in cumulative mode)
  const lastActiveIdx = useMemo(() => {
    for (let i = series.length - 1; i >= 0; i--) {
      if (series[i].revenues !== 0 || series[i].expenses !== 0) return i;
    }
    return Math.max(0, series.length - 1);
  }, [series]);

  const buildPolyline = (getter: (b: CashflowBucket) => number) =>
    series.map((b, i) => `${xCenter(i).toFixed(1)},${toY(getter(b)).toFixed(1)}`).join(' ');

  // Smooth monotone-like cubic Bezier path for modern fintech area chart
  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const midX = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${midX},${p0.y.toFixed(1)} ${midX},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const formatBucketTitle = (b: CashflowBucket) => {
    if (selectedFiscalYear !== 'all') {
      if (lang === 'en') return `${t.monthLabel(Number(b.key))} ${selectedFiscalYear}`;
      if (lang === 'ko') return `${selectedFiscalYear}년 ${Number(b.key)}월`;
      return `${selectedFiscalYear}年${Number(b.key)}月`;
    }
    return t.fiscalYearSuffix(b.key);
  };

  const formatAxisLabel = (b: CashflowBucket) => {
    if (selectedFiscalYear !== 'all') {
      return lang === 'en' ? t.monthLabel(Number(b.key)) : `${Number(b.key)}`;
    }
    return b.label;
  };

  const cumSummary = useMemo(() => {
    if (!focusedBucket) return null;
    const rev = Math.max(0, focusedBucket.cumRevenues);
    const exp = Math.max(0, focusedBucket.cumExpenses);
    const net = focusedBucket.cumNetIncome;
    const base = Math.max(rev, exp, Math.abs(net), 1);
    const revPct = Math.round((rev / base) * 100);
    const expPct = Math.round((exp / base) * 100);
    const netPct = Math.round((Math.abs(net) / base) * 100);
    const marginRate = rev > 0 ? ((net / rev) * 100).toFixed(1) : null;
    const expenseRate = rev > 0 ? ((exp / rev) * 100).toFixed(1) : null;
    return { rev, exp, net, revPct, expPct, netPct, marginRate, expenseRate };
  }, [focusedBucket]);

  const cumulativeCurveLabel =
    lang === 'en'
      ? 'Cumulative Net Trend'
      : lang === 'ko'
        ? '누적 순이익 추이'
        : lang === 'zh'
          ? '累计利润趋势'
          : '累計収支の推移';

  const profitMarginLabel =
    lang === 'en'
      ? 'Margin'
      : lang === 'ko'
        ? '이익률'
        : lang === 'zh'
          ? '利润率'
          : '利益率';

  const expenseRatioLabel =
    lang === 'en'
      ? 'Exp. Ratio'
      : lang === 'ko'
        ? '경비율'
        : lang === 'zh'
          ? '费用率'
          : '経費率';

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22 }}
      className="app-card rounded-2xl p-3.5 sm:p-5 flex flex-col gap-3"
      aria-label={selectedFiscalYear === 'all' ? copy.titleYearly : copy.titleMonthly(selectedFiscalYear)}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2 flex-wrap">
          <h3 className="font-bold text-[var(--app-text)] text-xs sm:text-sm whitespace-nowrap">
            {selectedFiscalYear === 'all' ? copy.titleYearly : copy.titleMonthly(selectedFiscalYear)}
          </h3>
          {selectedFiscalYear !== 'all' && selectedMonth !== 'all' && onSelectMonth && (
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                onSelectMonth('all');
              }}
              className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)] hover:text-[var(--app-text)] whitespace-nowrap cursor-pointer"
            >
              {copy.resetMonthBtn}
            </button>
          )}
        </div>

        {/* Mode Toggle + Hide Button */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center bg-[var(--app-surface-muted)] p-0.5 rounded-lg border border-[var(--app-border)] text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setChartMode('bar');
              }}
              className={`h-[28px] px-2 rounded-md inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                chartMode === 'bar'
                  ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs border border-[var(--app-border)]'
                  : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              <span>{copy.modeBar}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setChartMode('cumulative');
              }}
              className={`h-[28px] px-2 rounded-md inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                chartMode === 'cumulative'
                  ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs border border-[var(--app-border)]'
                  : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              <span>{copy.modeCumulative}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              playFeedback('tap');
              onHide();
            }}
            className="h-[32px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-subtle)] hover:bg-[var(--app-surface-muted)] text-[11px] font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] inline-flex items-center gap-1 whitespace-nowrap tap-scale cursor-pointer"
            title={copy.hideBtn}
            aria-label={copy.hideBtn}
          >
            <EyeOff className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{copy.hideBtn}</span>
          </button>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="rounded-xl bg-[var(--app-surface-subtle)] border border-dashed border-[var(--app-border)] py-8 px-4 text-center text-xs text-[var(--app-text-muted)]">
          {copy.emptyText}
        </div>
      ) : (
        <>
          {/* BAR MODE: Compact Inspection Strip + Paired Bar Chart */}
          {chartMode === 'bar' && (
            <>
              {focusedBucket && (
                <div className="rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] px-3 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
                  <div className="flex items-center gap-1.5 font-bold text-[var(--app-text)] whitespace-nowrap">
                    <Calendar className="w-3 h-3 text-[var(--app-text-muted)]" />
                    <span className="font-mono tabular-nums">{formatBucketTitle(focusedBucket)}</span>
                    {selectedFiscalYear !== 'all' && selectedMonth === focusedBucket.key && (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[var(--app-accent)] text-[var(--app-accent-text)]">
                        {copy.selectedMonthTag}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 text-[var(--app-text-secondary)] whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--app-sage)' }} />
                      <span>{copy.legendRevenue}</span>
                      <strong className="text-[var(--app-text)]">¥{focusedBucket.revenues.toLocaleString()}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--app-text-secondary)] whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--app-clay)' }} />
                      <span>{copy.legendExpense}</span>
                      <strong className="text-[var(--app-text)]">¥{focusedBucket.expenses.toLocaleString()}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--app-text-secondary)] whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--app-accent)' }} />
                      <span>{copy.netBalanceLabel}</span>
                      <strong
                        style={{
                          color: focusedBucket.netIncome >= 0 ? 'var(--app-sage)' : 'var(--app-clay)',
                        }}
                      >
                        {focusedBucket.netIncome >= 0 ? '+' : ''}¥{focusedBucket.netIncome.toLocaleString()}
                      </strong>
                    </span>
                  </div>
                </div>
              )}

              <div className="w-full overflow-x-auto no-scrollbar">
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full min-w-[320px] h-auto select-none"
                  role="img"
                  aria-label={selectedFiscalYear === 'all' ? copy.titleYearly : copy.titleMonthly(selectedFiscalYear)}
                  onMouseLeave={() => setHoveredKey(null)}
                >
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
                          style={{ fontFamily: 'var(--font-sans)', fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatCompactYen(Math.round(val), lang)}
                        </text>
                      </g>
                    );
                  })}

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
                        <rect
                          x={padL + slotW * i + 2}
                          y={padT}
                          width={Math.max(slotW - 4, 8)}
                          height={plotH}
                          rx={8}
                          fill={isSelectedMonth || isFocused ? 'var(--app-surface-muted)' : 'transparent'}
                          opacity={isSelectedMonth ? 0.9 : isFocused ? 0.65 : 0}
                        />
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
                        <text
                          x={cx}
                          y={H - 8}
                          textAnchor="middle"
                          fill={isSelectedMonth || isFocused ? 'var(--app-text)' : 'var(--app-text-muted)'}
                          fontSize="11"
                          fontWeight={isSelectedMonth || isFocused ? 700 : 500}
                          style={{ fontFamily: 'var(--font-sans)', fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatAxisLabel(b)}
                        </text>
                      </g>
                    );
                  })}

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
                </svg>
              </div>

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

          {/* CUMULATIVE MODE: Clean Proportional Summary Bars + Single Smooth Net Profit Gradient Area */}
          {chartMode === 'cumulative' && focusedBucket && cumSummary && (
            <div className="flex flex-col gap-3">
              {/* Proportional Cumulative Ratio Card */}
              <div className="rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] p-3 sm:p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--app-text)] whitespace-nowrap">
                    <Calendar className="w-3 h-3 text-[var(--app-text-muted)]" />
                    <span className="font-mono tabular-nums">{formatBucketTitle(focusedBucket)}</span>
                    {selectedFiscalYear !== 'all' && selectedMonth === focusedBucket.key && (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[var(--app-accent)] text-[var(--app-accent-text)]">
                        {copy.selectedMonthTag}
                      </span>
                    )}
                  </div>
                  {cumSummary.marginRate !== null && (
                    <span
                      className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap font-mono tabular-nums"
                      style={
                        cumSummary.net >= 0
                          ? { backgroundColor: 'var(--app-sage-bg)', color: 'var(--app-sage)' }
                          : { backgroundColor: 'var(--app-clay-bg)', color: 'var(--app-clay)' }
                      }
                    >
                      {profitMarginLabel} {cumSummary.marginRate}%
                    </span>
                  )}
                </div>

                {/* 3 Crisp Proportional Bars (Sales / Expenses / Net Profit) */}
                <div className="space-y-2">
                  {/* Sales */}
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between text-[11px] gap-2">
                      <span className="font-semibold text-[var(--app-text-secondary)] whitespace-nowrap">
                        {copy.legendRevenue}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[var(--app-text)] whitespace-nowrap">
                        ¥{cumSummary.rev.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--app-surface-muted)] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(cumSummary.rev > 0 ? 4 : 0, cumSummary.revPct)}%` }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: 'var(--app-sage)' }}
                      />
                    </div>
                  </div>

                  {/* Expenses */}
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between text-[11px] gap-2">
                      <span className="font-semibold text-[var(--app-text-secondary)] whitespace-nowrap">
                        {copy.legendExpense}
                        {cumSummary.expenseRate !== null && (
                          <span className="ml-1.5 text-[10px] font-normal text-[var(--app-text-muted)] font-mono tabular-nums">
                            ({expenseRatioLabel} {cumSummary.expenseRate}%)
                          </span>
                        )}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[var(--app-text)] whitespace-nowrap">
                        ¥{cumSummary.exp.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--app-surface-muted)] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(cumSummary.exp > 0 ? 4 : 0, cumSummary.expPct)}%` }}
                        transition={{ duration: 0.4, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: 'var(--app-clay)' }}
                      />
                    </div>
                  </div>

                  {/* Cumulative Net */}
                  <div className="space-y-1 pt-0.5">
                    <div className="flex items-baseline justify-between text-[11px] gap-2">
                      <span className="font-bold text-[var(--app-text)] whitespace-nowrap">
                        {copy.netBalanceLabel}
                      </span>
                      <span
                        className="font-mono tabular-nums text-xs sm:text-[13px] font-extrabold whitespace-nowrap"
                        style={{ color: cumSummary.net >= 0 ? 'var(--app-sage)' : 'var(--app-clay)' }}
                      >
                        {cumSummary.net >= 0 ? '+' : ''}¥{cumSummary.net.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--app-surface-muted)] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(cumSummary.net !== 0 ? 4 : 0, cumSummary.netPct)}%` }}
                        transition={{ duration: 0.4, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: cumSummary.net >= 0 ? 'var(--app-accent)' : 'var(--app-clay)' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Single-Focus Smooth Gradient Area Curve (Cumulative Net Profit) */}
              <div className="w-full overflow-x-auto no-scrollbar">
                <svg
                  viewBox={`0 0 ${W} 168`}
                  className="w-full min-w-[320px] h-auto select-none"
                  role="img"
                  aria-label={cumulativeCurveLabel}
                  onMouseLeave={() => setHoveredKey(null)}
                >
                  <defs>
                    <linearGradient id="kakuteiCumAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--app-sage)" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="var(--app-sage)" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Gridlines */}
                  {yTicks.map((val, idx) => {
                    const y = padT + ((maxVal - val) / Math.max(maxVal - minVal, 1)) * 124;
                    const isZero = Math.abs(val) < 0.01;
                    return (
                      <g key={idx}>
                        <line
                          x1={padL}
                          x2={W - padR}
                          y1={y}
                          y2={y}
                          stroke={isZero ? 'var(--app-border-strong)' : 'var(--app-border)'}
                          strokeWidth={isZero ? 1.1 : 0.75}
                          strokeDasharray={isZero ? undefined : '3 3'}
                        />
                        <text
                          x={padL - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          fill="var(--app-text-muted)"
                          fontSize="10"
                          style={{ fontFamily: 'var(--font-sans)', fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatCompactYen(Math.round(val), lang)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Scale helper mapped to compact 124px plot height */}
                  {(() => {
                    const span = Math.max(maxVal - minVal, 1);
                    const cToY = (v: number) => padT + ((maxVal - v) / span) * 124;
                    const cZeroY = cToY(0);
                    const pts = series.map((b, i) => ({ x: xCenter(i), y: cToY(b.cumNetIncome), b }));
                    const actPts = pts.slice(0, lastActiveIdx + 1);
                    const futPts = pts.slice(lastActiveIdx);
                    const actLine = buildSmoothPath(actPts);
                    const actArea =
                      actPts.length > 0
                        ? `${actLine} L ${actPts[actPts.length - 1].x.toFixed(1)},${cZeroY.toFixed(1)} L ${actPts[0].x.toFixed(1)},${cZeroY.toFixed(1)} Z`
                        : '';
                    const futLine = futPts.length > 1 ? buildSmoothPath(futPts) : '';

                    return (
                      <>
                        {actArea && (
                          <path d={actArea} fill="url(#kakuteiCumAreaGrad)" pointerEvents="none" />
                        )}
                        {futLine && (
                          <path
                            d={futLine}
                            fill="none"
                            stroke="var(--app-border-strong)"
                            strokeWidth="1.6"
                            strokeDasharray="4 4"
                            strokeLinecap="round"
                            pointerEvents="none"
                          />
                        )}
                        {actLine && (
                          <path
                            d={actLine}
                            fill="none"
                            stroke="var(--app-sage)"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            pointerEvents="none"
                          />
                        )}

                        {pts.map(({ x, y, b }, idx) => {
                          const isFocused = focusedBucket.key === b.key;
                          const isSelectedMonth = selectedFiscalYear !== 'all' && selectedMonth === b.key;
                          const isActiveRange = idx <= lastActiveIdx;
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
                                x={padL + slotW * idx}
                                y={padT}
                                width={slotW}
                                height={124}
                                fill="transparent"
                              />
                              {isFocused && (
                                <>
                                  <line
                                    x1={x}
                                    x2={x}
                                    y1={padT}
                                    y2={padT + 124}
                                    stroke="var(--app-border-strong)"
                                    strokeWidth="1"
                                    strokeDasharray="2 2"
                                    pointerEvents="none"
                                  />
                                  <circle
                                    cx={x}
                                    cy={y}
                                    r="8"
                                    fill="var(--app-sage)"
                                    opacity="0.16"
                                    pointerEvents="none"
                                  />
                                  <circle
                                    cx={x}
                                    cy={y}
                                    r="4.2"
                                    fill="var(--app-surface)"
                                    stroke="var(--app-sage)"
                                    strokeWidth="2.5"
                                    pointerEvents="none"
                                  />
                                </>
                              )}
                              {!isFocused && idx === lastActiveIdx && (
                                <circle
                                  cx={x}
                                  cy={y}
                                  r="3.2"
                                  fill="var(--app-sage)"
                                  pointerEvents="none"
                                />
                              )}
                              <text
                                x={x}
                                y={158}
                                textAnchor="middle"
                                fill={
                                  isSelectedMonth || isFocused
                                    ? 'var(--app-text)'
                                    : isActiveRange
                                      ? 'var(--app-text-secondary)'
                                      : 'var(--app-text-muted)'
                                }
                                opacity={isActiveRange || isFocused ? 1 : 0.55}
                                fontSize="11"
                                fontWeight={isSelectedMonth || isFocused ? 700 : 500}
                                style={{ fontFamily: 'var(--font-sans)', fontVariantNumeric: 'tabular-nums' }}
                              >
                                {formatAxisLabel(b)}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--app-text-muted)]">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span className="w-3 h-0.5 rounded-full inline-block" style={{ backgroundColor: 'var(--app-sage)' }} />
                  <span>{cumulativeCurveLabel}</span>
                </span>
                {selectedFiscalYear !== 'all' && onSelectMonth && (
                  <span>{copy.tapMonthHint}</span>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </motion.section>
  );
};
