import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Send,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Mail,
} from 'lucide-react';
import { playFeedback } from '../utils/soundEngine';

// [変更箇所] お問い合わせ専用フルスクリーンシート（100dvh・キーボード表示対策・送信時バリデーション・ハニーポット付き）

interface ContactSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

type ContactCategory = 'bug' | 'request' | 'other';

interface FieldErrors {
  email?: string;
  category?: string;
  message?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const ContactSheet: React.FC<ContactSheetProps> = ({ isOpen, onClose }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<ContactCategory>('bug');
  const [message, setMessage] = useState('');
  // スパム対策ハニーポット隠しフィールド
  const [honeypot, setHoneypot] = useState('');

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRefId, setSubmittedRefId] = useState<string | null>(null);

  // キーボード表示時にも入力欄や固定送信ボタンが隠れないよう visualViewport の高さを追従
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const formBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const syncHeight = () => {
      if (window.visualViewport) {
        setViewportHeight(window.visualViewport.height);
      }
    };
    syncHeight();
    window.visualViewport?.addEventListener('resize', syncHeight);
    window.visualViewport?.addEventListener('scroll', syncHeight);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        playFeedback('sheetClose');
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.visualViewport?.removeEventListener('resize', syncHeight);
      window.visualViewport?.removeEventListener('scroll', syncHeight);
      window.removeEventListener('keydown', handleKeyDown);
      setViewportHeight(null);
    };
  }, [isOpen, onClose, isSubmitting]);

  const handleClose = () => {
    if (isSubmitting) return;
    playFeedback('sheetClose');
    onClose();
  };

  // フォーカス時に入力欄がキーボード裏に隠れないようスムーズに中央へスクロール
  const handleInputFocus = (e: React.FocusEvent<HTMLElement>) => {
    setTimeout(() => {
      e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
  };

  // 送信時バリデーション（リアルタイムではなく送信時に検証）
  const validateOnSubmit = (): FieldErrors => {
    const nextErrors: FieldErrors = {};
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'メールアドレスを入力してください。';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = '正しいメールアドレスの形式で入力してください。';
    }

    if (!category) {
      nextErrors.category = 'お問い合わせの種類を選択してください。';
    }

    if (!trimmedMessage) {
      nextErrors.message = 'お問い合わせ内容を入力してください。';
    } else if (trimmedMessage.length < 5) {
      nextErrors.message = 'お問い合わせ内容は5文字以上で入力してください。';
    } else if (trimmedMessage.length > 3000) {
      nextErrors.message = 'お問い合わせ内容は3,000文字以内で入力してください。';
    }

    return nextErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setSubmitError(null);
    const validationErrors = validateOnSubmit();
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      playFeedback('error');
      return;
    }

    setIsSubmitting(true);
    playFeedback('tap');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          category,
          message: message.trim(),
          website: honeypot,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || '送信に失敗しました。時間をおいて再度お試しください。');
      }

      playFeedback('success');
      setSubmittedRefId(data.referenceId || 'INQ-OK');
      setErrors({});
      setSubmitError(null);
    } catch (err: unknown) {
      // 失敗時はエラーメッセージ＋エラー音＋入力内容は保持
      playFeedback('error');
      const errMsg =
        err instanceof Error
          ? err.message
          : '通信エラーが発生しました。入力内容は保持されていますので再度お試しください。';
      setSubmitError(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    playFeedback('sheetClose');
    setName('');
    setEmail('');
    setCategory('bug');
    setMessage('');
    setHoneypot('');
    setErrors({});
    setSubmitError(null);
    setSubmittedRefId(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
          className="fixed inset-x-0 top-0 z-[55] h-[100dvh] flex flex-col app-canvas overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="お問い合わせ"
        >
          {/* ヘッダー（高さ56px + セーフエリア対応） */}
          <header className="sticky top-0 z-20 pt-safe app-header-glass border-b shrink-0">
            <div className="max-w-2xl mx-auto h-[56px] px-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                <h2 className="text-base font-bold tracking-tight text-[var(--app-text)] truncate">
                  お問い合わせ
                </h2>
              </div>
              <button
                type="button"
                onClick={submittedRefId ? handleResetAndClose : handleClose}
                disabled={isSubmitting}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer disabled:opacity-40"
                aria-label="お問い合わせを閉じる"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </header>

          {submittedRefId ? (
            /* 送信完了画面 */
            <div className="flex-1 flex flex-col justify-between max-w-2xl w-full mx-auto px-4 py-8">
              <div className="my-auto text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--app-sage)]/15 flex items-center justify-center">
                  <CheckCircle className="w-9 h-9 text-[var(--app-sage)]" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-[var(--app-text)]">
                    お問い合わせを受け付けました
                  </h3>
                  <p className="text-base text-[var(--app-text-secondary)] leading-relaxed max-w-md mx-auto">
                    ご連絡ありがとうございます。内容を確認のうえ、入力いただいたメールアドレス宛にご返信いたします。
                  </p>
                  <p className="text-sm font-mono tabular-nums text-[var(--app-text-muted)] pt-1">
                    受付番号: {submittedRefId}
                  </p>
                </div>
              </div>

              <div className="pt-4 pb-safe">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="w-full min-h-[48px] rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] font-semibold text-base tap-scale cursor-pointer"
                >
                  アプリに戻る
                </button>
              </div>
            </div>
          ) : (
            /* フォーム本体（キーボード表示時も送信ボタンを下部固定） */
            <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
              <div
                ref={formBodyRef}
                className="flex-1 overflow-y-auto px-4 py-6 max-w-2xl w-full mx-auto space-y-5"
              >
                <p className="text-base text-[var(--app-text-secondary)] leading-relaxed">
                  不具合のご報告や機能のご要望など、お気軽にお送りください。
                </p>

                {/* 送信エラー通知 */}
                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--app-clay)]/40 bg-[var(--app-clay)]/10 p-4 flex items-start gap-2.5 text-sm text-[var(--app-clay)] font-medium"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* スパム対策ハニーポット（人間・スクリーンリーダーには非表示） */}
                <div
                  aria-hidden="true"
                  className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
                >
                  <label htmlFor="contact-website-hp">ウェブサイト（入力不要）</label>
                  <input
                    id="contact-website-hp"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                {/* お名前（任意） */}
                <div className="space-y-2">
                  <label
                    htmlFor="contact-name"
                    className="block text-sm font-semibold text-[var(--app-text)]"
                  >
                    お名前 <span className="text-xs font-normal text-[var(--app-text-muted)]">（任意）</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    inputMode="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onFocus={handleInputFocus}
                    placeholder="例：山田 太郎"
                    className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-text)] placeholder:text-[var(--app-text-muted)] focus:outline-none focus:border-[var(--app-accent)]"
                  />
                </div>

                {/* メールアドレス（必須） */}
                <div className="space-y-2">
                  <label
                    htmlFor="contact-email"
                    className="block text-sm font-semibold text-[var(--app-text)]"
                  >
                    メールアドレス <span className="text-xs font-semibold text-[var(--app-clay)]">必須</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={handleInputFocus}
                    placeholder="example@email.com"
                    aria-invalid={Boolean(errors.email)}
                    className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-[var(--app-surface)] text-[var(--app-text)] placeholder:text-[var(--app-text-muted)] focus:outline-none ${
                      errors.email
                        ? 'border-[var(--app-clay)]'
                        : 'border-[var(--app-border-strong)] focus:border-[var(--app-accent)]'
                    }`}
                  />
                  {errors.email && (
                    <p role="alert" className="text-sm font-medium text-[var(--app-clay)]">
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* 種類（セレクト） */}
                <div className="space-y-2">
                  <label
                    htmlFor="contact-category"
                    className="block text-sm font-semibold text-[var(--app-text)]"
                  >
                    お問い合わせの種類 <span className="text-xs font-semibold text-[var(--app-clay)]">必須</span>
                  </label>
                  <select
                    id="contact-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ContactCategory)}
                    onFocus={handleInputFocus}
                    aria-invalid={Boolean(errors.category)}
                    className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                  >
                    <option value="bug">不具合の報告</option>
                    <option value="request">機能のご要望</option>
                    <option value="other">その他のお問い合わせ</option>
                  </select>
                  {errors.category && (
                    <p role="alert" className="text-sm font-medium text-[var(--app-clay)]">
                      {errors.category}
                    </p>
                  )}
                </div>

                {/* 内容（必須） */}
                <div className="space-y-2 pb-4">
                  <label
                    htmlFor="contact-message"
                    className="block text-sm font-semibold text-[var(--app-text)]"
                  >
                    お問い合わせ内容 <span className="text-xs font-semibold text-[var(--app-clay)]">必須</span>
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onFocus={handleInputFocus}
                    placeholder="発生した状況やご要望をできるだけ詳しくご記入ください。"
                    aria-invalid={Boolean(errors.message)}
                    className={`w-full px-4 py-3 text-base rounded-xl border bg-[var(--app-surface)] text-[var(--app-text)] placeholder:text-[var(--app-text-muted)] focus:outline-none leading-relaxed resize-y min-h-[140px] ${
                      errors.message
                        ? 'border-[var(--app-clay)]'
                        : 'border-[var(--app-border-strong)] focus:border-[var(--app-accent)]'
                    }`}
                  />
                  {errors.message && (
                    <p role="alert" className="text-sm font-medium text-[var(--app-clay)]">
                      {errors.message}
                    </p>
                  )}
                </div>
              </div>

              {/* 画面下部固定の送信ボタン */}
              <div className="shrink-0 border-t border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-3 pb-safe">
                <div className="max-w-2xl mx-auto">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-semibold text-base flex items-center justify-center gap-2 tap-scale cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>送信中...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        <span>送信する</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
