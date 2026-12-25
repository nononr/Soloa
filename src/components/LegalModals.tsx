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
import { AppLanguage } from '../types';
import { useI18n } from '../i18n/translations';

interface LegalCopy {
  kicker: string;
  heading: string;
  termsIntro: string;
  termsSections: { title: string; body: string }[];
  disclaimerBanner: string;
  disclaimerSections: { title: string; body: string }[];
  privacyIntro: string;
  privacySections: { title: string; body: string }[];
}

const LEGAL_COPY: Record<AppLanguage, LegalCopy> = {
  ja: {
    kicker: '法的事項・規約情報',
    heading: '利用規約・免責事項・プライバシーポリシー',
    termsIntro: '本規約は、本アプリケーション「KAKUTEI」の利用条件を定めるものです。',
    termsSections: [
      {
        title: '第1条（適用および目的）',
        body: '本アプリは個人事業主およびフリーランスの複式簿記（帳簿作成）や決算作業、および証憑書類管理を支援・補助する目的で提供されます。',
      },
      {
        title: '第2条（帳簿データ・証憑類の法定7年間保存ルール）',
        body: '所得税法および電子帳簿保存法に基づき、帳簿および証憑データは確定申告期限から原則7年間（繰越欠損金がある場合は最長10年間）の保存義務があります。定期的なJSONバックアップやExcel/PDF出力による保管はユーザーご自身の責任で行ってください。',
      },
      {
        title: '第3条（禁止事項および変更）',
        body: '不正アクセスやリバースエンジニアリング等を禁止します。機能改善のため予告なく仕様を変更する場合があります。',
      },
    ],
    disclaimerBanner: '本アプリ「KAKUTEI」は国税庁・e-Tax 等の政府機関が提供する公式アプリではありません。確定申告の前に以下を必ずご確認ください。',
    disclaimerSections: [
      {
        title: '1. 非公式アプリ（政府機関との無関係性）',
        body: '本アプリは個人事業主・フリーランスの記帳作業を支援する民間アプリであり、国税庁・税務署・e-Tax とは一切の提携・承認関係がありません。',
      },
      {
        title: '2. 申告内容・納税責任および免責',
        body: '本アプリで作成・集計された仕訳データ・決算書の正確性および法的責任は納税者ご本人（ユーザー）に帰属します。AI提案や出力データを用いた申告で不備や追徴課税等が生じた場合であっても、開発者は一切の法的責任を負いません。',
      },
      {
        title: '3. 税務署・税理士への確認推奨',
        body: '家事按分、減価償却、インボイス制度等の個別判断については、必ず管轄の税務署または税理士へご相談ください。',
      },
    ],
    privacyIntro: 'お客様の帳簿データおよびプライバシーの保護方針について説明します。',
    privacySections: [
      {
        title: '1. データの端末内ローカル保存',
        body: '入力された帳簿データや領収書・PDF書類は原則としてご利用の端末内（LocalStorage / IndexedDB）にのみ保存され、許可なく第三者サーバーへ自動収集・販売されることはありません。',
      },
      {
        title: '2. AI 機能における外部送信（Google Gemini API）',
        body: 'AI仕訳提案や書類読込を明示的に実行した場合に限り、入力テキストまたは選択ファイルが暗号化通信（HTTPS）経由で本アプリの API サーバーおよび Google LLC 提供の Gemini API へ一時送信され、仕訳候補の生成のみに使用されます。AI 機能を使わない場合、データは端末外へ送信されません。',
      },
      {
        title: '3. データの削除方法',
        body: '端末内のデータは、設定画面の「全取引を初期化」またはアプリのアンインストール／サイトデータ削除により完全に消去できます。',
      },
    ],
  },
  en: {
    kicker: 'Legal & Policies',
    heading: 'Terms, Disclaimer & Privacy Policy',
    termsIntro: 'These terms govern your use of the KAKUTEI double-entry bookkeeping application.',
    termsSections: [
      {
        title: 'Article 1 (Scope & Purpose)',
        body: 'KAKUTEI assists sole proprietors and freelancers in Japan with double-entry bookkeeping, financial statements, and document storage.',
      },
      {
        title: 'Article 2 (Statutory 7-Year Record Retention)',
        body: 'Under Japan’s Income Tax Act and Electronic Bookkeeping Act, ledgers and vouchers must generally be kept for 7 years (up to 10 years with loss carryforwards). Please regularly export JSON backups and Excel/PDF files at your own responsibility.',
      },
      {
        title: 'Article 3 (Prohibited Conduct & Updates)',
        body: 'Unauthorized access or reverse engineering is prohibited. Features and specifications may be updated without prior notice.',
      },
    ],
    disclaimerBanner: 'KAKUTEI is an independent private app and is NOT affiliated with or endorsed by Japan’s National Tax Agency (NTA) or e-Tax.',
    disclaimerSections: [
      {
        title: '1. Non-Government Affiliation',
        body: 'This application is an independent bookkeeping tool and is not an official app of the National Tax Agency (NTA), local tax offices, or e-Tax.',
      },
      {
        title: '2. Filing Accuracy & Limitation of Liability',
        body: 'You are solely responsible for verifying the accuracy and legal compliance of all journal entries, reports, and filings. The developers assume no liability for filing errors, penalties, or additional taxes resulting from AI suggestions or exported reports.',
      },
      {
        title: '3. Professional Tax Advice Recommended',
        body: 'For home-office apportionment, depreciation, or Qualified Invoice System rules, consult your local tax office or a certified tax accountant (Zeirishi).',
      },
    ],
    privacyIntro: 'How KAKUTEI handles your bookkeeping records and protects your privacy.',
    privacySections: [
      {
        title: '1. Local-First Data Storage',
        body: 'Your journal entries and stored documents remain on your device (LocalStorage / IndexedDB) and are never automatically collected or sold to third parties.',
      },
      {
        title: '2. AI Processing via Google Gemini API',
        body: 'Only when you explicitly invoke AI journal suggestion or document scanning are your submitted text or selected files transmitted over HTTPS to our API server and Google LLC’s Gemini API solely to generate draft entries. No ledger data leaves your device otherwise.',
      },
      {
        title: '3. Data Deletion',
        body: 'You can permanently erase all local data at any time via Settings > Reset All Transactions, or by uninstalling the app / clearing site data.',
      },
    ],
  },
  ko: {
    kicker: '법적 고지 및 약관',
    heading: '이용약관 · 면책조항 · 개인정보 처리방침',
    termsIntro: '본 약관은 KAKUTEI 복식부기 애플리케이션의 이용 조건을 규정합니다.',
    termsSections: [
      {
        title: '제1조 (적용 및 목적)',
        body: '본 앱은 개인사업자 및 프리랜서의 복식부기 장부 작성, 결산서 집계 및 증빙 서류 관리를 보조하기 위해 제공됩니다.',
      },
      {
        title: '제2조 (장부 및 증빙 법정 7년 보관 의무)',
        body: '소득세법 및 전자장부보존법에 따라 장부와 증빙은 확정신고 기한으로부터 원칙적으로 7년(이월결손금 시 최장 10년)간 보관해야 합니다. 정기적인 JSON 백업 및 Excel/PDF 내보내기는 사용자 본인의 책임으로 관리해 주세요.',
      },
      {
        title: '제3조 (금지사항 및 변경)',
        body: '부정 접근 및 리버스 엔지니어링을 금지하며, 기능 개선을 위해 사전 예고 없이 사양이 변경될 수 있습니다.',
      },
    ],
    disclaimerBanner: 'KAKUTEI는 독립적인 민간 앱이며 일본 국세청·e-Tax 등 정부 기관의 공식 앱이 아닙니다.',
    disclaimerSections: [
      {
        title: '1. 비공식 앱 고지 (정부 기관 무관)',
        body: '본 앱은 일본 국세청, 세무서, e-Tax와 제휴·승인 관계가 없는 독립적인 복식부기 보조 도구입니다.',
      },
      {
        title: '2. 신고 책임 및 손해 면책',
        body: '본 앱에서 작성·집계된 분개 데이터와 결산서의 정확성 및 법적 책임은 납세자 본인에게 있으며, AI 제안이나 출력 데이터 사용으로 발생한 오류·추징세액 등에 대해 개발자는 책임을 지지 않습니다.',
      },
      {
        title: '3. 세무서 및 세무사 확인 권장',
        body: '가사안분, 감가상각, 인보이스 제도 등 개별 세무 판단은 반드시 관할 세무서 또는 세무사와 상담해 주세요.',
      },
    ],
    privacyIntro: '고객님의 장부 데이터 및 개인정보 보호 방침을 안내합니다.',
    privacySections: [
      {
        title: '1. 기기 내 로컬 저장',
        body: '입력된 장부 데이터와 증빙 서류는 원칙적으로 사용 중인 기기(LocalStorage / IndexedDB)에만 저장되며, 동의 없이 제3자 서버로 자동 수집되거나 판매되지 않습니다.',
      },
      {
        title: '2. AI 기능 사용 시 외부 전송 (Google Gemini API)',
        body: '사용자가 AI 분개 제안 또는 서류 분석을 직접 실행한 경우에 한해 입력 텍스트 또는 선택한 파일이 HTTPS 암호화 통신을 통해 당사 API 서버 및 Google LLC의 Gemini API로 일시 전송되어 분개 초안 생성에만 사용됩니다.',
      },
      {
        title: '3. 데이터 삭제 방법',
        body: '기기 내 데이터는 설정 > 전체 거래 초기화 또는 앱 삭제/브라우저 데이터 삭제로 언제든지 완전히 삭제할 수 있습니다.',
      },
    ],
  },
  zh: {
    kicker: '法律声明与条款',
    heading: '使用条款 · 免责声明 · 隐私政策',
    termsIntro: '本条款规定了 KAKUTEI 复式记账应用的使用条件。',
    termsSections: [
      {
        title: '第1条（适用与目的）',
        body: '本应用旨在辅助个体经营者及自由职业者进行复式记账、财务报表汇总与凭证资料管理。',
      },
      {
        title: '第2条（账簿与凭证法定7年保存义务）',
        body: '根据日本《所得税法》与《电子账簿保存法》，账簿与凭证原则上须自确定申告期限起保存7年（存在结转亏损时最长10年）。请用户自行定期通过 JSON 备份或导出 Excel/PDF 妥善保存。',
      },
      {
        title: '第3条（禁止事项与变更）',
        body: '禁止非法访问及逆向工程。为改进功能，应用规格可能会在不事先通知的情况下调整。',
      },
    ],
    disclaimerBanner: 'KAKUTEI 为独立第三方应用，并非日本国税厅或 e-Tax 等政府机构的官方应用。',
    disclaimerSections: [
      {
        title: '1. 非官方应用声明',
        body: '本应用与日本国税厅、税务署或 e-Tax 无任何官方合作或授权关系，仅作为个人复式记账辅助工具提供。',
      },
      {
        title: '2. 申报责任与免责声明',
        body: '通过本应用创建与汇总的分录及财务报表的准确性与法律责任由纳税人本人承担。因使用 AI 建议或导出数据进行申报而产生的差错或补税等，开发者不承担法律责任。',
      },
      {
        title: '3. 建议咨询税务署或税理士',
        body: '涉及家事按分、折旧摊销、发票制度等具体税务判断，请务必咨询管辖税务署或注册税理士。',
      },
    ],
    privacyIntro: '说明本应用对您的账簿数据与隐私的保护方式。',
    privacySections: [
      {
        title: '1. 本地优先存储',
        body: '您输入的账簿数据与凭证资料原则上仅保存在本地设备（LocalStorage / IndexedDB）中，不会未经许可自动收集或出售给第三方。',
      },
      {
        title: '2. AI 功能数据传输（Google Gemini API）',
        body: '仅在您主动触发 AI 分录建议或凭证解析时，所输入的文本或选定文件会通过 HTTPS 加密连接临时发送至本应用 API 服务器及 Google LLC 提供的 Gemini API，仅用于生成分录草稿。',
      },
      {
        title: '3. 数据删除方式',
        body: '您可随时通过“设置 → 初始化所有交易”或卸载应用/清除站点数据彻底删除本地保存的数据。',
      },
    ],
  },
};

interface AoShiroCopy {
  kicker: string;
  heading: string;
  bannerTitle: string;
  bannerDesc: string;
  colItem: string;
  colBlue: string;
  colWhite: string;
  rows: { item: string; blueMain: string; blueSub?: string; white: string }[];
  card1Title: string;
  card1Body: string;
  card2Title: string;
  card2Body: string;
}

const AOSHIRO_COPY: Record<AppLanguage, AoShiroCopy> = {
  ja: {
    kicker: '税務申告ガイド',
    heading: '青色申告と白色申告の違い ＆ 本アプリの使い方',
    bannerTitle: '本アプリの複式帳簿は青色申告（最大65万円控除）・白色申告どちらにも対応',
    bannerDesc: '仕訳帳・総勘定元帳・損益計算書・貸借対照表を国税庁の青色申告決算書様式に合わせて自動集計します。',
    colItem: '比較項目',
    colBlue: '青色申告（複式簿記）',
    colWhite: '白色申告',
    rows: [
      { item: '特別控除額', blueMain: '最高65万円 (e-Tax送信時)', blueSub: '※紙提出55万円 / 簡易帳簿10万円', white: '控除なし (0円)' },
      { item: '記帳形式', blueMain: '複式簿記（仕訳帳・総勘定元帳・貸借対照表）', white: '簡易帳簿（複式簿記でも提出可）' },
      { item: '赤字の繰越', blueMain: '翌年以降3年間 繰越可能', white: '原則不可' },
      { item: '少額減価償却', blueMain: '30万円未満を即時経費化（特例）', white: '10万円未満まで' },
    ],
    card1Title: '複式簿記のメリット',
    card1Body: '現金・預金・未払金（クレジットカード）・売掛金の正確な残高を貸借対照表で常に把握できます。',
    card2Title: '貸借対照表の事業主勘定',
    card2Body: '青色申告決算書（4面）の正式様式どおり、事業主貸は資産の部、事業主借・元入金・所得金額は負債・資本の部に計上されます。',
  },
  en: {
    kicker: 'Japan Tax Filing Guide',
    heading: 'Blue Return vs. White Return & How KAKUTEI Works',
    bannerTitle: 'Supports both Blue Return (up to ¥650,000 deduction) and White Return',
    bannerDesc: 'Automatically compiles Journal, General Ledger, P/L, and Balance Sheet matching Japan NTA’s official Blue Return format.',
    colItem: 'Comparison',
    colBlue: 'Blue Return (Double-Entry)',
    colWhite: 'White Return',
    rows: [
      { item: 'Special Deduction', blueMain: 'Up to ¥650,000 (via e-Tax)', blueSub: 'Paper filing ¥550,000 / Simple ledger ¥100,000', white: 'None (¥0)' },
      { item: 'Bookkeeping', blueMain: 'Double-entry (Journal, GL & B/S)', white: 'Single-entry (double-entry also accepted)' },
      { item: 'Loss Carryforward', blueMain: 'Up to 3 years forward', white: 'Generally not available' },
      { item: 'Small Asset Expensing', blueMain: 'Under ¥300,000 immediate expense', white: 'Under ¥100,000' },
    ],
    card1Title: 'Why Double-Entry Matters',
    card1Body: 'Track exact balances for Cash, Bank, Credit Card Payables, and Accounts Receivable at any time via the Balance Sheet.',
    card2Title: 'Owner Accounts on Official B/S',
    card2Body: 'Following NTA Form Page 4, Owner Drawings appear on the Assets side while Owner Contributions, Opening Capital, and Net Income appear on the Liabilities & Equity side.',
  },
  ko: {
    kicker: '세무신고 가이드',
    heading: '청색신고 vs 백색신고 차이 및 앱 활용법',
    bannerTitle: '청색신고(최대 65만엔 공제) 및 백색신고 모두 완벽 지원',
    bannerDesc: '분개장·총계정원장·손익계산서(P/L)·대차대조표(B/S)를 일본 국세청 청색신고 결산서 양식에 맞춰 자동 집계합니다.',
    colItem: '비교 항목',
    colBlue: '청색신고 (복식부기)',
    colWhite: '백색신고',
    rows: [
      { item: '특별공제액', blueMain: '최대 65만엔 (e-Tax 제출 시)', blueSub: '※서면 55만엔 / 간이장부 10만엔', white: '공제 없음 (0엔)' },
      { item: '기장 형식', blueMain: '복식부기 (분개장·총계정원장·B/S)', white: '간이장부 (복식부기 제출도 가능)' },
      { item: '적자 이월', blueMain: '다음 해부터 3년간 이월 가능', white: '원칙적 불가' },
      { item: '소액 감가상각', blueMain: '30만엔 미만 즉시 경비 처리(특례)', white: '10만엔 미만' },
    ],
    card1Title: '복식부기의 장점',
    card1Body: '현금·예금·미지급금(신용카드)·외상매출금의 정확한 잔액을 대차대조표로 언제든 파악할 수 있습니다.',
    card2Title: '대차대조표의 사업주 계정',
    card2Body: '청색신고 결산서(4면) 공식 양식에 따라 사업주대여금은 자산 항목에, 사업주차입금·기초자본금·소득금액은 부채·자본 항목에 집계됩니다.',
  },
  zh: {
    kicker: '税务申报指南',
    heading: '蓝色申告与白色申告的区别及本应用用法',
    bannerTitle: '同时支持蓝色申告（最高65万日元扣除）与白色申告',
    bannerDesc: '按照日本国税厅蓝色申告决算书正式格式，自动汇总日记账、总分类账、损益表（P/L）与资产负债表（B/S）。',
    colItem: '对比项目',
    colBlue: '蓝色申告（复式记账）',
    colWhite: '白色申告',
    rows: [
      { item: '特别扣除额', blueMain: '最高65万日元（e-Tax电子申报）', blueSub: '※纸质申报55万日元 / 简易账簿10万日元', white: '无扣除（0日元）' },
      { item: '记账方式', blueMain: '复式记账（日记账・总账・B/S）', white: '简易账簿（也可提交复式记账）' },
      { item: '亏损结转', blueMain: '可向后结转3年', white: '原则上不可' },
      { item: '小额折旧特例', blueMain: '30万日元以下可一次性计入费用', white: '10万日元以下' },
    ],
    card1Title: '复式记账的优势',
    card1Body: '可通过资产负债表随时精准掌握现金、银行存款、应付信用卡款与应收账款余额。',
    card2Title: '资产负债表中的业主科目',
    card2Body: '遵循蓝色申告决算书（第4页）正式格式，业主提取列于资产方，业主垫付、期初资本与所得税前利润列于负债及权益方。',
  },
};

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
}) => {
  const { lang, t } = useI18n();
  const copy = LEGAL_COPY[lang];

  return (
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
                    {copy.kicker}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-[var(--app-text)] mt-0.5 tracking-tight">
                    {copy.heading}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text)] rounded-xl hover:bg-[var(--app-surface-muted)] cursor-pointer"
                aria-label={t.legalCloseBtn}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[var(--app-surface-muted)] p-1 rounded-xl mb-5 font-medium text-xs">
              {[
                { id: 'terms' as const, label: t.legalTerms },
                { id: 'disclaimer' as const, label: t.legalDisclaimer },
                { id: 'privacy' as const, label: t.legalPrivacy },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeTab(tab.id)}
                    className={`relative flex-1 py-2.5 px-2 rounded-lg transition-colors cursor-pointer text-center whitespace-nowrap truncate ${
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
                    {copy.termsIntro}
                  </div>
                  {copy.termsSections.map((sec) => (
                    <div key={sec.title} className="space-y-1">
                      <h4 className="font-semibold text-[var(--app-text)] text-sm">{sec.title}</h4>
                      <p className="text-xs leading-relaxed">{sec.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'disclaimer' && (
                <div className="space-y-4">
                  <div
                    className="rounded-xl p-3.5 text-xs font-medium flex gap-2.5 border"
                    style={{
                      backgroundColor: 'var(--app-ochre-bg)',
                      borderColor: 'var(--app-ochre-border)',
                      color: 'var(--app-ochre)',
                    }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{copy.disclaimerBanner}</span>
                  </div>
                  {copy.disclaimerSections.map((sec) => (
                    <div key={sec.title} className="space-y-1">
                      <h4 className="font-semibold text-[var(--app-text)] text-sm">{sec.title}</h4>
                      <p className="text-xs leading-relaxed">{sec.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'privacy' && (
                <div className="space-y-4">
                  <div className="bg-[var(--app-surface-subtle)] border border-[var(--app-border)] rounded-xl p-3.5 text-xs">
                    {copy.privacyIntro}
                  </div>
                  {copy.privacySections.map((sec) => (
                    <div key={sec.title} className="space-y-1">
                      <h4 className="font-semibold text-[var(--app-text)] text-sm">{sec.title}</h4>
                      <p className="text-xs leading-relaxed">{sec.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--app-border)] flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[46px] px-6 bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-semibold text-sm rounded-xl tap-scale cursor-pointer"
              >
                {t.legalCloseBtn}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface AoShiroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AoShiroModal: React.FC<AoShiroModalProps> = ({ isOpen, onClose }) => {
  const { lang, t } = useI18n();
  const copy = AOSHIRO_COPY[lang];

  return (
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
                  style={{
                    backgroundColor: 'var(--app-ochre-bg)',
                    borderColor: 'var(--app-ochre-border)',
                    color: 'var(--app-ochre)',
                  }}
                >
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--app-ochre)' }}>
                    {copy.kicker}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-[var(--app-text)] mt-0.5 tracking-tight">
                    {copy.heading}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text)] rounded-xl hover:bg-[var(--app-surface-muted)] cursor-pointer"
                aria-label={t.aoShiroCloseBtn}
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
                  <span>{copy.bannerTitle}</span>
                </p>
                <p className="text-xs leading-relaxed text-[var(--app-text-secondary)]">
                  {copy.bannerDesc}
                </p>
              </div>

              <div className="border border-[var(--app-border)] rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-text-secondary)] font-semibold border-b border-[var(--app-border)]">
                    <tr>
                      <th className="p-3 w-1/4">{copy.colItem}</th>
                      <th className="p-3 text-[var(--app-text)]">{copy.colBlue}</th>
                      <th className="p-3">{copy.colWhite}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {copy.rows.map((row) => (
                      <tr key={row.item}>
                        <td className="p-3 font-semibold bg-[var(--app-surface-subtle)]">{row.item}</td>
                        <td className="p-3 font-semibold text-[var(--app-text)] tabular-nums">
                          {row.blueMain}
                          {row.blueSub && (
                            <>
                              <br />
                              <span className="text-[11px] font-normal text-[var(--app-text-muted)]">{row.blueSub}</span>
                            </>
                          )}
                        </td>
                        <td className="p-3">{row.white}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="bg-[var(--app-surface-subtle)] p-4 rounded-xl border border-[var(--app-border)]">
                  <h4 className="font-semibold text-[var(--app-text)] text-xs flex items-center gap-1.5 mb-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[var(--app-text-secondary)]" />
                    <span>{copy.card1Title}</span>
                  </h4>
                  <p className="text-xs text-[var(--app-text-secondary)] leading-relaxed">
                    {copy.card1Body}
                  </p>
                </div>
                <div className="bg-[var(--app-surface-subtle)] p-4 rounded-xl border border-[var(--app-border)]">
                  <h4 className="font-semibold text-[var(--app-text)] text-xs flex items-center gap-1.5 mb-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--app-sage)' }} />
                    <span>{copy.card2Title}</span>
                  </h4>
                  <p className="text-xs text-[var(--app-text-secondary)] leading-relaxed">
                    {copy.card2Body}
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
                {t.aoShiroCloseBtn}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
