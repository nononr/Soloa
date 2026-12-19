import React from 'react';

interface KakuteiLogoProps {
  className?: string;
  variant?: 'a' | 'b' | 'c';
}

/**
 * KAKUTEI ブランドシンボル（テーマカラーに自動追従）
 * variant="c": 角印×帳簿めくり「K」モノグラム（採用案・デフォルト）
 * variant="a": チェックマーク融合「K」モノグラム
 * variant="b": 複式簿記の貸借2列で構成した「K」
 */
export const KakuteiLogo: React.FC<KakuteiLogoProps> = ({
  className = 'w-9 h-9',
  variant = 'c',
}) => {
  if (variant === 'a') {
    return (
      <div
        className={`${className} rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] flex items-center justify-center shrink-0 shadow-xs`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6">
          <path d="M10.5 8.5V27.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M10.5 18.2L14.8 22.3L25.5 10" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18.2 19.6L25.2 27.2" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="26.5" cy="18.2" r="2.2" fill="var(--app-sage)" />
        </svg>
      </div>
    );
  }

  if (variant === 'b') {
    return (
      <div
        className={`${className} rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] flex items-center justify-center shrink-0 shadow-xs`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6">
          <rect x="7" y="7" width="6.5" height="22" rx="2" fill="currentColor" />
          <path d="M16.5 7H24.5C26.7 7 28.5 8.8 28.5 11V11.5C28.5 14.8 25.8 17.2 22.5 17.2H16.5V7Z" fill="currentColor" />
          <path d="M16.5 18.8H22.5C25.8 18.8 28.5 21.2 28.5 24.5V25C28.5 27.2 26.7 29 24.5 29H16.5V18.8Z" fill="currentColor" />
        </svg>
      </div>
    );
  }

  // Default variant "c": Seal & Ledger Monogram (角印 × 帳簿めくり × K)
  return (
    <div
      className={`${className} rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-text)] flex items-center justify-center shrink-0 shadow-xs`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 36 36" fill="none" className="w-[26px] h-[26px]">
        {/* 角印フレーム + 右下の帳簿ページめくり */}
        <path
          d="M8.5 6.5H26.5C28.16 6.5 29.5 7.84 29.5 9.5V22.4L22.4 29.5H9.5C7.84 29.5 6.5 28.16 6.5 26.5V8.5C6.5 7.4 7.4 6.5 8.5 6.5Z"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* ページめくり折り返し */}
        <path
          d="M22.4 29.2V23.4C22.4 22.85 22.85 22.4 23.4 22.4H29.2"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* 幾何学 K モノグラム */}
        <path
          d="M12.2 10.5V25.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M23.5 10.5L13 19.2"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M16.4 16.6L22.6 24.2"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
