import React from 'react';
import type { PieceColor } from '../types/chess';
import { formatEvalScore } from '../chess/classifications';

interface EvalBarProps {
  scoreCp: number;
  mateIn: number | null;
  checkmateWinner?: PieceColor | null;
  flipped: boolean;
  className?: string;
}

/**
 * Computes visual White fill percentage (4% to 96%, or 0%/100% for mate/checkmate)
 * using a smooth sigmoid curve so +/-3 pawns shows clear dominance without clipping early.
 */
function evalToBarPercent(
  scoreCp: number,
  mateIn: number | null,
  checkmateWinner: PieceColor | null
): number {
  if (checkmateWinner !== null) {
    return checkmateWinner === 'w' ? 100 : 0;
  }
  if (mateIn !== null) {
    if (mateIn === 0) return scoreCp >= 0 ? 100 : 0;
    return mateIn > 0 ? 100 : 0;
  }
  const clamped = Math.max(-1000, Math.min(1000, scoreCp));
  const pct = 50 + 50 * (2 / (1 + Math.exp(-0.0042 * clamped)) - 1);
  return Math.max(4, Math.min(96, pct));
}

export const EvalBar: React.FC<EvalBarProps> = ({
  scoreCp,
  mateIn,
  checkmateWinner = null,
  flipped,
  className = '',
}) => {
  const whitePercent = evalToBarPercent(scoreCp, mateIn, checkmateWinner);
  const label = formatEvalScore(scoreCp, mateIn, checkmateWinner);
  const whiteAhead =
    checkmateWinner !== null
      ? checkmateWinner === 'w'
      : mateIn !== null
        ? mateIn > 0
        : scoreCp >= 0;

  // When not flipped, White sits at bottom. When flipped, White sits at top.
  const whiteAtBottom = !flipped;

  return (
    <div
      className={`relative w-7 sm:w-8 rounded-[4px] overflow-hidden select-none bg-[#3a3835] border border-black/25 dark:border-white/10 shrink-0 ${className}`}
      aria-label={`Engine evaluation ${label}`}
      title={`Evaluation: ${label}`}
    >
      {/* White advantage fill */}
      <div
        className="absolute inset-x-0 bg-[#f4f3ef] transition-all duration-300 ease-out"
        style={
          whiteAtBottom
            ? { bottom: 0, height: `${whitePercent}%` }
            : { top: 0, height: `${whitePercent}%` }
        }
      />

      {/* Midpoint equal tick */}
      <div className="absolute inset-x-0 top-1/2 h-[1px] bg-black/20 pointer-events-none" />

      {/* Top label (shown when top side is ahead) */}
      {((whiteAtBottom && !whiteAhead) || (!whiteAtBottom && whiteAhead)) && (
        <span
          className={`absolute top-1.5 inset-x-0 text-center font-mono tabular-nums text-[10px] font-bold leading-none px-0.5 ${
            whiteAtBottom ? 'text-[#f2f0eb]' : 'text-[#22211f]'
          }`}
        >
          {label.replace(/^[+-]/, '')}
        </span>
      )}

      {/* Bottom label (shown when bottom side is ahead) */}
      {((whiteAtBottom && whiteAhead) || (!whiteAtBottom && !whiteAhead)) && (
        <span
          className={`absolute bottom-1.5 inset-x-0 text-center font-mono tabular-nums text-[10px] font-bold leading-none px-0.5 ${
            whiteAtBottom ? 'text-[#22211f]' : 'text-[#f2f0eb]'
          }`}
        >
          {label.replace(/^[+-]/, '')}
        </span>
      )}
    </div>
  );
};
