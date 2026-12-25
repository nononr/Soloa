import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Send, CheckCircle, AlertCircle, RefreshCw, Mail } from 'lucide-react';
import { playFeedback } from '../utils/soundEngine';
import { apiUrl, SUPPORT_EMAIL } from '../utils/api';
import { useI18n } from '../i18n/translations';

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
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<ContactCategory>('bug');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRefId, setSubmittedRefId] = useState<string | null>(null);

  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const formBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const syncHeight = () => {
      if (window.visualViewport) setViewportHeight(window.visualViewport.height);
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

  const handleInputFocus = (e: React.FocusEvent<HTMLElement>) => {
    setTimeout(() => {
      e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
  };

  const validateOnSubmit = (): FieldErrors => {
    const nextErrors: FieldErrors = {};
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedEmail) nextErrors.email = t.contactErrEmailReq;
    else if (!EMAIL_REGEX.test(trimmedEmail)) nextErrors.email = t.contactErrEmailInvalid;

    if (!category) nextErrors.category = t.contactErrCatReq;

    if (!trimmedMessage) nextErrors.message = t.contactErrMsgReq;
    else if (trimmedMessage.length < 5) nextErrors.message = t.contactErrMsgShort;
    else if (trimmedMessage.length > 3000) nextErrors.message = t.contactErrMsgLong;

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
      const res = await fetch(apiUrl('/api/contact'), {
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
        throw new Error(data.error || t.contactErrGeneric);
      }

      playFeedback('success');
      setSubmittedRefId(data.referenceId || 'INQ-OK');
      setErrors({});
      setSubmitError(null);
    } catch (err: unknown) {
      playFeedback('error');
      setSubmitError(err instanceof Error ? err.message : t.contactErrGeneric);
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
          aria-label={t.contactHeader}
        >
          <header className="sticky top-0 z-20 pt-safe app-header-glass border-b shrink-0">
            <div className="max-w-2xl mx-auto h-[56px] px-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-5 h-5 text-[var(--app-text-secondary)] shrink-0" />
                <h2 className="text-base font-bold tracking-tight text-[var(--app-text)] truncate">
                  {t.contactHeader}
                </h2>
              </div>
              <button
                type="button"
                onClick={submittedRefId ? handleResetAndClose : handleClose}
                disabled={isSubmitting}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-muted)] tap-scale cursor-pointer disabled:opacity-40"
                aria-label={t.cancelBtn}
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </header>

          {submittedRefId ? (
            <div className="flex-1 flex flex-col justify-between max-w-2xl w-full mx-auto px-4 py-8">
              <div className="my-auto text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--app-sage)]/15 flex items-center justify-center">
                  <CheckCircle className="w-9 h-9 text-[var(--app-sage)]" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-[var(--app-text)]">{t.contactDoneTitle}</h3>
                  <p className="text-base text-[var(--app-text-secondary)] leading-relaxed max-w-md mx-auto">
                    {t.contactDoneDesc}
                  </p>
                  <p className="text-sm font-mono tabular-nums text-[var(--app-text-muted)] pt-1">
                    {t.contactRefLabel}: {submittedRefId}
                  </p>
                </div>
              </div>

              <div className="pt-4 pb-safe">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="w-full min-h-[48px] rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] font-semibold text-base tap-scale cursor-pointer"
                >
                  {t.contactBackBtn}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
              <div ref={formBodyRef} className="flex-1 overflow-y-auto px-4 py-6 max-w-2xl w-full mx-auto space-y-5">
                <p className="text-base text-[var(--app-text-secondary)] leading-relaxed">{t.contactIntro}</p>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--app-clay)]/40 bg-[var(--app-clay)]/10 p-4 flex items-start gap-2.5 text-sm text-[var(--app-clay)] font-medium"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
                >
                  <label htmlFor="contact-website-hp">Website</label>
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

                <div className="space-y-2">
                  <label htmlFor="contact-name" className="block text-sm font-semibold text-[var(--app-text)]">
                    {t.contactNameLabel}{' '}
                    <span className="text-xs font-normal text-[var(--app-text-muted)]">{t.contactOptional}</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    inputMode="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onFocus={handleInputFocus}
                    placeholder={t.contactNamePlaceholder}
                    className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-text)] placeholder:text-[var(--app-text-muted)] focus:outline-none focus:border-[var(--app-accent)]"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="contact-email" className="block text-sm font-semibold text-[var(--app-text)]">
                    {t.contactEmailLabel}{' '}
                    <span className="text-xs font-semibold text-[var(--app-clay)]">{t.contactRequired}</span>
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
                      errors.email ? 'border-[var(--app-clay)]' : 'border-[var(--app-border-strong)] focus:border-[var(--app-accent)]'
                    }`}
                  />
                  {errors.email && (
                    <p role="alert" className="text-sm font-medium text-[var(--app-clay)]">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="contact-category" className="block text-sm font-semibold text-[var(--app-text)]">
                    {t.contactCategoryLabel}{' '}
                    <span className="text-xs font-semibold text-[var(--app-clay)]">{t.contactRequired}</span>
                  </label>
                  <select
                    id="contact-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ContactCategory)}
                    onFocus={handleInputFocus}
                    aria-invalid={Boolean(errors.category)}
                    className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                  >
                    <option value="bug">{t.contactCatBug}</option>
                    <option value="request">{t.contactCatRequest}</option>
                    <option value="other">{t.contactCatOther}</option>
                  </select>
                  {errors.category && (
                    <p role="alert" className="text-sm font-medium text-[var(--app-clay)]">
                      {errors.category}
                    </p>
                  )}
                </div>

                <div className="space-y-2 pb-4">
                  <label htmlFor="contact-message" className="block text-sm font-semibold text-[var(--app-text)]">
                    {t.contactMessageLabel}{' '}
                    <span className="text-xs font-semibold text-[var(--app-clay)]">{t.contactRequired}</span>
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onFocus={handleInputFocus}
                    placeholder={t.contactMessagePlaceholder}
                    aria-invalid={Boolean(errors.message)}
                    className={`w-full px-4 py-3 text-base rounded-xl border bg-[var(--app-surface)] text-[var(--app-text)] placeholder:text-[var(--app-text-muted)] focus:outline-none leading-relaxed resize-y min-h-[140px] ${
                      errors.message ? 'border-[var(--app-clay)]' : 'border-[var(--app-border-strong)] focus:border-[var(--app-accent)]'
                    }`}
                  />
                  {errors.message && (
                    <p role="alert" className="text-sm font-medium text-[var(--app-clay)]">
                      {errors.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="shrink-0 border-t border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-3 pb-safe">
                <div className="max-w-2xl mx-auto space-y-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[var(--app-accent)] hover:bg-[var(--app-accent-hover)] text-[var(--app-accent-text)] font-semibold text-base flex items-center justify-center gap-2 tap-scale cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>{t.contactSubmittingBtn}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        <span>{t.contactSubmitBtn}</span>
                      </>
                    )}
                  </button>
                  {SUPPORT_EMAIL && (
                    <a
                      href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('KAKUTEI お問い合わせ')}`}
                      className="w-full min-h-[36px] text-xs font-medium text-[var(--app-text-muted)] hover:text-[var(--app-text)] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{SUPPORT_EMAIL}</span>
                    </a>
                  )}
                </div>
              </div>
            </form>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
