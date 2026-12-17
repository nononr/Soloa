export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';

export interface AccountInfo {
  code: string;
  name: string;
  type: AccountType;
  description: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  debitAccount: string;
  debitAmount: number;
  creditAccount: string;
  creditAmount: number; // For simple journal entries, debitAmount = creditAmount, but we store both for flexibility.
  description: string;
  explanation?: string; // Tax advice or details provided by AI
  isAiGenerated?: boolean;
  // [変更箇所] ゴミ箱（ソフトデリート）対応のための削除日時（ISO 8601）
  deletedAt?: string;
}

export const ACCOUNT_LIST: AccountInfo[] = [
  // 資産 (Assets)
  { code: '现金', name: '現金', type: 'asset', description: '手元の現金、小銭、事業用財布の現金' },
  { code: '普通预金', name: '普通預金', type: 'asset', description: '事業用の銀行普通預金口座' },
  { code: '売掛金', name: '売掛金', type: 'asset', description: '売上の未回収分、納品済みの請求前の売上など' },
  { code: '立替金', name: '立替金', type: 'asset', description: '一時的に他者の費用を肩代わりして支払ったお金' },
  { code: '前払金', name: '前払金', type: 'asset', description: 'サービス提供前に事前に支払った手付金や前払い費用' },

  // 負債 (Liabilities)
  { code: '買掛金', name: '買掛金', type: 'liability', description: '後払いで購入した商品・仕入の未払代金' },
  { code: '未払金', name: '未払金', type: 'liability', description: '機材の購入、サービスの未払い経費など（仕入以外）' },
  { code: '借入金', name: '借入金', type: 'liability', description: '事業のために銀行などから借り入れた資金' },

  // 純資産・資本 (Equity)
  { code: '元入金', name: '元入金', type: 'equity', description: '個人事業主の期首資本金（開業資金・繰越純資産）' },
  { code: '事業主借', name: '事業主借', type: 'equity', description: '個人のポケットマネーから事業の経費を支払ったり入金したお金' },
  { code: '事業主貸', name: '事業主貸', type: 'equity', description: '事業用口座や現金から、個人の生活費やプライベートな支出に払ったお金' },

  // 売上・収入 (Revenues)
  { code: '売上', name: '売上', type: 'revenue', description: '本業による事業売上・サービス提供対価' },
  { code: '雑収入', name: '雑収入', type: 'revenue', description: '本業以外の収入（アフィリエイト、還付加算金、受取利息など）' },

  // 経費 (Expenses)
  { code: '仕入', name: '仕入', type: 'expense', description: '販売目的で仕入れた商品や原材料の購入代金' },
  { code: '外注費', name: '外注費', type: 'expense', description: '外部のフリーランスや業者に仕事を委託した費用' },
  { code: '給料賃金', name: '給料賃金', type: 'expense', description: '雇用している従業員やアルバイトへ支払う給料' },
  { code: '旅費交通費', name: '旅費交通費', type: 'expense', description: '仕事用の電車代、バス代、タクシー代、宿泊費、ガソリン代' },
  { code: '通信費', name: '通信費', type: 'expense', description: '仕事用のスマホ代、インターネット料金、切手やはがき代、サーバー代' },
  { code: '広告宣伝費', name: '広告宣伝費', type: 'expense', description: '看板、チラシ、ネット広告、自社ウェブサイトの制作・維持費' },
  { code: '接待交際費', name: '接待交際費', type: 'expense', description: '仕事関係者との会食、お中元・お歳暮、お祝いの花、香典など' },
  { code: '荷造運賃', name: '荷造運賃', type: 'expense', description: '商品の梱包用段ボール、ヤマトや郵便局などの配送料' },
  { code: '修繕費', name: '修繕費', type: 'expense', description: '車や事務所PC、エアコン、建物の修復・メンテナンス費用' },
  { code: '水道光熱費', name: '水道光熱費', type: 'expense', description: '仕事で使用する事務所や作業場の電気代、ガス代、水道代' },
  { code: '新聞図書費', name: '新聞図書費', type: 'expense', description: '業務に必要な書籍、雑誌の購入。オンラインメディアやニュースの購読料' },
  { code: '事務用品費', name: '事務用品費', type: 'expense', description: '10万円未満の文房具、コピー用紙、机や椅子のオフィス部材' },
  { code: '消耗品費', name: '消耗品費', type: 'expense', description: '10万円未満（デフレ特例時30万未満）のパソコン、アプリ、備品類' },
  { code: '福利厚生費', name: '福利厚生費', type: 'expense', description: '従業員向けの健康診断、慶弔見舞金、オフィス用常備薬など' },
  { code: '地代家賃', name: '地代家賃', type: 'expense', description: 'オフィスの月極家賃、月極駐車場、コワーキングスペースの日額利用料' },
  { code: '支払手数料', name: '支払手数料', type: 'expense', description: '銀行振込手数料、各種プラットフォームの仲介手数料やStripe等の決済手数料' },
  { code: '租税公課', name: '租税公課', type: 'expense', description: '事業に直接関係する税金（個人事業税、固定資産税、印紙税等）' },
  { code: '損害保険料', name: '損害保険料', type: 'expense', description: '店舗や事務所、社用車の火災保険、賠償責任保険など' },
  { code: '雑費', name: '雑費', type: 'expense', description: 'その他の科目に当てはまらない、少額で臨時的な業務用の支出' }
];

export interface BookkeepingReport {
  netIncome: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  trialBalances: { [accountName: string]: { debit: number, credit: number } };
  revenues: { account: string, amount: number }[];
  expenses: { account: string, amount: number }[];
  assets: { account: string, amount: number }[];
  liabilities: { account: string, amount: number }[];
  equity: { account: string, amount: number }[];
}

export interface StoredDocument {
  id: string;
  fileName: string;
  fileType: 'pdf' | 'image' | 'spreadsheet';
  fileSizeText: string;
  uploadedAt: string; // YYYY-MM-DD HH:mm
  fileData?: string; // Data URL for preview or download
  parsedEntriesCount: number;
  note?: string;
  // [変更箇所] ゴミ箱（ソフトデリート）対応のための削除日時（ISO 8601）
  deletedAt?: string;
}

// [変更箇所] アプリ設定・テーマ用の型定義
export type AppTheme = 'greige' | 'light' | 'dark';

export interface UserSettings {
  soundEnabled: boolean;
  soundVolume: number; // 0.0 - 1.0 (default: 0.28)
  vibrationEnabled: boolean;
  theme: AppTheme;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  soundEnabled: true,
  soundVolume: 0.28,
  vibrationEnabled: true,
  theme: 'greige',
};
