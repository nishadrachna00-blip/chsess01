import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import type { BoardTheme, ClassificationConfigItem, PieceColor } from '../types/chess';
import { ChessPieceSvg } from './ChessPieces';
import { ClassificationBadge } from './ClassificationBadge';

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
}

export interface SpellBoardTargeting {
  active: boolean;
  /** Highlighted valid squares for the current targeting step */
  highlightedSquares: string[];
  /** Currently selected first square in a 2-step spell */
  selectedSourceSquare?: string | null;
}

interface ChessBoardProps {
  fen: string;
  theme: BoardTheme;
  flipped: boolean;
  interactive?: boolean;
  /** When set (e.g. online multiplayer), restricts piece selection & moves strictly to this color */
  allowedColor?: PieceColor;
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  classificationBadge?: {
    square: string;
    config: ClassificationConfigItem;
  } | null;
  onMove?: (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => boolean;
  /** Optional overrides for Spell Chess mode (supports non-standard pieces, Kingslay, stuns, cloaks) */
  customBoard?: Record<string, { type: PieceType; color: PieceColor }>;
  customTurn?: PieceColor;
  customCheckedKingSquare?: string | null;
  getCustomLegalMoves?: (
    fromSq: string
  ) => Array<{ to: string; isCapture: boolean; isPromotion: boolean }>;
  spellTargeting?: SpellBoardTargeting | null;
  stunnedSquares?: string[];
  cloakedSquares?: string[];
  onSpellSquareClick?: (sq: string) => void;
}

type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

interface BoardPiece {
  type: PieceType;
  color: PieceColor;
}

interface ActiveGlide {
  id: string;
  type: PieceType;
  color: PieceColor;
  fromSq: Square;
  toSq: Square;
  started: boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const PIECE_NAMES: Record<PieceType, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

function squareToGridPos(sq: string, flipped: boolean): { col: number; row: number } | null {
  if (sq.length !== 2) return null;
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = RANKS.indexOf(sq[1]);
  if (fileIdx === -1 || rankIdx === -1) return null;
  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;
  return { col, row };
}

function squareToCoords(sq: string, flipped: boolean): { x: number; y: number } | null {
  const pos = squareToGridPos(sq, flipped);
  if (!pos) return null;
  return { x: pos.col * 12.5 + 6.25, y: pos.row * 12.5 + 6.25 };
}

function extractPieceMap(chess: Chess): Map<Square, BoardPiece> {
  const map = new Map<Square, BoardPiece>();
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell) {
        map.set(cell.square, { type: cell.type, color: cell.color });
      }
    }
  }
  return map;
}

/**
 * Computes smoothly gliding pieces between two consecutive board states
 * (supports normal moves, captures, promotions, castling, and stepping backward).
 * Returns [] if more than 2 pieces changed (e.g., jumping to a different game or FEN).
 */
function computePieceGlides(
  prevMap: Map<Square, BoardPiece>,
  nextMap: Map<Square, BoardPiece>,
  lastMove: { from: string; to: string } | null
): ActiveGlide[] {
  const removed: Array<{ sq: Square; piece: BoardPiece }> = [];
  const added: Array<{ sq: Square; piece: BoardPiece }> = [];

  for (const [sq, prevPiece] of prevMap.entries()) {
    const nextPiece = nextMap.get(sq);
    if (!nextPiece || nextPiece.type !== prevPiece.type || nextPiece.color !== prevPiece.color) {
      removed.push({ sq, piece: prevPiece });
    }
  }

  for (const [sq, nextPiece] of nextMap.entries()) {
    const prevPiece = prevMap.get(sq);
    if (!prevPiece || prevPiece.type !== nextPiece.type || prevPiece.color !== nextPiece.color) {
      added.push({ sq, piece: nextPiece });
    }
  }

  // Skip animation on big board jumps (new game / jump to start or end)
  if (added.length === 0 || added.length > 2 || removed.length === 0 || removed.length > 3) {
    return [];
  }

  const glides: ActiveGlide[] = [];
  const usedRemoved = new Set<number>();

  // 1. Prioritize exact lastMove match (handles pawn promotions cleanly too)
  if (lastMove) {
    const addIdx = added.findIndex((a) => a.sq === lastMove.to);
    const remIdx = removed.findIndex(
      (r) =>
        r.sq === lastMove.from &&
        addIdx !== -1 &&
        r.piece.color === added[addIdx].piece.color
    );
    if (addIdx !== -1 && remIdx !== -1) {
      const target = added[addIdx];
      const origin = removed[remIdx];
      usedRemoved.add(remIdx);
      glides.push({
        id: `${origin.sq}-${target.sq}-${target.piece.color}${target.piece.type}-${Date.now()}`,
        type: target.piece.type,
        color: target.piece.color,
        fromSq: origin.sq,
        toSq: target.sq,
        started: false,
      });
    }
  }

  // 2. Match any remaining added pieces (castling rook, stepping backward with Previous, etc.)
  for (const target of added) {
    if (glides.some((g) => g.toSq === target.sq)) continue;

    // Exact type + color match first
    let remIdx = removed.findIndex(
      (r, idx) =>
        !usedRemoved.has(idx) &&
        r.piece.color === target.piece.color &&
        r.piece.type === target.piece.type
    );

    // Fallback: same color (e.g. un-promoting when stepping backward)
    if (remIdx === -1) {
      remIdx = removed.findIndex(
        (r, idx) => !usedRemoved.has(idx) && r.piece.color === target.piece.color
      );
    }

    if (remIdx !== -1) {
      const origin = removed[remIdx];
      usedRemoved.add(remIdx);
      glides.push({
        id: `${origin.sq}-${target.sq}-${target.piece.color}${target.piece.type}-${Date.now()}`,
        type: target.piece.type,
        color: target.piece.color,
        fromSq: origin.sq,
        toSq: target.sq,
        started: false,
      });
    }
  }

  return glides;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  theme,
  flipped,
  interactive = true,
  allowedColor,
  lastMove = null,
  arrows = [],
  classificationBadge = null,
  onMove,
  customBoard,
  customTurn,
  customCheckedKingSquare,
  getCustomLegalMoves,
  spellTargeting = null,
  stunnedSquares = [],
  cloakedSquares = [],
  onSpellSquareClick,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: PieceColor;
  } | null>(null);
  const [activeGlides, setActiveGlides] = useState<ActiveGlide[]>([]);

  const chess = useMemo(() => {
    if (customBoard) return null;
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen, customBoard]);

  const currentPieceMap = useMemo(() => {
    if (customBoard) {
      const map = new Map<Square, BoardPiece>();
      for (const [sq, p] of Object.entries(customBoard)) {
        map.set(sq as Square, { type: p.type, color: p.color });
      }
      return map;
    }
    return extractPieceMap(chess!);
  }, [chess, customBoard]);
  const prevPieceMapRef = useRef<Map<Square, BoardPiece> | null>(null);
  const prevFenRef = useRef<string>(fen);

  // Clear selection/promotion whenever FEN changes
  useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
  }, [fen]);

  // Cancel any in-flight slide immediately if the board flips
  useEffect(() => {
    setActiveGlides([]);
  }, [flipped]);

  // Synchronous pre-paint piece-slide detection (zero 1-frame flicker!)
  useLayoutEffect(() => {
    if (prevPieceMapRef.current === null) {
      prevPieceMapRef.current = currentPieceMap;
      prevFenRef.current = fen;
      return;
    }

    if (prevFenRef.current === fen) return;

    const glides = computePieceGlides(prevPieceMapRef.current, currentPieceMap, lastMove);
    prevPieceMapRef.current = currentPieceMap;
    prevFenRef.current = fen;

    if (glides.length === 0) {
      setActiveGlides([]);
      return;
    }

    setActiveGlides(glides);

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setActiveGlides((prev) => prev.map((g) => ({ ...g, started: true })));
      });
    });

    const clearTimer = window.setTimeout(() => {
      setActiveGlides([]);
    }, 210);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(clearTimer);
    };
  }, [fen, currentPieceMap, lastMove]);

  const hiddenDestinationSquares = useMemo(
    () => new Set<Square>(activeGlides.map((g) => g.toSq)),
    [activeGlides]
  );

  // Find king in check
  const checkedKingSquare = useMemo(() => {
    if (customBoard) return customCheckedKingSquare ?? null;
    if (!chess || !chess.inCheck()) return null;
    const turnColor = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (cell && cell.type === 'k' && cell.color === turnColor) {
          return cell.square;
        }
      }
    }
    return null;
  }, [chess, customBoard, customCheckedKingSquare]);

  const turn: PieceColor = customBoard ? (customTurn ?? 'w') : chess!.turn();
  const canInteract = interactive && (!allowedColor || turn === allowedColor);

  const spellHighlightSet = useMemo(
    () => new Set<string>(spellTargeting?.active ? spellTargeting.highlightedSquares : []),
    [spellTargeting]
  );
  const stunnedSet = useMemo(() => new Set<string>(stunnedSquares), [stunnedSquares]);
  const cloakedSet = useMemo(() => new Set<string>(cloakedSquares), [cloakedSquares]);

  // Legal target squares for currently selected square
  const legalTargets = useMemo(() => {
    if (!selectedSquare || !canInteract || spellTargeting?.active) {
      return new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    }
    const selectedPiece = currentPieceMap.get(selectedSquare);
    if (!selectedPiece || (allowedColor && selectedPiece.color !== allowedColor)) {
      return new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    }
    const map = new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    if (customBoard && getCustomLegalMoves) {
      for (const m of getCustomLegalMoves(selectedSquare)) {
        map.set(m.to, { isCapture: m.isCapture, isPromotion: m.isPromotion });
      }
      return map;
    }
    if (!chess) return map;
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    for (const m of moves) {
      const existing = map.get(m.to);
      map.set(m.to, {
        isCapture: Boolean(m.captured) || m.flags.includes('e') || Boolean(existing?.isCapture),
        isPromotion: Boolean(m.promotion) || Boolean(existing?.isPromotion),
      });
    }
    return map;
  }, [selectedSquare, chess, customBoard, getCustomLegalMoves, canInteract, spellTargeting, currentPieceMap, allowedColor]);

  const attemptMove = (from: Square, to: Square) => {
    if (!canInteract || !onMove) return false;
    const hint = legalTargets.get(to);
    if (!hint) return false;

    if (hint.isPromotion) {
      setPendingPromotion({ from, to, color: turn });
      return true;
    }

    const ok = onMove(from, to);
    if (ok) {
      setSelectedSquare(null);
    }
    return ok;
  };

  // Pure button-style click/tap movement (or Spell targeting when a spell is armed)
  const handleSquareClick = (sq: Square) => {
    if (!canInteract || pendingPromotion) return;

    if (spellTargeting?.active && onSpellSquareClick) {
      setSelectedSquare(null);
      onSpellSquareClick(sq);
      return;
    }

    if (selectedSquare && legalTargets.has(sq)) {
      attemptMove(selectedSquare, sq);
      return;
    }

    const piece = currentPieceMap.get(sq);
    if (
      piece &&
      piece.color === turn &&
      (!allowedColor || piece.color === allowedColor) &&
      !stunnedSet.has(sq)
    ) {
      setSelectedSquare((prev) => (prev === sq ? null : sq));
    } else {
      setSelectedSquare(null);
    }
  };

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  return (
    <div
      className="relative aspect-square w-full select-none rounded-[5px] overflow-hidden shadow-md ring-1 ring-black/20 dark:ring-white/10"
      role="grid"
      aria-label="Interactive chessboard"
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {displayRanks.map((rank, rowIdx) =>
          displayFiles.map((file, colIdx) => {
            const sq = `${file}${rank}` as Square;
            const fileIndex = FILES.indexOf(file);
            const rankIndex = RANKS.indexOf(rank);
            const isLight = (fileIndex + rankIndex) % 2 === 0;
            const isLastMoveFrom = lastMove?.from === sq;
            const isLastMoveTo = lastMove?.to === sq;
            const isSelected =
              selectedSquare === sq || spellTargeting?.selectedSourceSquare === sq;
            const isSpellTarget = spellHighlightSet.has(sq);
            const isStunned = stunnedSet.has(sq);
            const isCloaked = cloakedSet.has(sq);
            const isChecked = checkedKingSquare === sq;
            const targetHint = legalTargets.get(sq);
            const piece = currentPieceMap.get(sq) ?? null;
            const isMovablePiece = Boolean(
              canInteract &&
                !spellTargeting?.active &&
                piece &&
                piece.color === turn &&
                (!allowedColor || piece.color === allowedColor) &&
                !isStunned
            );
            const isActionable = isMovablePiece || Boolean(targetHint) || isSpellTarget;
            const isGlidingIn = hiddenDestinationSquares.has(sq);

            const bgColor = isLight ? theme.light : theme.dark;

            // Crisp Light Yellow for the previous/origin square, Rich Darker Yellow for the current/destination square
            const lastMoveOverlay = isLastMoveTo
              ? isLight
                ? 'rgba(234, 179, 8, 0.62)'
                : 'rgba(217, 160, 12, 0.70)'
              : isLastMoveFrom
                ? isLight
                  ? 'rgba(254, 240, 138, 0.72)'
                  : 'rgba(253, 224, 71, 0.44)'
                : null;

            const showRankLabel = colIdx === 0;
            const showFileLabel = rowIdx === 7;
            const coordColor =
              isLastMoveFrom || isLastMoveTo
                ? '#4a3a00'
                : isLight
                  ? theme.coordLight
                  : theme.coordDark;

            const pieceLabel = piece
              ? `${piece.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[piece.type]}`
              : 'Empty square';
            const ariaLabel = targetHint
              ? targetHint.isCapture
                ? `Capture ${pieceLabel} on ${sq}`
                : `Move selected piece to ${sq}`
              : `${pieceLabel} on ${sq}`;

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareClick(sq)}
                style={{ backgroundColor: bgColor }}
                data-square={sq}
                aria-label={ariaLabel}
                aria-pressed={isSelected}
                className={`group relative w-full h-full flex items-center justify-center p-0 m-0 border-0 appearance-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#81b64c] transition-[filter] duration-100 ${
                  isActionable ? 'cursor-pointer hover:brightness-[0.97]' : 'cursor-default'
                }`}
              >
                {/* Last-move yellow highlight (Light Yellow = origin square, Darker Yellow = current/destination square) */}
                {lastMoveOverlay && (
                  <span
                    className={`absolute inset-0 pointer-events-none transition-opacity duration-150 ${
                      isLastMoveTo ? 'ring-1 ring-inset ring-amber-700/25' : ''
                    }`}
                    style={{ backgroundColor: lastMoveOverlay }}
                  />
                )}

                {/* Selected square tint & subtle inner ring */}
                {isSelected && (
                  <span
                    className="absolute inset-0 pointer-events-none ring-2 ring-inset ring-black/25"
                    style={{ backgroundColor: theme.selected }}
                  />
                )}

                {/* Check highlight radial glow */}
                {isChecked && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle at center, rgba(235, 38, 38, 0.92) 0%, rgba(220, 38, 38, 0.55) 55%, rgba(185, 28, 28, 0) 78%)',
                    }}
                  />
                )}

                {/* Rank coordinate (top-left of leftmost file) */}
                {showRankLabel && (
                  <span
                    style={{ color: coordColor }}
                    className="absolute top-[2px] left-[3px] text-[10px] sm:text-[11px] font-display font-bold leading-none pointer-events-none select-none z-10"
                  >
                    {rank}
                  </span>
                )}

                {/* File coordinate (bottom-right of bottom rank) */}
                {showFileLabel && (
                  <span
                    style={{ color: coordColor }}
                    className="absolute bottom-[2px] right-[3px] text-[10px] sm:text-[11px] font-display font-bold leading-none pointer-events-none select-none z-10"
                  >
                    {file}
                  </span>
                )}

                {/* Legal move button target: clear dot or capture ring */}
                {targetHint && !targetHint.isCapture && (
                  <span className="w-[32%] h-[32%] rounded-full bg-black/26 group-hover:scale-110 group-active:scale-95 transition-transform duration-100 pointer-events-none z-10" />
                )}
                {targetHint && targetHint.isCapture && (
                  <span className="absolute inset-[5%] rounded-full border-[5px] sm:border-[6px] border-black/26 group-hover:scale-[1.03] group-active:scale-95 transition-transform duration-100 pointer-events-none z-10" />
                )}

                {/* Spell target highlight overlay */}
                {isSpellTarget && (
                  <span className="absolute inset-0 pointer-events-none bg-sky-500/32 ring-2 ring-inset ring-sky-400/80 z-[5]" />
                )}

                {/* Stunned piece frost ring */}
                {isStunned && piece && (
                  <span className="absolute inset-0 pointer-events-none bg-cyan-500/28 ring-2 ring-inset ring-cyan-400/90 z-[6]" />
                )}

                {/* Chess Piece (hidden briefly while sliding into this square) */}
                {piece && (
                  <span
                    className={`w-[88%] h-[88%] z-10 pointer-events-none chess-piece-transition flex items-center justify-center ${
                      isGlidingIn ? 'opacity-0' : isCloaked ? 'opacity-55' : 'opacity-100'
                    } ${
                      isSelected
                        ? 'scale-[1.06]'
                        : isMovablePiece
                          ? 'group-hover:scale-[1.04] group-active:scale-95'
                          : ''
                    }`}
                  >
                    <ChessPieceSvg type={piece.type} color={piece.color} />
                  </span>
                )}

                {/* Subtle indicator for stunned / cloaked piece */}
                {isStunned && piece && (
                  <span className="absolute top-0.5 right-0.5 z-20 px-1 py-0.5 rounded bg-cyan-700 text-white text-[8px] font-display font-bold leading-none pointer-events-none">
                    STUN
                  </span>
                )}
                {isCloaked && piece && !isStunned && (
                  <span className="absolute top-0.5 right-0.5 z-20 px-1 py-0.5 rounded bg-slate-800 text-white text-[8px] font-display font-bold leading-none pointer-events-none">
                    CLOAK
                  </span>
                )}

                {/* Move classification badge on destination square */}
                {classificationBadge && classificationBadge.square === sq && (
                  <span className="absolute -top-0.5 -right-0.5 sm:top-0.5 sm:right-0.5 z-30 pointer-events-none">
                    <ClassificationBadge
                      item={classificationBadge.config}
                      size="sm"
                      className="ring-2 ring-white/90 dark:ring-[#262421]"
                    />
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Smooth GPU-Accelerated Gliding Piece Animation Overlay */}
      {activeGlides.length > 0 && (
        <div className="absolute inset-0 pointer-events-none z-[25]" aria-hidden="true">
          {activeGlides.map((glide) => {
            const fromPos = squareToGridPos(glide.fromSq, flipped);
            const toPos = squareToGridPos(glide.toSq, flipped);
            if (!fromPos || !toPos) return null;
            const pos = glide.started ? toPos : fromPos;
            return (
              <div
                key={glide.id}
                className="absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center will-change-transform motion-reduce:transition-none"
                style={{
                  transform: `translate3d(${pos.col * 100}%, ${pos.row * 100}%, 0)`,
                  transition: glide.started
                    ? 'transform 185ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'none',
                }}
              >
                <span className="w-[88%] h-[88%] flex items-center justify-center drop-shadow-sm">
                  <ChessPieceSvg type={glide.type} color={glide.color} />
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Engine best-move & threat arrows SVG overlay */}
      {arrows.length > 0 && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
          aria-hidden="true"
        >
          {arrows.map((arrow, idx) => {
            const start = squareToCoords(arrow.from, flipped);
            const end = squareToCoords(arrow.to, flipped);
            if (!start || !end) return null;
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const len = Math.hypot(dx, dy);
            if (len < 0.1) return null;

            const ux = dx / len;
            const uy = dy / len;
            const headLen = 4.2;
            const shaftEndX = end.x - ux * headLen;
            const shaftEndY = end.y - uy * headLen;
            const perpX = -uy;
            const perpY = ux;

            const headP1 = `${end.x},${end.y}`;
            const headP2 = `${shaftEndX + perpX * 2.7},${shaftEndY + perpY * 2.7}`;
            const headP3 = `${shaftEndX - perpX * 2.7},${shaftEndY - perpY * 2.7}`;

            return (
              <g key={`${arrow.from}-${arrow.to}-${idx}`} opacity="0.82">
                <line
                  x1={start.x + ux * 2.2}
                  y1={start.y + uy * 2.2}
                  x2={shaftEndX + ux * 0.4}
                  y2={shaftEndY + uy * 0.4}
                  stroke={arrow.color}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <polygon points={`${headP1} ${headP2} ${headP3}`} fill={arrow.color} />
              </g>
            );
          })}
        </svg>
      )}

      {/* Pawn Promotion Picker Modal */}
      {pendingPromotion && (
        <div
          className="absolute inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setPendingPromotion(null)}
        >
          <div
            className="bg-white dark:bg-[#302e2b] rounded-xl p-3.5 shadow-2xl border border-black/10 dark:border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-display font-semibold text-center text-[#5c5955] dark:text-[#b8b4ad] mb-2.5">
              Choose promotion piece
            </p>
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    onMove?.(pendingPromotion.from, pendingPromotion.to, promo);
                    setPendingPromotion(null);
                    setSelectedSquare(null);
                  }}
                  className="w-14 h-14 p-1.5 rounded-lg bg-[#f4f3ef] dark:bg-[#262421] hover:bg-[#81b64c]/25 active:scale-95 border border-black/10 dark:border-white/10 transition-all cursor-pointer touch-manipulation"
                  aria-label={`Promote to ${PIECE_NAMES[promo]}`}
                >
                  <ChessPieceSvg type={promo} color={pendingPromotion.color} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
