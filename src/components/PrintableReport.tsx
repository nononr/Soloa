import React from 'react';
import { BookkeepingReport, JournalEntry } from '../types';
import { buildBlueReturnBsRows } from '../utils/bookkeeping';

interface PrintableReportProps {
  entries: JournalEntry[];
  plReport: BookkeepingReport;
  bsReport: BookkeepingReport;
  selectedFiscalYear: string;
  selectedMonth: string;
}

export const PrintableReport: React.FC<PrintableReportProps> = ({
  entries,
  plReport,
  bsReport,
  selectedFiscalYear,
  selectedMonth,
}) => {
  const { leftItems, rightItems } = buildBlueReturnBsRows(bsReport);

  return (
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
            {selectedMonth === 'all' ? '（通年）' : `（${Number(selectedMonth)}月・B/Sは期首〜${Number(selectedMonth)}月末累計）`} | 発行日時: {new Date().toLocaleDateString('ja-JP')}
          </p>
        </div>

        <div className="border border-slate-400 p-4 rounded mb-6 text-xs bg-slate-50">
          <h3 className="font-bold text-sm mb-2 border-b border-slate-300 pb-1">■ 帳簿概要 兼 保存証明</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p>・ 記帳方式: 複式簿記 (正規の簿記の原則)</p>
              <p>・ 記録仕訳件数: {entries.length} 件</p>
              <p>・ 記録書類: 複式仕訳帳 / 損益計算書 / 貸借対照表 / 総勘定元帳</p>
            </div>
            <div>
              <p>・ 法定保管期限: 青色・白色申告 原則7年間（確定申告期限より）</p>
              <p>
                ・ 貸借一致検証:{' '}
                {bsReport.isBalanced
                  ? '差額 0円（完全一致）'
                  : `不一致あり（差額 ¥${bsReport.balanceDiff.toLocaleString()}）`}
              </p>
              <p>・ 作成ツール: Soloa（ソロア）青色申告対応 複式簿記アプリ</p>
            </div>
          </div>
        </div>

        {/* Quick Summary Cards */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="border border-slate-400 p-3 rounded">
            <span className="text-xs text-slate-600 block">総売上高 (収入)</span>
            <span className="text-lg font-black font-mono">￥{plReport.totalRevenues.toLocaleString()}</span>
          </div>
          <div className="border border-slate-400 p-3 rounded">
            <span className="text-xs text-slate-600 block">必要経費 合計</span>
            <span className="text-lg font-black font-mono">￥{plReport.totalExpenses.toLocaleString()}</span>
          </div>
          <div className="border border-slate-400 p-3 rounded bg-slate-100">
            <span className="text-xs font-bold text-slate-800 block">青色申告特別控除前の所得金額</span>
            <span className="text-xl font-black font-mono">￥{plReport.netIncome.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* PAGE 2: JOURNAL ENTRIES */}
      <section className="mb-8 print-page-break pt-4">
        <h2 className="text-lg font-bold border-b-2 border-slate-900 pb-1 mb-3">
          1. 複式仕訳帳 （全{entries.length}件）
        </h2>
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
            {entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center p-4 text-slate-500">該当期間の仕訳データはありません</td>
              </tr>
            ) : (
              entries.map((e) => (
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
            <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 mb-2">【売上（収入）の部】</h3>
            <table className="w-full text-xs border-collapse border border-slate-400">
              <tbody>
                {plReport.revenues.map((r) => (
                  <tr key={r.account} className="border-b border-slate-300">
                    <td className="p-2 border border-slate-300 font-bold">{r.account}</td>
                    <td className="p-2 border border-slate-300 text-right font-mono font-bold">￥{r.amount.toLocaleString()}</td>
                  </tr>
                ))}
                {plReport.revenues.length === 0 && (
                  <tr className="border-b border-slate-300">
                    <td className="p-2 border border-slate-300">売上</td>
                    <td className="p-2 border border-slate-300 text-right font-mono">￥0</td>
                  </tr>
                )}
                <tr className="font-bold bg-slate-100 border-t-2 border-slate-400">
                  <td className="p-2 border border-slate-300">売上（収入）合計</td>
                  <td className="p-2 border border-slate-300 text-right font-mono">￥{plReport.totalRevenues.toLocaleString()}</td>
                </tr>
              </tbody>
            </table>

            <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 my-2">【差引損益】</h3>
            <table className="w-full text-xs border-collapse border border-slate-400">
              <tbody>
                <tr className="border-b border-slate-300 bg-slate-50">
                  <td className="p-2 border border-slate-300 font-bold">青色申告特別控除前の所得金額</td>
                  <td className="p-2 border border-slate-300 text-right font-mono font-black text-base">￥{plReport.netIncome.toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 mb-2">【必要経費の部】</h3>
            <table className="w-full text-xs border-collapse border border-slate-400">
              <tbody>
                {plReport.expenses.map((e) => (
                  <tr key={e.account} className="border-b border-slate-300">
                    <td className="p-1.5 border border-slate-300">{e.account}</td>
                    <td className="p-1.5 border border-slate-300 text-right font-mono">￥{e.amount.toLocaleString()}</td>
                  </tr>
                ))}
                {plReport.expenses.length === 0 && (
                  <tr className="border-b border-slate-300">
                    <td className="p-1.5 border border-slate-300">経費計上なし</td>
                    <td className="p-1.5 border border-slate-300 text-right font-mono">￥0</td>
                  </tr>
                )}
                <tr className="font-bold bg-slate-100 border-t-2 border-slate-400">
                  <td className="p-2 border border-slate-300">必要経費 合計</td>
                  <td className="p-2 border border-slate-300 text-right font-mono">
                    ￥{plReport.totalExpenses.toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PAGE 4: BALANCE SHEET (Official Blue Return Format) */}
      <section className="mb-6 print-page-break pt-4">
        <h2 className="text-lg font-bold border-b-2 border-slate-900 pb-1 mb-3">
          3. 貸借対照表 (B/S・青色申告決算書様式)
        </h2>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 mb-2">【資産の部】</h3>
            <table className="w-full text-xs border-collapse border border-slate-400">
              <tbody>
                {leftItems.map((item) => (
                  <tr key={item.account} className="border-b border-slate-300">
                    <td className="p-1.5 border border-slate-300">{item.account}</td>
                    <td className="p-1.5 border border-slate-300 text-right font-mono">￥{item.amount.toLocaleString()}</td>
                  </tr>
                ))}
                {leftItems.length === 0 && (
                  <tr className="border-b border-slate-300">
                    <td className="p-1.5 border border-slate-300">資産なし</td>
                    <td className="p-1.5 border border-slate-300 text-right font-mono">￥0</td>
                  </tr>
                )}
                <tr className="font-bold bg-slate-100 border-t-2 border-slate-400">
                  <td className="p-2 border border-slate-300">資産の部 合計</td>
                  <td className="p-2 border border-slate-300 text-right font-mono">￥{bsReport.bsLeftTotal.toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="font-bold text-sm bg-slate-100 p-1.5 border border-slate-400 mb-2">【負債・資本の部】</h3>
            <table className="w-full text-xs border-collapse border border-slate-400">
              <tbody>
                {rightItems.map((item) => (
                  <tr key={item.account} className="border-b border-slate-300">
                    <td className="p-1.5 border border-slate-300">{item.account}</td>
                    <td className="p-1.5 border border-slate-300 text-right font-mono">￥{item.amount.toLocaleString()}</td>
                  </tr>
                ))}
                <tr className="font-bold bg-slate-100 border-t-2 border-slate-400">
                  <td className="p-2 border border-slate-300">負債・資本の部 合計</td>
                  <td className="p-2 border border-slate-300 text-right font-mono">
                    ￥{bsReport.bsRightTotal.toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="mt-3 p-2 bg-slate-50 border border-slate-300 text-center text-xs font-bold">
          {bsReport.isBalanced
            ? '貸借一致検証: 差額 0円（完全一致）'
            : `貸借一致検証: 差額 ¥${bsReport.balanceDiff.toLocaleString()}（不一致あり・仕訳をご確認ください）`}
        </div>
      </section>

      <p className="text-[10px] text-slate-500 text-center pt-4 border-t border-slate-300">
        ※ 本帳簿は Soloa により複式簿記の原則に基づき自動集計された記録です。確定申告提出前に内容をご確認ください。
      </p>
    </div>
  );
};
