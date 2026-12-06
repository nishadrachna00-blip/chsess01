import React from 'react';
import { Bot, Cpu, Eye, EyeOff, Power } from 'lucide-react';
import type { PositionEval } from '../types/chess';
import { formatEvalScore } from '../chess/classifications';

interface EnginePanelProps {
  enabled: boolean;
  onToggleEnabled: () => void;
  depth: number;
  onChangeDepth: (d: number) => void;
  showArrows: boolean;
  onToggleArrows: () => void;
  positionEval: PositionEval | null;
  isCalculating: boolean;
  engineError: string | null;
  openingLabel: string;
  onPlayLineMove?: (uci: string) => void;
  // Optional Play vs Stockfish mode in Analysis
  vsEngineEnabled?: boolean;
  onToggleVsEngine?: () => void;
}

export const EnginePanel: React.FC<EnginePanelProps> = ({
  enabled,
  onToggleEnabled,
  depth,
  onChangeDepth,
  showArrows,
  onToggleArrows,
  positionEval,
  isCalculating,
  engineError,
  openingLabel,
  onPlayLineMove,
  vsEngineEnabled,
  onToggleVsEngine,
}) => {
  return (
    <div className="rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.07] dark:border-white/[0.08] overflow-hidden">
      {/* Compact Header Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-black/8 dark:border-white/8">
        <div className="flex items-center gap-2 min-w-0">
          <Cpu size={14} className={enabled ? 'text-[#81b64c] shrink-0' : 'text-[#8a867e] shrink-0'} />
          <span className="font-display font-bold text-xs text-[#1c1b18] dark:text-[#f2f0eb] whitespace-nowrap">
            Stockfish 19
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[#69655f] dark:text-[#9c9890] whitespace-nowrap">
            {enabled
              ? `d${positionEval?.depth ?? 0}/${depth}${isCalculating ? ' ···' : ''}`
              : 'Paused'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Depth selector */}
          <select
            value={depth}
            onChange={(e) => onChangeDepth(Number(e.target.value))}
            aria-label="Stockfish search depth"
            className="text-[11px] font-mono bg-white dark:bg-[#2e2c29] text-[#1c1b18] dark:text-[#e5e2dc] border border-black/10 dark:border-white/12 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#81b64c] cursor-pointer"
          >
            <option value={12}>Depth 12</option>
            <option value={16}>Depth 16</option>
            <option value={20}>Depth 20</option>
          </select>

          <button
            type="button"
            onClick={onToggleArrows}
            title={showArrows ? 'Hide best move arrow' : 'Show best move arrow'}
            className={`p-1 rounded transition-colors cursor-pointer ${
              showArrows
                ? 'bg-[#81b64c]/20 text-[#4c7525] dark:text-[#96cc60]'
                : 'text-[#75716b] dark:text-[#9c9890] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            {showArrows ? <Eye size={13} /> : <EyeOff size={13} />}
          </button>

          {onToggleVsEngine && (
            <button
              type="button"
              onClick={onToggleVsEngine}
              title={vsEngineEnabled ? 'Stop playing against Stockfish' : 'Play Black against Stockfish'}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                vsEngineEnabled
                  ? 'bg-[#81b64c] text-white'
                  : 'bg-black/6 dark:bg-white/8 text-[#302e2b] dark:text-[#d5d2cb] hover:bg-black/12 dark:hover:bg-white/14'
              }`}
            >
              <Bot size={12} />
              vs Bot
            </button>
          )}

          <button
            type="button"
            onClick={onToggleEnabled}
            title={enabled ? 'Pause engine' : 'Start engine'}
            className={`p-1 rounded transition-colors cursor-pointer ${
              enabled
                ? 'bg-[#81b64c]/20 text-[#4c7525] dark:text-[#96cc60]'
                : 'bg-black/8 dark:bg-white/10 text-[#69655f] dark:text-[#a6a29a]'
            }`}
          >
            <Power size={13} />
          </button>
        </div>
      </div>

      {/* Opening bar */}
      {openingLabel && (
        <div className="px-3 py-1.5 text-[11px] text-[#5e5a54] dark:text-[#b2aea6] border-b border-black/6 dark:border-white/6 truncate">
          {openingLabel}
        </div>
      )}

      {/* MultiPV Lines */}
      <div className="divide-y divide-black/6 dark:divide-white/6">
        {engineError ? (
          <div className="px-3 py-2.5 text-xs text-red-600 dark:text-red-400">
            {engineError}
          </div>
        ) : !enabled ? (
          <div className="px-3 py-3 text-xs text-[#75716b] dark:text-[#8f8b83]">
            Local Stockfish engine is paused. Toggle power to resume real-time MultiPV calculation.
          </div>
        ) : positionEval && positionEval.lines.length > 0 ? (
          positionEval.lines.map((line) => {
            const evalText = formatEvalScore(line.scoreCp ?? 0, line.mateIn);
            const isWhiteBetter = line.mateIn !== null ? line.mateIn > 0 : (line.scoreCp ?? 0) >= 0;
            const firstUci = line.pvUci[0];

            return (
              <button
                key={line.multipv}
                type="button"
                onClick={() => firstUci && onPlayLineMove?.(firstUci)}
                className="w-full px-3 py-1.5 flex items-center gap-2.5 text-left hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
                title="Click to play this move on the board"
              >
                <span
                  className={`font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded min-w-[46px] text-center shrink-0 ${
                    isWhiteBetter
                      ? 'bg-white text-[#1c1b18] border border-black/10'
                      : 'bg-[#3c3a37] text-white border border-white/10'
                  }`}
                >
                  {evalText}
                </span>
                <span className="font-mono text-xs text-[#2c2a26] dark:text-[#dfdcd6] truncate">
                  {line.pvSan.length > 0 ? line.pvSan.join(' ') : line.pvUci.slice(0, 6).join(' ')}
                </span>
              </button>
            );
          })
        ) : (
          <div className="px-3 py-3 text-xs text-[#75716b] dark:text-[#9c9890] font-mono">
            {isCalculating ? 'Calculating principal variations...' : 'No legal moves (game ended).'}
          </div>
        )}
      </div>
    </div>
  );
};
