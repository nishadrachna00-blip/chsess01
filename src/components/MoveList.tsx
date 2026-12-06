import React, { useEffect, useRef } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Copy,
  FlipVertical2,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ClassificationConfigMap,
  MoveClassificationKey,
  PieceColor,
} from '../types/chess';
import { ClassificationBadge } from './ClassificationBadge';
import { FigurineIcon, stripPieceLetter } from './ChessPieces';

export interface MoveListItem {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  san: string;
  classification?: MoveClassificationKey;
  evalLabel?: string;
}

interface MoveListProps {
  moves: MoveListItem[];
  currentPly: number;
  classificationConfig: ClassificationConfigMap;
  onSelectPly: (ply: number) => void;
  onFlipBoard: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onCopyPgn?: () => void;
  copiedPgn?: boolean;
}

export const MoveList: React.FC<MoveListProps> = ({
  moves,
  currentPly,
  classificationConfig,
  onSelectPly,
  onFlipBoard,
  soundEnabled,
  onToggleSound,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onCopyPgn,
  copiedPgn = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // Scroll only the internal move list container (never the outer page!)
  useEffect(() => {
    const container = containerRef.current;
    const activeEl = activeRef.current;
    if (!container || !activeEl) return;
    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    if (activeRect.top < containerRect.top) {
      container.scrollTop -= containerRect.top - activeRect.top + 8;
    } else if (activeRect.bottom > containerRect.bottom) {
      container.scrollTop += activeRect.bottom - containerRect.bottom + 8;
    }
  }, [currentPly]);

  // Pair moves into full-move rows (White + Black)
  const rows: Array<{ moveNumber: number; white?: MoveListItem; black?: MoveListItem }> = [];
  for (const m of moves) {
    const last = rows[rows.length - 1];
    if (m.color === 'w' || !last || last.moveNumber !== m.moveNumber) {
      rows.push({
        moveNumber: m.moveNumber,
        white: m.color === 'w' ? m : undefined,
        black: m.color === 'b' ? m : undefined,
      });
    } else {
      last.black = m;
    }
  }

  const totalPlies = moves.length;

  return (
    <div className="flex flex-col h-full">
      {/* Pinned Top Navigation & Board Utility Transport Bar — stationary and immediately reachable */}
      <div className="shrink-0 border-b border-black/[0.08] dark:border-white/[0.08] p-2.5 bg-[#f3f3ef]/85 dark:bg-[#171a21]/85 space-y-2">
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectPly(0)}
            disabled={currentPly <= 0}
            title="Start of game (Home)"
            aria-label="Go to start"
            className="h-10 rounded-xl bg-white dark:bg-[#252a35] border border-black/[0.08] dark:border-white/[0.09] hover:bg-black/6 dark:hover:bg-white/12 disabled:opacity-30 flex items-center justify-center text-[#14161a] dark:text-white transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronFirst size={18} />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(Math.max(0, currentPly - 1))}
            disabled={currentPly <= 0}
            title="Previous move (Left Arrow or J)"
            aria-label="Previous move"
            className="h-10 rounded-xl bg-white dark:bg-[#252a35] border border-black/[0.08] dark:border-white/[0.09] hover:bg-black/6 dark:hover:bg-white/12 disabled:opacity-30 flex items-center justify-center text-[#14161a] dark:text-white transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(Math.min(totalPlies, currentPly + 1))}
            disabled={currentPly >= totalPlies}
            title="Next move (Right Arrow or L)"
            aria-label="Next move"
            className="h-10 rounded-xl bg-white dark:bg-[#252a35] border border-black/[0.08] dark:border-white/[0.09] hover:bg-black/6 dark:hover:bg-white/12 disabled:opacity-30 flex items-center justify-center text-[#14161a] dark:text-white transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(totalPlies)}
            disabled={currentPly >= totalPlies}
            title="End of game (End)"
            aria-label="Go to end"
            className="h-10 rounded-xl bg-white dark:bg-[#252a35] border border-black/[0.08] dark:border-white/[0.09] hover:bg-black/6 dark:hover:bg-white/12 disabled:opacity-30 flex items-center justify-center text-[#14161a] dark:text-white transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronLast size={18} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo move"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/8 dark:hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer touch-manipulation"
              >
                <RotateCcw size={13} />
                Undo
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo move"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/8 dark:hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer touch-manipulation"
              >
                <RotateCw size={13} />
                Redo
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {onCopyPgn && (
              <button
                type="button"
                onClick={onCopyPgn}
                title="Copy PGN"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/8 dark:hover:bg-white/10 transition-colors cursor-pointer touch-manipulation"
              >
                <Copy size={13} />
                {copiedPgn ? 'Copied' : 'PGN'}
              </button>
            )}
            <button
              type="button"
              onClick={onFlipBoard}
              title="Flip board (F)"
              aria-label="Flip board"
              className="p-1.5 rounded text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/8 dark:hover:bg-white/10 transition-colors cursor-pointer touch-manipulation"
            >
              <FlipVertical2 size={14} />
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
              aria-label="Toggle chess sounds"
              className="p-1.5 rounded text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/8 dark:hover:bg-white/10 transition-colors cursor-pointer touch-manipulation"
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable 2-Column Move Grid */}
      <div ref={containerRef} className="flex-1 overflow-y-auto px-2 py-2">
        {rows.length === 0 ? (
          <div className="h-full min-h-[120px] flex flex-col items-center justify-center text-center px-4 text-xs text-[#75716b] dark:text-[#9c9890]">
            <p className="font-medium text-[#35332f] dark:text-[#d5d2cb]">No moves yet</p>
            <p className="mt-1">Play on the board or import a PGN to begin.</p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {rows.map((row) => (
              <div
                key={row.moveNumber}
                className="grid grid-cols-[34px_1fr_1fr] items-center rounded text-xs odd:bg-black/[0.025] dark:odd:bg-white/[0.025]"
              >
                <span className="font-mono tabular-nums text-[11px] text-[#8a867e] dark:text-[#7c7870] pl-2 select-none">
                  {row.moveNumber}.
                </span>

                {/* White move */}
                {row.white ? (
                  <button
                    ref={currentPly === row.white.ply ? activeRef : null}
                    type="button"
                    onClick={() => onSelectPly(row.white!.ply)}
                    className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded text-left transition-colors cursor-pointer touch-manipulation ${
                      currentPly === row.white.ply
                        ? 'bg-[#81b64c]/25 dark:bg-[#81b64c]/30 text-[#1c1b18] dark:text-white font-bold'
                        : 'text-[#262421] dark:text-[#e5e2dc] hover:bg-black/6 dark:hover:bg-white/8 font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center font-mono truncate">
                      <FigurineIcon san={row.white.san} color="w" />
                      {stripPieceLetter(row.white.san)}
                    </span>
                    {row.white.classification && classificationConfig[row.white.classification] && (
                      <ClassificationBadge
                        item={classificationConfig[row.white.classification]}
                        size="xs"
                      />
                    )}
                  </button>
                ) : (
                  <span className="px-2 py-1.5 text-[#8a867e]">…</span>
                )}

                {/* Black move */}
                {row.black ? (
                  <button
                    ref={currentPly === row.black.ply ? activeRef : null}
                    type="button"
                    onClick={() => onSelectPly(row.black!.ply)}
                    className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded text-left transition-colors cursor-pointer touch-manipulation ${
                      currentPly === row.black.ply
                        ? 'bg-[#81b64c]/25 dark:bg-[#81b64c]/30 text-[#1c1b18] dark:text-white font-bold'
                        : 'text-[#262421] dark:text-[#e5e2dc] hover:bg-black/6 dark:hover:bg-white/8 font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center font-mono truncate">
                      <FigurineIcon san={row.black.san} color="b" />
                      {stripPieceLetter(row.black.san)}
                    </span>
                    {row.black.classification && classificationConfig[row.black.classification] && (
                      <ClassificationBadge
                        item={classificationConfig[row.black.classification]}
                        size="xs"
                      />
                    )}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
