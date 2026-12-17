import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ShieldCheck,
  AlertCircle,
  Award,
  CheckCircle,
  BookOpen,
} from 'lucide-react';

interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: 'terms' | 'disclaimer' | 'privacy';
  onChangeTab: (tab: 'terms' | 'disclaimer' | 'privacy') => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  onClose,
  activeTab,
  onChangeTab,
}) => (
  <AnimatePresence>
    {isOpen && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="app-surface rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border relative my-6"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] pb-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--app-surface-subtle)] border border-[var(--app-border)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[var(--app-text-secondary)]" />
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--app-text-muted)]">
                  法的事項・規約情報
                </span>
                <h3 className="text-base sm:text-lg font-bold text-[var(--app-text)] mt-0.5 tracking-tight">
                  利用規約・免責事項・プライバシーポリシー
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text)] rounded-xl hover:bg-[var(--app-surface-muted)] cursor-pointer"
              aria-label="閉じる"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[var(--app-surface-muted)] p-1 rounded-xl mb-5 font-medium text-xs">
            {[
              { id: 'terms' as const, label: '利用規約' },
              { id: 'disclaimer' as const, label: '免責事項・税務上の注意' },
              { id: 'privacy' as const, label: 'プライバシーポリシー' },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`relative flex-1 py-2.5 px-2 rounded-lg transition-colors cursor-pointer text-center whitespace-nowrap ${
                    active ? 'text-[var(--app-text)] font-semibold' : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="legalModalTab"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 bg-[var(--app-surface)] rounded-lg shadow-sm border border-[var(--app-border)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-[var(--app-text-secondary)] leading-relaxed max-h-[55vh] overflow-y-auto pr-1">
            {activeTab === 'terms' && (
              <div className="space-y-4">
                <div className="bg-[var(--app-surface-subtle)] border border-[var(--app-border)] rounded-xl p-3.5 text-xs">
                  本規約は、本アプリケーション「Soloa（ソロア）」の利用条件を定めるものです。
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-[var(--app-text)] text-sm">第1条（適用および目的）</h4>
                  <p className="text-xs leading-relaxed">
                    本アプリは個人事業主およびフリーランスの複式簿記（帳簿作成）や決算作業、および証憑書類管理を支援・補助する目的で提供されます。
                  </p>
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-[var(--app-text)] text-sm">第2条（帳簿データ・証憑類の法定7年間保存ルール）</h4>
                  <p className="text-xs leading-relaxed">
                    所得税法および電子帳簿保存法に基づき、帳簿および証憑データは確定申告期限から原則7年間（繰越欠損金がある場合は最長10年間）の保存義務があります。定期的なJSONバックアップやExcel/PDF出力による保管はユーザーご自身の責任で行ってください。
                  </p>
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-[var(--app-text)] text-sm">第3条（禁止事項および変更）</h4>
                  <p className="text-xs leading-relaxed">
                    不正アクセスやリバースエンジニアリング等を禁止します。機能改善のため予告なく仕様を変更する場合があります。
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'disclaimer' && (
              <div className="space-y-4">
                <div className="rounded-xl p-3.5 text-xs font-medium flex gap-2.5 border" style={{ backgroundColor: 'var(--app-ochre-bg)', borderColor: 'var(--app-ochre-border)', color: 'var(--app-ochre)' }}>
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>確定申告・税務申告を行う前に、以下の免責事項および注意書きを必ずお読みください。</span>
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-[var(--app-text)] text-sm">1. 申告内容および納税責任</h4>
                  <p className="text-xs leading-relaxed">
                    本アプリで作成・集計された仕訳データ・決算書の正確性および法的責任は納税者ご本人（ユーザー）に帰属します。
                  </p>
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-[var(--app-text)] text-sm">2. 損害・追徴課税等に対する免責</h4>
                  <p className="text-xs leading-relaxed">
                    AI提案や出力データを用いた申告において不備や追徴課税等が生じた場合であっても、開発者および提供者は一切の法的責任を負わないものとします。
                  </p>
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-[var(--app-text)] text-sm">3. 税務署・税理士への確認推奨</h4>
                  <p className="text-xs leading-relaxed">
                    家事按分、減価償却、インボイス制度等の個別判断については、必ず管轄の税務署または税理士へご相談ください。
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'privacy' && (
              <div className="space-y-4">
                <div className="bg-[var(--app-surface-subtle)] border border-[var(--app-border)] rounded-xl p-3.5 text-xs">
                  お客様の帳簿データおよびプライバシーの保護方針について説明します。
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-[var(--app-text)] text-sm">1. データのローカル保存</h4>
                  <p className="text-xs leading-relaxed">
                    入力された帳簿データや証憑書類は原則としてご利用の端末内（LocalStorage）に保存され、許可なく第三者サーバーへ永続保存・販売されることはありません。
                  </p>
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-[var(--app-text)] text-sm">2. AIアシスタント機能におけるデータ扱い</h4>
                  <p className="text-xs leading-relaxed">
                    AI仕訳提案や書類解析で送信されるデータは、仕訳解析処理にのみ暗号化通信で使用されます。
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--app-border)] flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[46px] px-6 bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-semibold text-sm rounded-xl tap-scale cursor-pointer"
            >
              確認して閉じる
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

interface AoShiroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AoShiroModal: React.FC<AoShiroModalProps> = ({ isOpen, onClose }) => (
  <AnimatePresence>
    {isOpen && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="app-surface rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border relative my-6"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] pb-4 mb-4">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--app-ochre-bg)', borderColor: 'var(--app-ochre-border)', color: 'var(--app-ochre)' }}
              >
                <Award className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--app-ochre)' }}>
                  税務申告ガイド
                </span>
                <h3 className="text-base sm:text-lg font-bold text-[var(--app-text)] mt-0.5 tracking-tight">
                  青色申告と白色申告の違い ＆ 本アプリの使い方
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text)] rounded-xl hover:bg-[var(--app-surface-muted)] cursor-pointer"
              aria-label="閉じる"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-[var(--app-text-secondary)] leading-relaxed max-h-[65vh] overflow-y-auto pr-1">
            <div
              className="border rounded-xl p-4"
              style={{ backgroundColor: 'var(--app-sage-bg)', borderColor: 'var(--app-sage-border)' }}
            >
              <p className="font-semibold mb-1.5 flex items-center gap-1.5 text-sm" style={{ color: 'var(--app-sage)' }}>
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>本アプリの複式帳簿は青色申告（最大65万円控除）・白色申告どちらにも対応</span>
              </p>
              <p className="text-xs leading-relaxed text-[var(--app-text-secondary)]">
                仕訳帳・総勘定元帳・損益計算書（P/L）・貸借対照表（B/S）を国税庁の青色申告決算書様式に合わせて自動集計します。
              </p>
            </div>

            <div className="border border-[var(--app-border)] rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)] font-semibold border-b border-[var(--app-border)]">
                  <tr>
                    <th className="p-3 w-1/4">比較項目</th>
                    <th className="p-3 text-[var(--app-text)]">青色申告（複式簿記）</th>
                    <th className="p-3">白色申告</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)]">
                  <tr>
                    <td className="p-3 font-semibold bg-[var(--app-surface-subtle)]">特別控除額</td>
                    <td className="p-3 font-bold text-[var(--app-text)] tabular-nums">
                      最高65万円 (e-Tax送信時)<br />
                      <span className="text-[11px] font-normal text-[var(--app-text-muted)]">※紙提出55万円 / 簡易帳簿10万円</span>
                    </td>
                    <td className="p-3">控除なし (0円)</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold bg-[var(--app-surface-subtle)]">記帳形式</td>
                    <td className="p-3 font-semibold text-[var(--app-text)]">複式簿記（仕訳帳・総勘定元帳・B/S）</td>
                    <td className="p-3">簡易帳簿（複式簿記でも提出可）</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold bg-[var(--app-surface-subtle)]">赤字の繰越</td>
                    <td className="p-3 font-semibold text-[var(--app-text)]">翌年以降3年間 繰越可能</td>
                    <td className="p-3">原則不可</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold bg-[var(--app-surface-subtle)]">少額減価償却</td>
                    <td className="p-3 font-semibold text-[var(--app-text)]">30万円未満を即時経費化（特例）</td>
                    <td className="p-3">10万円未満まで</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="bg-[var(--app-surface-subtle)] p-4 rounded-xl border border-[var(--app-border)]">
                <h4 className="font-semibold text-[var(--app-text)] text-xs flex items-center gap-1.5 mb-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[var(--app-text-secondary)]" />
                  <span>複式簿記のメリット</span>
                </h4>
                <p className="text-xs text-[var(--app-text-secondary)] leading-relaxed">
                  現金・預金・未払金（クレジットカード）・売掛金の正確な残高を貸借対照表で常に把握できます。
                </p>
              </div>
              <div className="bg-[var(--app-surface-subtle)] p-4 rounded-xl border border-[var(--app-border)]">
                <h4 className="font-semibold text-[var(--app-text)] text-xs flex items-center gap-1.5 mb-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--app-sage)' }} />
                  <span>貸借対照表の事業主勘定</span>
                </h4>
                <p className="text-xs text-[var(--app-text-secondary)] leading-relaxed">
                  青色申告決算書（4面）の正式様式どおり、事業主貸は資産の部、事業主借・元入金・所得金額は負債・資本の部に計上されます。
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--app-border)] flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[46px] px-6 bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-semibold text-sm rounded-xl tap-scale cursor-pointer"
            >
              理解しました（閉じる）
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
