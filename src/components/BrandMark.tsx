import React, { useState } from 'react';
import monarchEmblemUrl from '../assets/images/monarch_brand_emblem_1796555208420.jpg';
import { ChessPieceSvg } from './ChessPieces';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showName?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-8 h-8 rounded-[9px]',
  md: 'w-9 h-9 rounded-[11px]',
  lg: 'w-12 h-12 rounded-2xl',
};

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 'sm',
  showName = true,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <span
        className={`relative overflow-hidden shrink-0 bg-[#1a1d24] ring-1 ring-black/15 dark:ring-white/15 shadow-sm flex items-center justify-center ${SIZE_CLASSES[size]}`}
      >
        {!imgFailed ? (
          <img
            src={monarchEmblemUrl}
            alt="Monarch Chess emblem"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.24] select-none pointer-events-none"
          />
        ) : (
          <span className="w-5 h-5">
            <ChessPieceSvg type="n" color="w" />
          </span>
        )}
      </span>
      {showName && (
        <span className="font-display font-extrabold tracking-[-0.025em] text-[#14161a] dark:text-[#f5f6f8] leading-none">
          Monarch
        </span>
      )}
    </span>
  );
};
