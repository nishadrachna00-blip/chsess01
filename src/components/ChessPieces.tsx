import React from 'react';
import type { PieceColor } from '../types/chess';

interface PieceProps {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: PieceColor;
  className?: string;
}

/**
 * Clean, modern Neo-Staunton vector chess pieces inspired by familiar online chess aesthetics.
 * Original SVG paths with crisp dark strokes, subtle inner shading, and high contrast on both
 * light and dark squares.
 */
export const ChessPieceSvg: React.FC<PieceProps> = React.memo(({ type, color, className = 'w-full h-full' }) => {
  const isWhite = color === 'w';
  const fill = isWhite ? '#ffffff' : '#3a3937';
  const shade = isWhite ? '#e2e4e8' : '#262523';
  const highlight = isWhite ? '#ffffff' : '#575552';
  const stroke = isWhite ? '#22211f' : '#171615';
  const detail = isWhite ? '#22211f' : '#d8d6d2';

  switch (type) {
    case 'p':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <path d="M11 39.5h23c0-4.2-2.8-6.8-6.4-8.2-1.8-3.2-2.2-6.8-1.5-10.3h-7.2c.7 3.5.3 7.1-1.5 10.3-3.6 1.4-6.4 4-6.4 8.2z" />
            {/* Collar */}
            <path d="M15.8 21.5h13.4c.8 0 1.4-.6 1.4-1.4s-.6-1.4-1.4-1.4H15.8c-.8 0-1.4.6-1.4 1.4s.6 1.4 1.4 1.4z" />
            {/* Head */}
            <circle cx="22.5" cy="13.2" r="5.3" />
          </g>
          {/* Subtle shading & highlight */}
          <path d="M25.2 21.5c-.5 3.6 0 7.2 1.6 10.1 2.8 1.2 5 3.3 5.4 6.7h-4.5c-.3-3-1.8-5.1-3.8-6.5-1.1-3-1.3-6.6-.9-10.3h2.2z" fill={shade} opacity="0.55" />
          {!isWhite && <path d="M15 36.2h15" stroke={detail} strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />}
          {!isWhite && <path d="M19.5 11.5a3.5 3.5 0 0 1 3.8-1.6" fill="none" stroke={highlight} strokeWidth="1.4" strokeLinecap="round" />}
        </svg>
      );

    case 'r':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <path d="M9 39.5h27v-3.5H9v3.5z" />
            <path d="M11.5 36v-3.5h22V36h-22z" />
            {/* Tower body */}
            <path d="M14 32.5l1.2-15.5h14.6L31 32.5H14z" />
            {/* Crown / battlements */}
            <path d="M11 14V8.5h4.8v2.7h4.3V8.5h4.8v2.7h4.3V8.5H34V14l-3.2 3H14.2L11 14z" />
          </g>
          <path d="M26.5 17.6L27.5 32h2.7l-1.1-14.4h-2.6z" fill={shade} opacity="0.55" />
          <path d="M14.2 17h16.6M13.6 32.5h17.8M11.6 36h21.8" stroke={isWhite ? stroke : detail} strokeWidth="1.2" strokeLinecap="round" opacity={isWhite ? 0.85 : 0.48} />
        </svg>
      );

    case 'n':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {/* Pedestal */}
            <path d="M9.5 39.5h26c0-2.8-1.4-4.5-3.5-5.3H13c-2.1.8-3.5 2.5-3.5 5.3z" />
            {/* Horse head & mane */}
            <path d="M14.2 34.2c.6-5.2 2.4-9.5 6.8-12.7-1.6-.2-3.5.5-5.2 1.8-1.3 1-3 .7-3.9-.4-.9-1.2-.8-2.8.3-4.1 2.2-2.4 5-5.3 7.1-7.4l.7-4.4c2.3.5 4.2 1.8 5.2 3.3 4.8.5 8.8 4.4 9.5 11.2.4 4.2-.6 9.1-2.5 12.7H14.2z" />
          </g>
          {/* Mane shadow */}
          <path d="M25.5 12c3.5 1 6.7 4.4 7.3 9.7.3 3.7-.4 8-2 11.5h-3.6c1.5-3.4 2.1-7.3 1.7-11-.4-4.4-2.1-7.6-4.7-9.6l1.3-.6z" fill={shade} opacity="0.55" />
          {/* Eye & nostril */}
          <circle cx="19.5" cy="15.3" r="1.35" fill={detail} />
          <path d="M14.5 20.5c.6-.5 1.3-.8 2-.8" fill="none" stroke={detail} strokeWidth="1.3" strokeLinecap="round" />
          {!isWhite && <path d="M12.5 36.8h20" stroke={detail} strokeWidth="1.2" strokeLinecap="round" opacity="0.48" />}
        </svg>
      );

    case 'b':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {/* Curved ribbons base */}
            <path d="M9 38.5c3.6-1.3 9.5-1.1 13.5 1 4-2.1 9.9-2.3 13.5-1 .6.2.8-.6.3-1.2-2.1-2.2-5.4-3.3-9.5-3.3h-8.6c-4.1 0-7.4 1.1-9.5 3.3-.5.6-.3 1.4.3 1.2z" />
            {/* Pedestal collar */}
            <path d="M15 34c2-1.8 3.2-3.7 3.5-5.8h8c.3 2.1 1.5 4 3.5 5.8H15z" />
            {/* Mitre body */}
            <path d="M17.2 28.2c-3.4-2.8-4.4-7.6-1.5-11.8 1.9-2.8 4.4-4.8 6.8-6.4 2.4 1.6 4.9 3.6 6.8 6.4 2.9 4.2 1.9 9-1.5 11.8H17.2z" />
            {/* Top finial */}
            <circle cx="22.5" cy="7.6" r="2.5" />
          </g>
          {/* Mitre slash / cross */}
          <path d="M22.5 15.8v6.2M19.4 18.9h6.2" stroke={detail} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M17.5 28.2h10" stroke={isWhite ? stroke : detail} strokeWidth="1.2" opacity={isWhite ? 0.85 : 0.55} />
        </svg>
      );

    case 'q':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <path d="M10.5 39.2c4.1 1.1 19.9 1.1 24 0l.8-3.8c-4.5 1.2-21.1 1.2-25.6 0l.8 3.8z" />
            {/* Crown body */}
            <path d="M11.5 35.4L7.2 15.2l7.4 10.2 3.1-13.2 4.8 12.2 4.8-12.2 3.1 13.2 7.4-10.2-4.3 20.2c-4.6 1.2-17.4 1.2-22 0z" />
            {/* Five crown pearls */}
            <circle cx="6.8" cy="13.2" r="2.2" />
            <circle cx="14.2" cy="9.8" r="2.2" />
            <circle cx="22.5" cy="8.4" r="2.4" />
            <circle cx="30.8" cy="9.8" r="2.2" />
            <circle cx="38.2" cy="13.2" r="2.2" />
          </g>
          <path d="M12.2 32.8c4.2 1 16.4 1 20.6 0" fill="none" stroke={detail} strokeWidth="1.3" strokeLinecap="round" opacity={isWhite ? 0.75 : 0.55} />
          {!isWhite && <path d="M12.5 36.8c4.4 1 15.6 1 20 0" fill="none" stroke={detail} strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />}
        </svg>
      );

    case 'k':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {/* Cross */}
            <path d="M22.5 5.5v6.8M19.3 8.4h6.4" strokeWidth="2.2" />
            {/* Center bulb */}
            <path d="M22.5 12.3c-1.8 0-3.2 1.8-3.2 4.3 0 1.4.4 2.7 1.1 3.7h4.2c.7-1 1.1-2.3 1.1-3.7 0-2.5-1.4-4.3-3.2-4.3z" />
            {/* Crown lobes */}
            <path d="M11.8 34.4c-3.8-4.5-4.7-11.2-1.8-15.4 2.6-3.7 8.4-2.6 12.5 2.4 4.1-5 9.9-6.1 12.5-2.4 2.9 4.2 2 10.9-1.8 15.4H11.8z" />
            {/* Base */}
            <path d="M11 39.2c4.4 1.1 18.6 1.1 23 0v-4.8c-4.4 1.1-18.6 1.1-23 0v4.8z" />
          </g>
          {/* Inner arch lines */}
          <path d="M22.5 21.4v12.8" stroke={detail} strokeWidth="1.3" strokeLinecap="round" opacity={isWhite ? 0.75 : 0.55} />
          <path d="M12.4 36.6c4.2 1 16 1 20.2 0" fill="none" stroke={detail} strokeWidth="1.2" strokeLinecap="round" opacity={isWhite ? 0.75 : 0.55} />
        </svg>
      );
  }
});

ChessPieceSvg.displayName = 'ChessPieceSvg';

/**
 * Compact figurine glyph for algebraic move lists (e.g. Knight f3, Queen h5).
 */
export const FigurineIcon: React.FC<{ san: string; color: PieceColor; className?: string }> = ({
  san,
  color,
  className = 'w-3.5 h-3.5 inline-block shrink-0 -mt-0.5 mr-0.5',
}) => {
  const first = san[0];
  const map: Record<string, 'n' | 'b' | 'r' | 'q' | 'k'> = {
    N: 'n',
    B: 'b',
    R: 'r',
    Q: 'q',
    K: 'k',
  };
  const pieceType = map[first];
  if (!pieceType) return null;
  return <ChessPieceSvg type={pieceType} color={color} className={className} />;
};

export function stripPieceLetter(san: string): string {
  if (/^[NBRQK]/.test(san)) {
    return san.slice(1);
  }
  return san;
}
