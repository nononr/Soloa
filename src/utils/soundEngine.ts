import { UserSettings, DEFAULT_USER_SETTINGS } from '../types';

// [変更箇所] Web Audio API を使った効果音・触覚フィードバック（navigator.vibrate）エンジン
// 外部音声ファイル不要で動作し、モバイルブラウザの初回タップ後に AudioContext を resume します。

export type SoundEffectType =
  | 'tap'
  | 'success'
  | 'error'
  | 'sheetOpen'
  | 'sheetClose'
  | 'delete'
  | 'restore';

const SETTINGS_STORAGE_KEY = 'kakutei_user_settings_v1';
const LEGACY_SETTINGS_STORAGE_KEY = 'soloa_user_settings_v1';

let audioCtx: AudioContext | null = null;
let currentSettings: UserSettings = { ...DEFAULT_USER_SETTINGS };
let unlockAttached = false;

/** localStorage から設定を読み込み */
export function loadUserSettings(): UserSettings {
  try {
    const raw =
      localStorage.getItem(SETTINGS_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    const parsed = JSON.parse(raw);
    const merged: UserSettings = {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_USER_SETTINGS.soundEnabled,
      soundVolume:
        typeof parsed.soundVolume === 'number' && parsed.soundVolume >= 0 && parsed.soundVolume <= 1
          ? parsed.soundVolume
          : DEFAULT_USER_SETTINGS.soundVolume,
      vibrationEnabled:
        typeof parsed.vibrationEnabled === 'boolean' ? parsed.vibrationEnabled : DEFAULT_USER_SETTINGS.vibrationEnabled,
      theme:
        parsed.theme === 'greige' ||
        parsed.theme === 'cool-gray' ||
        parsed.theme === 'light' ||
        parsed.theme === 'muted-green' ||
        parsed.theme === 'dark'
          ? parsed.theme
          : DEFAULT_USER_SETTINGS.theme,
      language:
        parsed.language === 'ja' ||
        parsed.language === 'en' ||
        parsed.language === 'ko' ||
        parsed.language === 'zh'
          ? parsed.language
          : DEFAULT_USER_SETTINGS.language,
      showIncomeChart:
        typeof parsed.showIncomeChart === 'boolean'
          ? parsed.showIncomeChart
          : DEFAULT_USER_SETTINGS.showIncomeChart,
    };
    currentSettings = merged;
    return merged;
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

/** localStorage に設定を保存しエンジンに反映 */
export function saveUserSettings(settings: UserSettings): void {
  currentSettings = { ...settings };
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // プライベートモード等で保存不可でも動作継続
  }
}

/** AudioContext の遅延取得と resume */
function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** モバイルブラウザ向けに初回ユーザー操作で AudioContext を unlock/resume するリスナーを登録 */
export function initAudioUnlock(): () => void {
  if (typeof window === 'undefined' || unlockAttached) return () => {};
  unlockAttached = true;

  const unlock = () => {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });

  return () => {
    unlockAttached = false;
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('keydown', unlock);
  };
}

/** 端末対応時の触覚フィードバック（navigator.vibrate） */
function triggerHaptic(type: SoundEffectType): void {
  if (!currentSettings.vibrationEnabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;

  try {
    switch (type) {
      case 'tap':
        navigator.vibrate(10);
        break;
      case 'sheetOpen':
      case 'sheetClose':
        navigator.vibrate(8);
        break;
      case 'success':
        navigator.vibrate([12, 30, 16]);
        break;
      case 'error':
        navigator.vibrate([24, 30, 24]);
        break;
      case 'delete':
        navigator.vibrate(16);
        break;
      case 'restore':
        navigator.vibrate([10, 24, 14]);
        break;
    }
  } catch {
    // 非対応ブラウザでは無視
  }
}

/** 効果音＋触覚フィードバックの再生 */
export function playFeedback(type: SoundEffectType, overrideVolume?: number): void {
  triggerHaptic(type);

  if (!currentSettings.soundEnabled) return;
  const vol = Math.max(0, Math.min(1, overrideVolume ?? currentSettings.soundVolume));
  if (vol <= 0.001) return;

  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  try {
    if (type === 'tap') {
      // 短いクリック音（約65ms）
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.22, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    if (type === 'success') {
      // 明るく心地よい2音の短い上昇音
      const notes = [587.33, 880]; // D5 -> A5
      notes.forEach((freq, i) => {
        const start = now + i * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(vol * 0.24, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.15);
      });
      return;
    }

    if (type === 'error') {
      // 低めで柔らかい短い注意音
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.16);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.28, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    if (type === 'sheetOpen') {
      // 軽い上昇スライド音
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.16, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.10);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    if (type === 'sheetClose') {
      // 軽い下降スライド音
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.085);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.15, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.10);
      return;
    }

    if (type === 'delete') {
      // ゴミ箱移動・削除時の軽い下降音
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.22, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (type === 'restore') {
      // 復元時の軽い上昇音
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.22, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  } catch {
    // Web Audio API エラーはアプリ本体に影響させない
  }
}
