import React from 'react';

interface KakuteiLogoProps {
  className?: string;
  mode?: 'mark' | 'horizontal';
  variant?: 'a' | 'b' | 'c';
}

/**
 * KAKUTEI 公式ブランドロゴ（ライト／ダーク全5色テーマ自動対応）
 * - mode="horizontal": ヘッダー用の横組みロゴ（マーク＋KAKUTEI）
 * - mode="mark": 正方形の K マーク単体
 */
export const KakuteiLogo: React.FC<KakuteiLogoProps> = ({
  className,
  mode = 'mark',
}) => {
  if (mode === 'horizontal') {
    return (
      <img
        src="/logo-horizontal.png"
        alt="KAKUTEI"
        className={`${className || 'h-6 sm:h-7 w-auto'} object-contain select-none shrink-0 dark:invert dark:brightness-110`}
        draggable={false}
      />
    );
  }

  return (
    <img
      src="/logo-mark.png"
      alt="KAKUTEI"
      className={`${className || 'w-8 h-8'} object-contain select-none shrink-0 dark:invert dark:brightness-110`}
      draggable={false}
    />
  );
};
