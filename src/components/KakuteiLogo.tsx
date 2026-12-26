import React from 'react';

interface KakuteiLogoProps {
  className?: string;
  mode?: 'mark' | 'horizontal';
  variant?: 'a' | 'b' | 'c';
}

/**
 * KAKUTEI 公式ベクター SVG ロゴ（全5色テーマ・ダークモード自動追従）
 * - ライト系テーマ：濃い文字色（--app-text）＋グレー差し色（--app-text-muted）
 * - ダークモード：自動反転で純白（--app-text）＋シルバーグレー（--app-text-muted）
 */
export const KakuteiLogo: React.FC<KakuteiLogoProps> = ({
  className,
  mode = 'mark',
}) => {
  const markSvg = (sizeClass: string) => (
    <svg
      viewBox="0 0 44 42"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${sizeClass} shrink-0 select-none`}
      aria-hidden="true"
    >
      {/* 端正な角丸フレーム */}
      <rect
        x="2"
        y="2"
        width="40"
        height="38"
        rx="6.8"
        stroke="currentColor"
        strokeWidth="2.1"
      />
      {/* K 縦棒 */}
      <path
        d="M15.4 10.6V31.4"
        stroke="currentColor"
        strokeWidth="3.7"
        strokeLinecap="round"
      />
      {/* K 右上斜め */}
      <path
        d="M15.8 21.3L28.8 10.9"
        stroke="currentColor"
        strokeWidth="3.7"
        strokeLinecap="round"
      />
      {/* K 右下アクセント脚（オリジナル同様のフラットな上端カット＋丸みのある下端） */}
      <path
        d="M23.1 20.6L25.9 18.4L32.1 29.1C32.6 30.0 32.3 31.1 31.4 31.6C30.5 32.1 29.4 31.8 28.9 30.9L23.1 20.6Z"
        fill="var(--app-text-muted)"
      />
    </svg>
  );

  if (mode === 'horizontal') {
    return (
      <span
        className={`inline-flex items-center gap-2 sm:gap-2.5 text-[var(--app-text)] select-none shrink-0 ${className || ''}`}
      >
        {markSvg('w-[27px] h-[26px] sm:w-[30px] sm:h-[29px]')}
        <span className="text-[16px] sm:text-[18px] font-bold tracking-[0.14em] leading-none">
          KA
          <span className="text-[var(--app-text-muted)]">K</span>
          UTEI
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center justify-center text-[var(--app-text)] shrink-0 ${className || 'w-8 h-8'}`}>
      {markSvg('w-full h-full')}
    </span>
  );
};
