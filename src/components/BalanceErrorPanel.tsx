import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, AlertCircle, Edit3, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import { AppLanguage, BalanceDiagnostics, BookkeepingIssue, JournalEntry } from '../types';
import { playFeedback } from '../utils/soundEngine';
import { useI18n } from '../i18n/translations';

interface BalanceErrorPanelProps {
  diagnostics: BalanceDiagnostics;
  entries: JournalEntry[];
  onEditEntry: (entry: JournalEntry) => void;
  compact?: boolean;
}

interface ErrorCopy {
  errorTitle: (n: number) => string;
  warningTitle: (n: number) => string;
  errorSubtitle: string;
  warningSubtitle: string;
  bsLeftLabel: string;
  bsRightLabel: string;
  debitTotalLabel: string;
  creditTotalLabel: string;
  diffLabel: string;
  fixBtn: string;
  toggleShow: string;
  toggleHide: string;
  badgeMismatch: string;
  badgeInvalidAmount: string;
  badgeUnknownAccount: string;
  badgeSameAccount: string;
  badgeInvalidDate: string;
  badgeBsMismatch: string;
  descMismatch: (dAmt: string, cAmt: string, diff: string) => string;
  descInvalidAmount: (dAmt: string, cAmt: string) => string;
  descUnknownAccount: (field: 'debit' | 'credit' | 'both', dAcc: string, cAcc: string) => string;
  descSameAccount: (acc: string) => string;
  descInvalidDate: (date: string) => string;
  descBsMismatch: (left: string, right: string, diff: string) => string;
  rowPrefix: (idx: number) => string;
  noDescription: string;
}

const ERROR_COPY: Record<AppLanguage, ErrorCopy> = {
  ja: {
    errorTitle: (n) => `貸借不一致・仕訳エラーを検出（${n}件）`,
    warningTitle: (n) => `確認が必要な仕訳があります（${n}件）`,
    errorSubtitle: '以下の箇所が一致していないため、該当仕訳を開いて金額・科目を修正してください。',
    warningSubtitle: '貸借は一致していますが、入力ミスの可能性がある仕訳が見つかりました。',
    bsLeftLabel: '資産の部 合計 (B/S左)',
    bsRightLabel: '負債・資本の部 合計 (B/S右)',
    debitTotalLabel: '仕訳 借方合計',
    creditTotalLabel: '仕訳 貸方合計',
    diffLabel: '不一致差額',
    fixBtn: 'この仕訳を修正',
    toggleShow: '詳細を表示',
    toggleHide: '折りたたむ',
    badgeMismatch: '借方・貸方 金額不一致',
    badgeInvalidAmount: '金額エラー（0円以下）',
    badgeUnknownAccount: '未定義の勘定科目',
    badgeSameAccount: '借方・貸方が同一科目',
    badgeInvalidDate: '取引日の形式不正',
    badgeBsMismatch: 'B/S 貸借合計不一致',
    descMismatch: (d, c, diff) => `借方 ¥${d} ≠ 貸方 ¥${c}（差額 ${diff}）`,
    descInvalidAmount: (d, c) => `借方 ¥${d} / 貸方 ¥${c}（1円以上の正しい数値を入力してください）`,
    descUnknownAccount: (field, dAcc, cAcc) =>
      field === 'both'
        ? `借方「${dAcc || '未設定'}」・貸方「${cAcc || '未設定'}」が正規科目リストに存在しません`
        : field === 'debit'
          ? `借方科目「${dAcc || '未設定'}」が正規科目リストに存在しません`
          : `貸方科目「${cAcc || '未設定'}」が正規科目リストに存在しません`,
    descSameAccount: (acc) => `借方と貸方が同じ「${acc}」になっています（相殺仕訳でない場合は修正してください）`,
    descInvalidDate: (dt) => `取引日「${dt || '未入力'}」が YYYY-MM-DD 形式ではありません`,
    descBsMismatch: (l, r, diff) => `B/S左（¥${l}）と B/S右（¥${r}）が一致していません（差額 ${diff}）`,
    rowPrefix: (idx) => `#${idx}`,
    noDescription: '（摘要なし）',
  },
  en: {
    errorTitle: (n) => `Balance Mismatch & Entry Errors (${n})`,
    warningTitle: (n) => `Entries to Review (${n})`,
    errorSubtitle: 'The following items do not balance. Open each entry below to fix the amount or account.',
    warningSubtitle: 'Debits and credits balance, but potential input issues were found.',
    bsLeftLabel: 'B/S Assets Side (Left)',
    bsRightLabel: 'B/S Liabilities & Equity (Right)',
    debitTotalLabel: 'Total Debits',
    creditTotalLabel: 'Total Credits',
    diffLabel: 'Discrepancy',
    fixBtn: 'Fix Entry',
    toggleShow: 'Show Details',
    toggleHide: 'Collapse',
    badgeMismatch: 'Debit/Credit Mismatch',
    badgeInvalidAmount: 'Invalid Amount',
    badgeUnknownAccount: 'Unknown Account',
    badgeSameAccount: 'Same Debit & Credit',
    badgeInvalidDate: 'Invalid Date',
    badgeBsMismatch: 'B/S Totals Out of Balance',
    descMismatch: (d, c, diff) => `Debit ¥${d} ≠ Credit ¥${c} (Diff ${diff})`,
    descInvalidAmount: (d, c) => `Debit ¥${d} / Credit ¥${c} (Amount must be ¥1 or more)`,
    descUnknownAccount: (field, dAcc, cAcc) =>
      field === 'both'
        ? `Both Debit "${dAcc || 'empty'}" and Credit "${cAcc || 'empty'}" are not recognized accounts`
        : field === 'debit'
          ? `Debit account "${dAcc || 'empty'}" is not in the standard account list`
          : `Credit account "${cAcc || 'empty'}" is not in the standard account list`,
    descSameAccount: (acc) => `Debit and Credit are both "${acc}". Verify if this was intentional.`,
    descInvalidDate: (dt) => `Date "${dt || 'empty'}" is not in YYYY-MM-DD format`,
    descBsMismatch: (l, r, diff) => `B/S Left (¥${l}) ≠ B/S Right (¥${r}) — Diff ${diff}`,
    rowPrefix: (idx) => `#${idx}`,
    noDescription: '(No description)',
  },
  ko: {
    errorTitle: (n) => `대차 불일치 및 분개 오류 감지 (${n}건)`,
    warningTitle: (n) => `확인이 필요한 분개 (${n}건)`,
    errorSubtitle: '아래 항목이 일치하지 않습니다. 해당 분개를 열어 금액 또는 계정과목을 수정해 주세요.',
    warningSubtitle: '대차 합계는 일치하지만 입력 실수 가능성이 있는 분개가 발견되었습니다.',
    bsLeftLabel: '자산 합계 (B/S 좌측)',
    bsRightLabel: '부채·자본 합계 (B/S 우측)',
    debitTotalLabel: '분개 차변 합계',
    creditTotalLabel: '분개 대변 합계',
    diffLabel: '불일치 차액',
    fixBtn: '이 분개 수정',
    toggleShow: '상세 보기',
    toggleHide: '접기',
    badgeMismatch: '차변·대변 금액 불일치',
    badgeInvalidAmount: '금액 오류 (0엔 이하)',
    badgeUnknownAccount: '미등록 계정과목',
    badgeSameAccount: '차변·대변 동일 과목',
    badgeInvalidDate: '거래일 형식 오류',
    badgeBsMismatch: 'B/S 대차 합계 불일치',
    descMismatch: (d, c, diff) => `차변 ¥${d} ≠ 대변 ¥${c} (차액 ${diff})`,
    descInvalidAmount: (d, c) => `차변 ¥${d} / 대변 ¥${c} (1엔 이상의 금액을 입력해 주세요)`,
    descUnknownAccount: (field, dAcc, cAcc) =>
      field === 'both'
        ? `차변 "${dAcc || '미입력'}"·대변 "${cAcc || '미입력'}"이 표준 계정과목에 없습니다`
        : field === 'debit'
          ? `차변 과목 "${dAcc || '미입력'}"이 표준 계정과목에 없습니다`
          : `대변 과목 "${cAcc || '미입력'}"이 표준 계정과목에 없습니다`,
    descSameAccount: (acc) => `차변과 대변이 모두 "${acc}"으로 동일합니다`,
    descInvalidDate: (dt) => `거래일 "${dt || '미입력'}"이 YYYY-MM-DD 형식이 아닙니다`,
    descBsMismatch: (l, r, diff) => `B/S 좌측(¥${l})과 우측(¥${r})이 일치하지 않습니다 (차액 ${diff})`,
    rowPrefix: (idx) => `#${idx}`,
    noDescription: '(적요 없음)',
  },
  zh: {
    errorTitle: (n) => `检测到借贷不平或分录错误（${n}处）`,
    warningTitle: (n) => `存在需要核对的分录（${n}处）`,
    errorSubtitle: '以下位置存在金额或科目不一致，请点击对应分录进行修正。',
    warningSubtitle: '借贷总额一致，但发现可能存在误录的分录。',
    bsLeftLabel: '资产合计 (B/S左)',
    bsRightLabel: '负债与权益合计 (B/S右)',
    debitTotalLabel: '分录借方合计',
    creditTotalLabel: '分录贷方合计',
    diffLabel: '差额',
    fixBtn: '修正此分录',
    toggleShow: '展开详情',
    toggleHide: '收起',
    badgeMismatch: '借贷金额不一致',
    badgeInvalidAmount: '金额无效（≤0）',
    badgeUnknownAccount: '未定义科目',
    badgeSameAccount: '借贷科目相同',
    badgeInvalidDate: '日期格式有误',
    badgeBsMismatch: '资产负债表左右不平',
    descMismatch: (d, c, diff) => `借方 ¥${d} ≠ 贷方 ¥${c}（差额 ${diff}）`,
    descInvalidAmount: (d, c) => `借方 ¥${d} / 贷方 ¥${c}（金额须不少于 1 日元）`,
    descUnknownAccount: (field, dAcc, cAcc) =>
      field === 'both'
        ? `借方「${dAcc || '未填'}」与贷方「${cAcc || '未填'}」均不在标准科目列表中`
        : field === 'debit'
          ? `借方科目「${dAcc || '未填'}」不在标准科目列表中`
          : `贷方科目「${cAcc || '未填'}」不在标准科目列表中`,
    descSameAccount: (acc) => `借方与贷方均为同一科目「${acc}」，请确认是否有误`,
    descInvalidDate: (dt) => `日期「${dt || '未填'}」不符合 YYYY-MM-DD 格式`,
    descBsMismatch: (l, r, diff) => `资产负债表左方（¥${l}）与右方（¥${r}）不一致（差额 ${diff}）`,
    rowPrefix: (idx) => `#${idx}`,
    noDescription: '（无摘要）',
  },
};

function formatSignedYen(val: number): string {
  return `${val > 0 ? '+' : val < 0 ? '-' : ''}¥${Math.abs(val).toLocaleString()}`;
}

export const BalanceErrorPanel: React.FC<BalanceErrorPanelProps> = ({
  diagnostics,
  entries,
  onEditEntry,
  compact = false,
}) => {
  const { lang, accountName } = useI18n();
  const copy = ERROR_COPY[lang];
  const [expanded, setExpanded] = useState(true);

  if (!diagnostics.hasErrors && !diagnostics.hasWarnings) return null;

  const isError = diagnostics.hasErrors;
  const entryMap = new Map(entries.map((e) => [e.id, e]));

  const renderIssueBadge = (issue: BookkeepingIssue) => {
    switch (issue.type) {
      case 'debit_credit_mismatch':
        return copy.badgeMismatch;
      case 'invalid_amount':
        return copy.badgeInvalidAmount;
      case 'unknown_account':
        return copy.badgeUnknownAccount;
      case 'same_account':
        return copy.badgeSameAccount;
      case 'invalid_date':
        return copy.badgeInvalidDate;
      case 'bs_mismatch':
        return copy.badgeBsMismatch;
    }
  };

  const renderIssueDetail = (issue: BookkeepingIssue) => {
    switch (issue.type) {
      case 'debit_credit_mismatch':
        return copy.descMismatch(
          (issue.debitAmount ?? 0).toLocaleString(),
          (issue.creditAmount ?? 0).toLocaleString(),
          formatSignedYen(issue.diff ?? 0)
        );
      case 'invalid_amount':
        return copy.descInvalidAmount(
          (issue.debitAmount ?? 0).toLocaleString(),
          (issue.creditAmount ?? 0).toLocaleString()
        );
      case 'unknown_account':
        return copy.descUnknownAccount(
          issue.invalidField || 'both',
          issue.debitAccount || '',
          issue.creditAccount || ''
        );
      case 'same_account':
        return copy.descSameAccount(accountName(issue.debitAccount || ''));
      case 'invalid_date':
        return copy.descInvalidDate(issue.date || '');
      case 'bs_mismatch':
        return copy.descBsMismatch(
          (issue.debitAmount ?? 0).toLocaleString(),
          (issue.creditAmount ?? 0).toLocaleString(),
          formatSignedYen(issue.diff ?? 0)
        );
    }
  };

  // Show specific entry-level issues first; show overall bs_mismatch summary box separately
  const entryIssues = diagnostics.issues.filter((i) => i.type !== 'bs_mismatch');
  const hasSummaryMismatch = diagnostics.bsDiff !== 0 || diagnostics.trialBalanceDiff !== 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      role="alert"
      aria-live="assertive"
      className={`rounded-2xl border overflow-hidden ${compact ? 'text-xs' : ''}`}
      style={
        isError
          ? {
              backgroundColor: 'var(--app-clay-bg)',
              borderColor: 'var(--app-clay-border)',
            }
          : {
              backgroundColor: 'var(--app-ochre-bg)',
              borderColor: 'var(--app-ochre-border)',
            }
      }
    >
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          {isError ? (
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--app-clay)' }} />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--app-ochre)' }} />
          )}
          <div className="min-w-0">
            <h3
              className="font-bold text-sm sm:text-[15px] leading-snug"
              style={{ color: isError ? 'var(--app-clay)' : 'var(--app-ochre)' }}
            >
              {isError
                ? copy.errorTitle(diagnostics.errorCount)
                : copy.warningTitle(diagnostics.warningCount)}
            </h3>
            <p className="text-xs text-[var(--app-text-secondary)] mt-0.5 leading-relaxed">
              {isError ? copy.errorSubtitle : copy.warningSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playFeedback('tap');
            setExpanded((v) => !v);
          }}
          className="min-h-[36px] px-2.5 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)] text-xs font-semibold text-[var(--app-text-secondary)] hover:text-[var(--app-text)] inline-flex items-center gap-1 shrink-0 tap-scale cursor-pointer"
        >
          <span>{expanded ? copy.toggleHide : copy.toggleShow}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expandable Diagnostic Breakdown */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 sm:px-5 pb-4 space-y-3 border-t border-[var(--app-border)] pt-3.5">
              {/* Overall Left vs Right / Debit vs Credit Totals Box */}
              {hasSummaryMismatch && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)] p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--app-text-muted)]">{copy.bsLeftLabel}</span>
                      <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
                        ¥{diagnostics.bsLeftTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--app-text-muted)]">{copy.bsRightLabel}</span>
                      <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
                        ¥{diagnostics.bsRightTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="pt-1.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2 font-bold">
                      <span style={{ color: 'var(--app-clay)' }}>{copy.diffLabel}</span>
                      <span className="font-mono tabular-nums" style={{ color: 'var(--app-clay)' }}>
                        {formatSignedYen(diagnostics.bsDiff)}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)] p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--app-text-muted)]">{copy.debitTotalLabel}</span>
                      <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
                        ¥{diagnostics.totalDebitSum.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--app-text-muted)]">{copy.creditTotalLabel}</span>
                      <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
                        ¥{diagnostics.totalCreditSum.toLocaleString()}
                      </span>
                    </div>
                    <div className="pt-1.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2 font-bold">
                      <span style={{ color: 'var(--app-clay)' }}>{copy.diffLabel}</span>
                      <span className="font-mono tabular-nums" style={{ color: 'var(--app-clay)' }}>
                        {formatSignedYen(diagnostics.trialBalanceDiff)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Pinpointed Entry-by-Entry Error List */}
              {entryIssues.length > 0 && (
                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-0.5">
                  {entryIssues.map((issue) => {
                    const targetEntry = issue.entryId ? entryMap.get(issue.entryId) : undefined;
                    const issueIsError = issue.severity === 'error';
                    return (
                      <div
                        key={issue.id}
                        className="rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center flex-wrap gap-1.5 text-xs">
                            <span
                              className="px-2 py-0.5 rounded-md font-bold text-[11px] border"
                              style={
                                issueIsError
                                  ? {
                                      color: 'var(--app-clay)',
                                      backgroundColor: 'var(--app-clay-bg)',
                                      borderColor: 'var(--app-clay-border)',
                                    }
                                  : {
                                      color: 'var(--app-ochre)',
                                      backgroundColor: 'var(--app-ochre-bg)',
                                      borderColor: 'var(--app-ochre-border)',
                                    }
                              }
                            >
                              {renderIssueBadge(issue)}
                            </span>
                            {issue.entryIndex && (
                              <span className="font-mono tabular-nums text-[var(--app-text-muted)]">
                                {copy.rowPrefix(issue.entryIndex)}
                              </span>
                            )}
                            {issue.date && (
                              <span className="font-mono tabular-nums text-[var(--app-text-muted)]">
                                {issue.date}
                              </span>
                            )}
                            {issue.debitAccount && issue.creditAccount && (
                              <span className="inline-flex items-center gap-1 text-[var(--app-text-secondary)] font-medium">
                                <span>{accountName(issue.debitAccount)}</span>
                                <ArrowRight className="w-3 h-3 text-[var(--app-border-strong)]" />
                                <span>{accountName(issue.creditAccount)}</span>
                              </span>
                            )}
                          </div>

                          <p className="text-xs font-semibold text-[var(--app-text)] truncate">
                            {issue.description || copy.noDescription}
                          </p>
                          <p
                            className="text-xs font-mono tabular-nums font-bold"
                            style={{ color: issueIsError ? 'var(--app-clay)' : 'var(--app-ochre)' }}
                          >
                            {renderIssueDetail(issue)}
                          </p>
                        </div>

                        {targetEntry && (
                          <button
                            type="button"
                            onClick={() => {
                              playFeedback('tap');
                              onEditEntry(targetEntry);
                            }}
                            className="min-h-[38px] px-3.5 rounded-xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 tap-scale cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{copy.fixBtn}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
};
