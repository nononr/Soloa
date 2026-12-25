import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.set("trust proxy", 1);

// CORS middleware supporting Capacitor/Android origins and configured web origins
const DEFAULT_ALLOWED_ORIGINS = new Set([
  "capacitor://localhost",
  "https://localhost",
  "http://localhost",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);
const EXTRA_ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean)
);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (DEFAULT_ALLOWED_ORIGINS.has(origin) || EXTRA_ALLOWED_ORIGINS.has(origin))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Kakutei-Client-Id");
  }
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  next();
});

app.use(express.json({ limit: "12mb" }));
app.use(express.urlencoded({ limit: "12mb", extended: true }));

function getConfiguredApiKey(): string {
  const rawKey = process.env.KAKUTEI_GEMINI_API_KEY || process.env.GEMINI_API_KEY || "";
  const key = rawKey.trim().replace(/^["']|["']$/g, "");
  if (!key || key === "MY_GEMINI_API_KEY") return "";
  return key;
}

// Initialize Gemini SDK lazily within route to prevent start-up crashes if API key is not ready.
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = getConfiguredApiKey();
    if (!key) {
      throw new Error("GEMINI_API_KEY is not configured. Please set KAKUTEI_GEMINI_API_KEY or GEMINI_API_KEY.");
    }
    aiClient = new GoogleGenAI({ apiKey: key });
  }
  return aiClient;
}

// Free-tier AI quota limits (JST daily & monthly reset, configurable via env vars)
const AI_DAILY_LIMIT = Math.max(1, Number(process.env.AI_DAILY_LIMIT) || 5);
const AI_MONTHLY_LIMIT = Math.max(AI_DAILY_LIMIT, Number(process.env.AI_MONTHLY_LIMIT) || 20);
// IP cap allows up to 2 devices on shared Wi-Fi while stopping localStorage-clear abuse
const AI_IP_DAILY_LIMIT = AI_DAILY_LIMIT * 2;
const AI_IP_MONTHLY_LIMIT = AI_MONTHLY_LIMIT * 2;
const AI_QUOTA_PATH = process.env.AI_QUOTA_PATH || path.join(process.cwd(), ".data", "ai-quota.json");

interface QuotaBucket {
  dayKey: string;
  dailyUsed: number;
  monthKey: string;
  monthlyUsed: number;
}

interface QuotaStore {
  clients: Record<string, QuotaBucket>;
  ips: Record<string, QuotaBucket>;
}

interface AiQuotaStatus {
  dailyUsed: number;
  dailyLimit: number;
  dailyRemaining: number;
  monthlyUsed: number;
  monthlyLimit: number;
  monthlyRemaining: number;
  dayKey: string;
  monthKey: string;
  blockedReason: "daily" | "monthly" | null;
}

interface QuotaReservation {
  clientId: string;
  ip: string;
  dayKey: string;
  monthKey: string;
}

function getJstDateKeys(): { dayKey: string; monthKey: string } {
  const jstIso = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString();
  return {
    dayKey: jstIso.slice(0, 10),
    monthKey: jstIso.slice(0, 7),
  };
}

function loadQuotaStore(): QuotaStore {
  try {
    if (fs.existsSync(AI_QUOTA_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(AI_QUOTA_PATH, "utf8"));
      return {
        clients: parsed && typeof parsed.clients === "object" ? parsed.clients : {},
        ips: parsed && typeof parsed.ips === "object" ? parsed.ips : {},
      };
    }
  } catch (err) {
    console.warn("[AI Quota] Failed to load persisted quota store, starting fresh:", err);
  }
  return { clients: {}, ips: {} };
}

const quotaStore: QuotaStore = loadQuotaStore();
let quotaSaveTimer: NodeJS.Timeout | null = null;

function scheduleQuotaSave() {
  if (quotaSaveTimer) return;
  quotaSaveTimer = setTimeout(() => {
    quotaSaveTimer = null;
    const { monthKey } = getJstDateKeys();
    // Prune stale buckets from previous months so the file stays tiny
    for (const k of Object.keys(quotaStore.clients)) {
      if (quotaStore.clients[k]?.monthKey !== monthKey) delete quotaStore.clients[k];
    }
    for (const k of Object.keys(quotaStore.ips)) {
      if (quotaStore.ips[k]?.monthKey !== monthKey) delete quotaStore.ips[k];
    }
    void fs.promises
      .mkdir(path.dirname(AI_QUOTA_PATH), { recursive: true })
      .then(() => fs.promises.writeFile(AI_QUOTA_PATH, JSON.stringify(quotaStore), "utf8"))
      .catch((err) => console.warn("[AI Quota] Failed to persist quota store:", err));
  }, 400);
}

function getClientIp(req: express.Request): string {
  return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
}

function getClientId(req: express.Request): string {
  const raw = String(req.headers["x-kakutei-client-id"] || "").trim();
  if (/^[a-zA-Z0-9_-]{8,80}$/.test(raw)) return raw;
  return `ip:${getClientIp(req)}`;
}

function normalizeBucket(bucket: QuotaBucket | undefined, dayKey: string, monthKey: string): QuotaBucket {
  if (!bucket) {
    return { dayKey, dailyUsed: 0, monthKey, monthlyUsed: 0 };
  }
  const monthlyUsed = bucket.monthKey === monthKey ? Math.max(0, bucket.monthlyUsed || 0) : 0;
  const dailyUsed = bucket.dayKey === dayKey ? Math.max(0, bucket.dailyUsed || 0) : 0;
  return { dayKey, dailyUsed, monthKey, monthlyUsed };
}

function getAiQuotaStatus(clientId: string, ip: string): AiQuotaStatus {
  const { dayKey, monthKey } = getJstDateKeys();
  const cBucket = normalizeBucket(quotaStore.clients[clientId], dayKey, monthKey);
  const ipBucket = normalizeBucket(quotaStore.ips[ip], dayKey, monthKey);

  const clientDailyRem = Math.max(0, AI_DAILY_LIMIT - cBucket.dailyUsed);
  const ipDailyRem = Math.max(0, AI_IP_DAILY_LIMIT - ipBucket.dailyUsed);
  const clientMonthlyRem = Math.max(0, AI_MONTHLY_LIMIT - cBucket.monthlyUsed);
  const ipMonthlyRem = Math.max(0, AI_IP_MONTHLY_LIMIT - ipBucket.monthlyUsed);

  const monthlyRemaining = Math.min(clientMonthlyRem, ipMonthlyRem);
  const dailyRemaining = Math.min(clientDailyRem, ipDailyRem, monthlyRemaining);

  let blockedReason: "daily" | "monthly" | null = null;
  if (monthlyRemaining <= 0) blockedReason = "monthly";
  else if (dailyRemaining <= 0) blockedReason = "daily";

  return {
    dailyUsed: Math.min(AI_DAILY_LIMIT, AI_DAILY_LIMIT - dailyRemaining),
    dailyLimit: AI_DAILY_LIMIT,
    dailyRemaining,
    monthlyUsed: Math.min(AI_MONTHLY_LIMIT, AI_MONTHLY_LIMIT - monthlyRemaining),
    monthlyLimit: AI_MONTHLY_LIMIT,
    monthlyRemaining,
    dayKey,
    monthKey,
    blockedReason,
  };
}

function buildQuotaExceededMessage(reason: "daily" | "monthly", lang: SupportedLanguage): string {
  if (reason === "monthly") {
    if (lang === "en") {
      return `You've reached this month's free AI limit (${AI_MONTHLY_LIMIT} uses/month). It resets on the 1st of next month. Manual bookkeeping remains unlimited and free.`;
    }
    if (lang === "ko") {
      return `이번 달 무료 AI 한도(월 ${AI_MONTHLY_LIMIT}회)를 모두 사용했습니다. 다음 달 1일에 초기화되며, 수동 기장은 횟수 제한 없이 계속 이용하실 수 있습니다.`;
    }
    if (lang === "zh") {
      return `本月免费 AI 额度（每月 ${AI_MONTHLY_LIMIT} 次）已用完，将于下月 1 日重置。手动记账可继续免费无限使用。`;
    }
    return `今月の無料AI上限（月${AI_MONTHLY_LIMIT}回）に達しました。来月1日に自動リセットされます。手動記帳は回数無制限で引き続きご利用いただけます。`;
  }
  if (lang === "en") {
    return `You've reached today's free AI limit (${AI_DAILY_LIMIT} uses/day). It resets at midnight JST. Manual bookkeeping remains unlimited and free.`;
  }
  if (lang === "ko") {
    return `오늘의 무료 AI 한도(하루 ${AI_DAILY_LIMIT}회)에 도달했습니다. 자정(JST)에 초기화되며, 수동 기장은 횟수 제한 없이 계속 이용하실 수 있습니다.`;
  }
  if (lang === "zh") {
    return `今日免费 AI 额度（每日 ${AI_DAILY_LIMIT} 次）已用完，将于次日零点（日本时间）重置。手动记账可继续免费无限使用。`;
  }
  return `本日の無料AI上限（1日${AI_DAILY_LIMIT}回）に達しました。明日0時に自動リセットされます。手動記帳は回数無制限で引き続きご利用いただけます。`;
}

function reserveAiQuota(req: express.Request, res: express.Response, lang: SupportedLanguage): QuotaReservation | null {
  const clientId = getClientId(req);
  const ip = getClientIp(req);
  const status = getAiQuotaStatus(clientId, ip);

  if (status.blockedReason) {
    res.status(429).json({
      success: false,
      quotaExceeded: true,
      error: buildQuotaExceededMessage(status.blockedReason, lang),
      quota: status,
    });
    return null;
  }

  const { dayKey, monthKey } = status;
  const cBucket = normalizeBucket(quotaStore.clients[clientId], dayKey, monthKey);
  cBucket.dailyUsed += 1;
  cBucket.monthlyUsed += 1;
  quotaStore.clients[clientId] = cBucket;

  const ipBucket = normalizeBucket(quotaStore.ips[ip], dayKey, monthKey);
  ipBucket.dailyUsed += 1;
  ipBucket.monthlyUsed += 1;
  quotaStore.ips[ip] = ipBucket;

  scheduleQuotaSave();
  return { clientId, ip, dayKey, monthKey };
}

function refundAiQuota(reservation: QuotaReservation) {
  const cBucket = quotaStore.clients[reservation.clientId];
  if (cBucket && cBucket.dayKey === reservation.dayKey && cBucket.dailyUsed > 0) {
    cBucket.dailyUsed -= 1;
  }
  if (cBucket && cBucket.monthKey === reservation.monthKey && cBucket.monthlyUsed > 0) {
    cBucket.monthlyUsed -= 1;
  }
  const ipBucket = quotaStore.ips[reservation.ip];
  if (ipBucket && ipBucket.dayKey === reservation.dayKey && ipBucket.dailyUsed > 0) {
    ipBucket.dailyUsed -= 1;
  }
  if (ipBucket && ipBucket.monthKey === reservation.monthKey && ipBucket.monthlyUsed > 0) {
    ipBucket.monthlyUsed -= 1;
  }
  scheduleQuotaSave();
}

// Lightweight health check endpoint for Cloud Run / hosting probes
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "kakutei-api",
    aiConfigured: Boolean(getConfiguredApiKey()),
    aiLimits: {
      daily: AI_DAILY_LIMIT,
      monthly: AI_MONTHLY_LIMIT,
    },
  });
});

// Read-only AI quota status endpoint for displaying remaining free uses in the UI
app.get("/api/ai-quota", (req, res) => {
  const clientId = getClientId(req);
  const ip = getClientIp(req);
  return res.status(200).json({
    success: true,
    quota: getAiQuotaStatus(clientId, ip),
  });
});

// Accounts lists for reference
const VALID_ACCOUNTS = [
  "現金", "普通預金", "売掛金", "立替金", "前払金", "仮払消費税", "商品", "工具器具備品",
  "買掛金", "未払金", "借入金", "預り金", "仮受消費税",
  "元入金", "事業主借", "事業主貸",
  "売上", "雑収入",
  "仕入", "外注費", "給料賃金", "専従者給与", "旅費交通費", "通信費", "広告宣伝費", "接待交際費", "会議費", "荷造運賃",
  "修繕費", "水道光熱費", "新聞図書費", "事務用品費", "消耗品費", "減価償却費", "福利厚生費", "地代家賃",
  "支払手数料", "租税公課", "損害保険料", "雑費"
];

type SupportedLanguage = 'ja' | 'en' | 'ko' | 'zh';

function normalizeLanguage(raw: unknown): SupportedLanguage {
  if (raw === 'en' || raw === 'ko' || raw === 'zh') return raw;
  return 'ja';
}

function getLanguageOutputInstruction(lang: SupportedLanguage): string {
  switch (lang) {
    case 'en':
      return 'Write `description` and `explanation` in clear, concise English. IMPORTANT: `debitAccount` and `creditAccount` MUST still be chosen verbatim from the Japanese VALID_ACCOUNTS list above.';
    case 'ko':
      return '`description`과 `explanation`은 자연스럽고 간결한 한국어로 작성하세요. 중요: `debitAccount`와 `creditAccount`는 반드시 위의 일본어 VALID_ACCOUNTS 목록에서 정확히 일치하는 항목을 선택하세요.';
    case 'zh':
      return '请使用自然简洁的简体中文撰写 `description` 和 `explanation`。重要：`debitAccount` 和 `creditAccount` 必须严格从上述日语 VALID_ACCOUNTS 列表中原样选取。';
    default:
      return '`description` と `explanation` は簡潔で自然な日本語で記載してください。`debitAccount` と `creditAccount` は必ず上記 VALID_ACCOUNTS リストから厳密に選んでください。';
  }
}

// Fallback smart rule engine for text prompt
function fallbackSuggestJournal(prompt: string, todayStr: string, lang: SupportedLanguage = 'ja') {
  let debitAccount = "消耗品費";
  let creditAccount = "現金";
  let amount = 0;
  const description = prompt.slice(0, 40).trim();
  let explanation =
    lang === 'en'
      ? 'Rule-based draft entry. Please verify the accounts and amount.'
      : lang === 'ko'
        ? '키워드 분석 기반 자동 분개 제안입니다. 계정과목과 금액을 확인해 주세요.'
        : lang === 'zh'
          ? '基于关键词自动生成的分录草稿，请核对科目与金额。'
          : 'キーワード解析による自動仕訳提案です。必要に応じて科目をご確認ください。';

  // 日付の抽出 (YYYY-MM-DD, YYYY/MM/DD, YYYY年MM月DD日)
  let extractedDate = todayStr;
  const dateMatch = prompt.match(/(20\d{2})[-/年](\d{1,2})[-/月](\d{1,2})/);
  if (dateMatch) {
    const y = dateMatch[1];
    const m = dateMatch[2].padStart(2, '0');
    const d = dateMatch[3].padStart(2, '0');
    extractedDate = `${y}-${m}-${d}`;
  }

  // 金額抽出のためにテキストから日付表記を取り除く（「2026年」「6月」「18日」等が金額に誤認識されるのを防ぐ）
  let textForAmount = prompt.replace(/(20\d{2})[-/年](\d{1,2})[-/月](\d{1,2})日?/, '');
  textForAmount = textForAmount.replace(/令和\d+年\d+月\d+日?/, '');
  textForAmount = textForAmount.replace(/\d{1,2}月\d{1,2}日/, '');

  // 明示的な「円」が付いている数字を最優先検索
  const yenMatch = textForAmount.match(/(?:[¥￥]\s*)?(\d{1,3}(?:,\d{3})+|\d+)\s*(?:円|yen|jpy|엔|日元)/i);
  if (yenMatch) {
    amount = parseInt(yenMatch[1].replace(/,/g, ''), 10);
  } else {
    // 円が付いていない場合、¥付きを検索
    const symbolMatch = textForAmount.match(/[¥￥]\s*(\d{1,3}(?:,\d{3})+|\d+)/);
    if (symbolMatch) {
      amount = parseInt(symbolMatch[1].replace(/,/g, ''), 10);
    } else {
      // 独立した数値を探す（西暦2024~2027等を除く）
      const numMatches = textForAmount.match(/\b\d{1,3}(?:,\d{3})+\b|\b\d+\b/g);
      if (numMatches) {
        for (const numStr of numMatches) {
          const val = parseInt(numStr.replace(/,/g, ''), 10);
          if (val > 0 && val !== 2024 && val !== 2025 && val !== 2026 && val !== 2027) {
            amount = val;
            break;
          }
        }
      }
    }
  }

  // 科目・勘定推測（日英韓中の主要キーワード対応）
  const p = prompt.toLowerCase();
  if (
    p.includes("売上") || p.includes("報酬") || p.includes("入金") || p.includes("振込") || p.includes("受取") || p.includes("請求") ||
    p.includes("invoice") || p.includes("revenue") || p.includes("sales") || p.includes("received") ||
    p.includes("매출") || p.includes("입금") || p.includes("收款") || p.includes("营收") || p.includes("销售")
  ) {
    debitAccount = "普通預金";
    creditAccount = "売上";
    if (lang === 'ja') explanation = "売上・収入取引として分類しました。確定申告の総収入金額に加算されます。";
  } else if (
    p.includes("タクシー") || p.includes("電車") || p.includes("バス") || p.includes("suica") || p.includes("切符") || p.includes("交通") || p.includes("運賃") || p.includes("新幹線") ||
    p.includes("train") || p.includes("taxi") || p.includes("transit") || p.includes("지하철") || p.includes("택시") || p.includes("交通费") || p.includes("电车")
  ) {
    debitAccount = "旅費交通費";
    creditAccount = "現金";
    if (lang === 'ja') explanation = "事業用の移動・交通費として記帳しました。領収書または乗車履歴を保管してください。";
  } else if (
    p.includes("カフェ") || p.includes("スタバ") || p.includes("喫茶") || p.includes("接待") || p.includes("お茶") || p.includes("会食") || p.includes("懇親会") ||
    p.includes("cafe") || p.includes("coffee") || p.includes("dinner") || p.includes("카페") || p.includes("접대") || p.includes("咖啡") || p.includes("招待")
  ) {
    debitAccount = "接待交際費";
    creditAccount = "現金";
    if (lang === 'ja') explanation = "取引先との打合せ・接待費として記帳しました。同席者や目的をメモしておくと安心です。";
  } else if (
    p.includes("家賃") || p.includes("オフィス") || p.includes("事務所") || p.includes("賃料") ||
    p.includes("rent") || p.includes("office") || p.includes("임차료") || p.includes("월세") || p.includes("房租")
  ) {
    debitAccount = "地代家賃";
    creditAccount = "普通預金";
    if (lang === 'ja') explanation = "地代家賃として記帳しました。自宅兼オフィスの場合は決算時に家事按分を適用できます。";
  } else if (
    p.includes("電気") || p.includes("水道") || p.includes("ガス") || p.includes("光熱") ||
    p.includes("electricity") || p.includes("utilities") || p.includes("수도") || p.includes("전기") || p.includes("水电")
  ) {
    debitAccount = "水道光熱費";
    creditAccount = "普通預金";
    if (lang === 'ja') explanation = "水道光熱費として記帳しました。事業使用割合に応じて家事按分が可能です。";
  } else if (
    p.includes("スマホ") || p.includes("携帯") || p.includes("ネット") || p.includes("wi-fi") || p.includes("通信") || p.includes("プロバイダ") || p.includes("サーバー") ||
    p.includes("server") || p.includes("cloud") || p.includes("internet") || p.includes("서버") || p.includes("통신") || p.includes("服务器") || p.includes("云")
  ) {
    debitAccount = "通信費";
    creditAccount = "普通預金";
    if (lang === 'ja') explanation = "通信費として記帳しました。仕事で使用する割合分を経費計上できます。";
  } else if (
    p.includes("ペン") || p.includes("ノート") || p.includes("文房具") || p.includes("コピー紙") || p.includes("事務用品") || p.includes("文具") ||
    p.includes("stationery") || p.includes("notebook") || p.includes("문구") || p.includes("文具") || p.includes("办公用品")
  ) {
    debitAccount = "事務用品費";
    creditAccount = "現金";
    if (lang === 'ja') explanation = "事務用品・文房具購入費用として記帳しました。";
  } else if (
    p.includes("生活費") || p.includes("プライベート") || p.includes("自分") || p.includes("財布") ||
    p.includes("personal") || p.includes("생활비") || p.includes("个人")
  ) {
    debitAccount = "事業主貸";
    creditAccount = "普通預金";
    if (lang === 'ja') explanation = "事業用口座から個人の生活費へ引き出した取引（事業主貸）として記帳しました。";
  }

  return {
    date: extractedDate,
    debitAccount,
    creditAccount,
    amount: amount > 0 ? amount : 5000,
    description: description || (lang === 'en' ? 'Journal Entry' : lang === 'ko' ? '거래 분개' : lang === 'zh' ? '交易分录' : '取引仕訳'),
    explanation
  };
}

// Fallback file journal parser
function fallbackParseFileJournal(fileName: string, textData: string | undefined, todayStr: string, lang: SupportedLanguage = 'ja') {
  const entries: any[] = [];
  const defaultExplanation =
    lang === 'en'
      ? 'Extracted draft entry from uploaded document.'
      : lang === 'ko'
        ? '업로드된 서류에서 추출한 분개 후보입니다.'
        : lang === 'zh'
          ? '从上传凭证中自动提取的分录草稿。'
          : 'ファイル内容から抽出した仕訳です。';

  if (textData) {
    const lines = textData.split('\n').filter(l => l.trim().length > 0);
    lines.forEach((line, idx) => {
      if (idx === 0 && (line.includes("日付") || line.includes("金額") || line.includes("Date") || line.includes("Amount"))) return;

      const tokens = line.split(/[,;\t]/).map(t => t.trim().replace(/[¥￥"']/g, ''));
      let lineAmount = 0;
      let lineDate = todayStr;
      let lineDesc = "";

      tokens.forEach(token => {
        if (token.match(/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/)) {
          const [y, m, d] = token.split(/[-/.]/);
          lineDate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
        } else {
          const num = parseInt(token.replace(/,/g, ''), 10);
          if (!isNaN(num) && num > 0 && num < 100000000 && num !== 2024 && num !== 2025 && num !== 2026 && num !== 2027) {
            if (num > lineAmount) {
              lineAmount = num;
            }
          } else if (token.length > 1 && isNaN(Number(token))) {
            if (!lineDesc) lineDesc = token;
          }
        }
      });

      if (lineAmount > 0) {
        const isRev = line.includes("売上") || line.includes("入金") || line.includes("報酬") || /sales|revenue|invoice/i.test(line);
        entries.push({
          date: lineDate,
          debitAccount: isRev ? "普通預金" : "消耗品費",
          creditAccount: isRev ? "売上" : "現金",
          amount: lineAmount,
          description: lineDesc || line.slice(0, 30).trim() || `Row ${idx + 1}`,
          explanation: defaultExplanation
        });
      }
    });
  }

  // Fallback if no entries found from lines
  if (entries.length === 0) {
    const numbersInName = (fileName + ' ' + (textData || '')).match(/\d+/g);
    let extractedAmount = 0;
    if (numbersInName) {
      const candidates = numbersInName.map(n => parseInt(n, 10)).filter(n => n >= 50 && n <= 5000000 && n !== 2024 && n !== 2025 && n !== 2026 && n !== 2027);
      if (candidates.length > 0) {
        extractedAmount = candidates[0];
      }
    }

    entries.push({
      date: todayStr,
      debitAccount: "消耗品費",
      creditAccount: "事業主借",
      amount: extractedAmount,
      description: `${fileName.replace(/\.[^/.]+$/, "")}`,
      explanation: defaultExplanation
    });
  }

  return entries;
}

// Helper to call Gemini with resilient model fallback
async function callGeminiWithFallback(ai: GoogleGenAI, contents: any, systemInstruction: string, responseSchema: any) {
  const modelsToTry = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-helium", "gemini-3.1-flash-lite"];
  let lastError: any = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema,
        }
      });
      if (response.text) {
        return response.text;
      }
    } catch (err: any) {
      console.warn(`Model ${model} failed, attempting fallback... Error:`, err.message);
      lastError = err;
    }
  }
  throw lastError || new Error("Gemini APIでの生成に失敗しました。");
}

// Endpoint for AI bookkeeping suggestion
app.post("/api/suggest-journal", async (req, res) => {
  const { prompt, currentDate, language } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "テキストを入力してください" });
  }

  const todayStr = currentDate || new Date().toISOString().split('T')[0];
  const lang = normalizeLanguage(language);
  const reservation = reserveAiQuota(req, res, lang);
  if (!reservation) return;

  try {
    const ai = getAiClient();
    const systemInstruction = `
あなたはお金の知識が豊富な個人事業主向けのプロ税理士・会計アシスタントです。
ユーザーから提供された日常言語の記述（取引内容・メモ）から、最も適した「複式簿記の仕訳」を正確に1件作成しJSONで返却してください。

【厳格な抽出・仕訳作成ルール】
1. 金額(amount)の抽出:
   - 日付（例: 2026年、6月18日、2026/06/18）に含まれる数字（2026, 6, 18など）を金額として抽出しないでください！
   - 取引における【実際の決済金額・取引金額】（例: 350円、12,000円、450,000円など）を正確な数値として抜き出してください。
2. 日付(date)の抽出:
   - テキスト内に記載されている日付（例: 2026/06/18 -> 2026-06-18）を抽出してください。日付が記載されていない場合のみ本日の日付「${todayStr}」にしてください。
3. 勘定科目の選定:
   - 借方(debitAccount)と貸方(creditAccount)は、必ず以下のリストから最も適切なものを厳密に選んでください:
   VALID_ACCOUNTS: [${VALID_ACCOUNTS.join(", ")}]
4. 出力言語ルール:
   - ${getLanguageOutputInstruction(lang)}
5. 摘要(description):
   - 取引先、具体品名、用途が明確にわかる簡潔な表現にしてください。
6. 解説(explanation):
   - 勘定科目の選定理由や経費処理のアドバイスを1〜2文で丁寧に記載してください。
`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        date: { type: Type.STRING },
        debitAccount: { type: Type.STRING },
        creditAccount: { type: Type.STRING },
        amount: { type: Type.NUMBER },
        description: { type: Type.STRING },
        explanation: { type: Type.STRING }
      },
      required: ["date", "debitAccount", "creditAccount", "amount", "description", "explanation"]
    };

    const textOutput = await callGeminiWithFallback(ai, `取引テキスト: "${prompt}"`, systemInstruction, schema);
    const journal = JSON.parse(textOutput.trim());
    if (!VALID_ACCOUNTS.includes(journal.debitAccount)) journal.debitAccount = "雑費";
    if (!VALID_ACCOUNTS.includes(journal.creditAccount)) journal.creditAccount = "事業主借";

    return res.json({
      success: true,
      journal,
      quota: getAiQuotaStatus(reservation.clientId, reservation.ip),
    });

  } catch (error: any) {
    refundAiQuota(reservation);
    console.warn("AI suggest Gemini call failed, using rule fallback:", error.message);
    const journal = fallbackSuggestJournal(prompt, todayStr, lang);
    return res.json({
      success: true,
      journal,
      fallback: true,
      quota: getAiQuotaStatus(reservation.clientId, reservation.ip),
    });
  }
});

// Endpoint for PDF / Image / Excel Document Journal Extraction
app.post("/api/parse-file-journal", async (req, res) => {
  const { fileData, fileName, mimeType, textData, currentDate, language } = req.body;
  if (!fileData && !textData) {
    return res.status(400).json({ error: "ファイルデータまたは解析用テキストが見つかりません。" });
  }

  const todayStr = currentDate || new Date().toISOString().split('T')[0];
  const lang = normalizeLanguage(language);
  const reservation = reserveAiQuota(req, res, lang);
  if (!reservation) return;

  try {
    const ai = getAiClient();
    const systemInstruction = `
あなたはお金の知識が豊富な個人事業主・フリーランス向けの確定申告専門AI税理士です。
アップロードされた画像・PDF書類・またはExcelデータ「${fileName || '添付書類'}」の「1ページ目・全体」を隅々まで高精度に読み取り、そこに書かれている取引金額、合計請求額、領収金額、消費税額（10% / 8%）、日付、発行先/店名を正確に抽出して、複式簿記の仕訳リスト(entries)を作成してください。

【数値・金額・消費税の読み取り厳格ルール】
1. 領収書・レシート・請求書・Excel明細から、【実際の合計金額（税込支払額または合計金額）】を絶対に読み落とさずに抽出してください。
   - 「10%」「8%」「2026年」「6月」などのパーセント数値や年号・日付数値を取引金額として誤検知しないでください。
2. 書類に「消費税額」「内消費税」などの記載がある場合、摘要(description)の末尾に内消費税額を付記してください。
3. レシート1枚・請求書1通につき合計金額ベースの仕訳を1件作成してください（個別内訳品目と合計金額を二重カウントしないでください）。
4. 日付は書類に印字された日付（例: 2026年3月15日, R8.3.15 -> 2026-03-15）を正しく読み取ってください。不明な場合は「${todayStr}」にしてください。
5. 勘定科目は必ずリスト内から一言一句一致するものを選んでください:
VALID_ACCOUNTS: [${VALID_ACCOUNTS.join(", ")}]
6. 出力言語ルール:
   - ${getLanguageOutputInstruction(lang)}
7. 摘要(description)には店名・取引先および購入品目を分かりやすく明記してください。
`;

    const contents: any[] = [];
    if (fileData && mimeType) {
      contents.push({
        inlineData: {
          mimeType: mimeType,
          data: fileData
        }
      });
      contents.push(`ファイル名: ${fileName || 'document.pdf'}\nこの書類（画像またはPDF）の1ページ目・全体を隅々まで詳細に解析し、記載されている【実際の合計金額】・【正確な日付】・【発行元/取引先】・【内容】を正確に読み取って仕訳リストを出力してください。`);
    } else if (textData) {
      contents.push(`ファイル名: ${fileName || 'data.xlsx'}\n以下はExcel/CSVデータ内容です:\n\n${textData}\n\n記載された明細から実際の金額・取引内容を読み取り、仕訳リストを出力してください。`);
    }

    const schema = {
      type: Type.OBJECT,
      properties: {
        entries: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING },
              debitAccount: { type: Type.STRING },
              creditAccount: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              description: { type: Type.STRING },
              explanation: { type: Type.STRING }
            },
            required: ["date", "debitAccount", "creditAccount", "amount", "description", "explanation"]
          }
        }
      },
      required: ["entries"]
    };

    const textOutput = await callGeminiWithFallback(ai, contents, systemInstruction, schema);
    const parsed = JSON.parse(textOutput.trim());
    const rawEntries = parsed.entries || [];

    const sanitizedEntries = rawEntries.map((item: any) => ({
      date: item.date || todayStr,
      debitAccount: VALID_ACCOUNTS.includes(item.debitAccount) ? item.debitAccount : "雑費",
      creditAccount: VALID_ACCOUNTS.includes(item.creditAccount) ? item.creditAccount : "事業主借",
      amount: typeof item.amount === 'number' && item.amount >= 0 ? item.amount : 0,
      description: item.description || "書類読み取り取引",
      explanation: item.explanation || "ファイルから自動抽出された仕訳項目です。"
    }));

    return res.json({
      success: true,
      entries: sanitizedEntries,
      quota: getAiQuotaStatus(reservation.clientId, reservation.ip),
    });

  } catch (error: any) {
    refundAiQuota(reservation);
    console.warn("File parse Gemini call failed, using rule fallback:", error.message);
    const fallbackEntries = fallbackParseFileJournal(fileName || 'document', textData, todayStr, lang);
    return res.json({
      success: true,
      entries: fallbackEntries,
      fallback: true,
      quota: getAiQuotaStatus(reservation.clientId, reservation.ip),
    });
  }
});

// [変更箇所] お問い合わせ送信用の自前API（バリデーション・ハニーポット・レート制限付き）
const contactRateLimitMap = new Map<string, number[]>();
const ALLOWED_CONTACT_CATEGORIES = new Set(["bug", "request", "other"]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

app.post("/api/contact", async (req, res) => {
  const { name, email, category, message, website } = req.body || {};

  // スパム対策: ハニーポットフィールドが入力されていた場合はボット判定として静かに受付扱いにして破棄
  if (typeof website === "string" && website.trim().length > 0) {
    return res.status(200).json({
      success: true,
      referenceId: `INQ-${Date.now().toString(36).toUpperCase()}`,
    });
  }

  // シンプルなレート制限（同一IPから10分間に最大5件）
  const clientIp = getClientIp(req);
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const recentTimestamps = (contactRateLimitMap.get(clientIp) || []).filter((t) => now - t < windowMs);
  if (recentTimestamps.length >= 5) {
    return res.status(429).json({
      success: false,
      error: "短時間に送信が集中しています。しばらく時間をおいて再度お試しください。",
    });
  }

  const trimmedName = typeof name === "string" ? name.trim().slice(0, 100) : "";
  const trimmedEmail = typeof email === "string" ? email.trim() : "";
  const trimmedCategory = typeof category === "string" ? category.trim() : "";
  const trimmedMessage = typeof message === "string" ? message.trim() : "";

  if (!trimmedEmail || trimmedEmail.length > 254 || !EMAIL_PATTERN.test(trimmedEmail)) {
    return res.status(400).json({
      success: false,
      error: "有効なメールアドレスを入力してください。",
    });
  }

  if (!ALLOWED_CONTACT_CATEGORIES.has(trimmedCategory)) {
    return res.status(400).json({
      success: false,
      error: "お問い合わせの種類を選択してください。",
    });
  }

  if (!trimmedMessage || trimmedMessage.length < 5) {
    return res.status(400).json({
      success: false,
      error: "お問い合わせ内容を5文字以上で入力してください。",
    });
  }

  if (trimmedMessage.length > 3000) {
    return res.status(400).json({
      success: false,
      error: "お問い合わせ内容は3,000文字以内で入力してください。",
    });
  }

  recentTimestamps.push(now);
  contactRateLimitMap.set(clientIp, recentTimestamps);

  const referenceId = `INQ-${Date.now().toString(36).toUpperCase()}`;
  const receivedAt = new Date().toISOString();
  const inquiryRecord = {
    referenceId,
    name: trimmedName,
    email: trimmedEmail,
    category: trimmedCategory,
    message: trimmedMessage,
    receivedAt,
  };

  // 1) Persist inquiry to durable local JSONL log so submissions are never silently lost
  try {
    const logPath = process.env.CONTACT_LOG_PATH || path.join(process.cwd(), ".data", "inquiries.jsonl");
    await fs.promises.mkdir(path.dirname(logPath), { recursive: true });
    await fs.promises.appendFile(logPath, `${JSON.stringify(inquiryRecord)}\n`, "utf8");
  } catch (persistErr) {
    console.error("[Contact Persistence Error]", persistErr);
  }

  // 2) Optional webhook forwarding (e.g. Slack / Discord / Zapier / Make)
  const webhookUrl = (process.env.CONTACT_WEBHOOK_URL || "").trim();
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `[KAKUTEI お問い合わせ ${referenceId}] (${trimmedCategory}) ${trimmedName || "匿名"} <${trimmedEmail}>\n${trimmedMessage}`,
          ...inquiryRecord,
        }),
      });
    } catch (webhookErr) {
      console.error("[Contact Webhook Error]", webhookErr);
    }
  }

  // 3) Optional email forwarding via Resend API when configured
  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
  const contactToEmail = (process.env.CONTACT_TO_EMAIL || "").trim();
  const contactFromEmail = (process.env.CONTACT_FROM_EMAIL || "KAKUTEI Support <onboarding@resend.dev>").trim();
  if (resendApiKey && contactToEmail) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: contactFromEmail,
          to: [contactToEmail],
          reply_to: trimmedEmail,
          subject: `[KAKUTEI ${referenceId}] お問い合わせ (${trimmedCategory})`,
          text: `受付番号: ${referenceId}\n受信日時: ${receivedAt}\nお名前: ${trimmedName || "未入力"}\nメール: ${trimmedEmail}\n種類: ${trimmedCategory}\n\n${trimmedMessage}`,
        }),
      });
    } catch (mailErr) {
      console.error("[Contact Email Forward Error]", mailErr);
    }
  }

  console.info("[Contact Submission Saved]", {
    referenceId,
    category: trimmedCategory,
    hasName: Boolean(trimmedName),
    messageLength: trimmedMessage.length,
    receivedAt,
  });

  return res.status(200).json({
    success: true,
    referenceId,
  });
});

async function start() {
  // Vite integration in Express
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve production static assets
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

start();
