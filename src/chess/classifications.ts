import { Chess } from 'chess.js';
import type {
  ClassificationConfigMap,
  MoveClassificationKey,
  PieceColor,
} from '../types/chess';

export const CLASSIFICATION_ORDER: MoveClassificationKey[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

export const DEFAULT_CLASSIFICATIONS: ClassificationConfigMap = {
  brilliant: {
    key: 'brilliant',
    label: 'Brilliant',
    symbol: '!!',
    color: '#1baca6',
    textColor: '#ffffff',
    description:
      'An exceptional tactical sacrifice or difficult-to-find resource that seizes or preserves a strong advantage.',
    maxCpLoss: 12,
    enabled: true,
  },
  great: {
    key: 'great',
    label: 'Great',
    symbol: '!',
    color: '#5c8bb0',
    textColor: '#ffffff',
    description:
      'A critical move that finds the only strong continuation or saving defense in a demanding position.',
    maxCpLoss: 12,
    enabled: true,
  },
  best: {
    key: 'best',
    label: 'Best',
    symbol: '★',
    color: '#81b64c',
    textColor: '#ffffff',
    description: 'Matches the engine’s strongest available move or evaluation within minimal tolerance.',
    maxCpLoss: 15,
    enabled: true,
  },
  excellent: {
    key: 'excellent',
    label: 'Excellent',
    symbol: '👍',
    color: '#96bc4b',
    textColor: '#ffffff',
    description: 'A very strong move with negligible evaluation loss.',
    maxCpLoss: 30,
    enabled: true,
  },
  good: {
    key: 'good',
    label: 'Good',
    symbol: '✓',
    color: '#95af8a',
    textColor: '#ffffff',
    description: 'A sound move that keeps the position healthy without noticeable damage.',
    maxCpLoss: 72,
    enabled: true,
  },
  book: {
    key: 'book',
    label: 'Book',
    symbol: '📖',
    color: '#a88865',
    textColor: '#ffffff',
    description: 'An established move belonging to a recognized opening theory sequence.',
    enabled: true,
  },
  inaccuracy: {
    key: 'inaccuracy',
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f7c631',
    textColor: '#1f1d1a',
    description: 'Makes the position noticeably worse without constituting a serious mistake.',
    maxCpLoss: 115,
    enabled: true,
  },
  mistake: {
    key: 'mistake',
    label: 'Mistake',
    symbol: '?',
    color: '#e6912c',
    textColor: '#ffffff',
    description: 'Causes a substantial deterioration in the position.',
    maxCpLoss: 210,
    enabled: true,
  },
  miss: {
    key: 'miss',
    label: 'Miss',
    symbol: '✕',
    color: '#ff7769',
    textColor: '#ffffff',
    description:
      'Overlooks an important winning continuation, tactical punishment, or decisive advantage.',
    enabled: true,
  },
  blunder: {
    key: 'blunder',
    label: 'Blunder',
    symbol: '??',
    color: '#ca3431',
    textColor: '#ffffff',
    description:
      'A serious error that causes major evaluation deterioration, drops decisive material, or allows a decisive tactic.',
    enabled: true,
  },
};

/**
 * Expected win percentage (0..100) from a specific player's perspective.
 * Handles terminal checkmate winners, forced mates, and standard centipawn scores cleanly.
 */
export function evalToWinPercent(
  scoreCp: number,
  mateIn: number | null,
  perspective: PieceColor,
  checkmateWinner: PieceColor | null = null
): number {
  if (checkmateWinner !== null) {
    return checkmateWinner === perspective ? 100 : 0;
  }

  const sign = perspective === 'w' ? 1 : -1;
  if (mateIn !== null) {
    if (mateIn === 0) {
      // Defensive fallback if mateIn === 0 ever appears from external data
      return scoreCp * sign >= 0 ? 100 : 0;
    }
    return mateIn * sign > 0 ? 100 : 0;
  }

  const cp = Math.max(-1500, Math.min(1500, scoreCp * sign));
  const win = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  return Math.max(0, Math.min(100, win));
}

/**
 * Converts a centipawn delta from an equal (0.0) baseline into its equivalent win-percent drop,
 * allowing user-configured `maxCpLoss` settings to scale cleanly with the win-probability curve.
 */
function cpThresholdToWinDrop(cpThreshold: number): number {
  const equalWin = 50;
  const shiftedWin = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * -Math.max(0, cpThreshold))) - 1);
  return Math.max(0.5, equalWin - shiftedWin);
}

/**
 * Single move accuracy (0..100) based on win-percentage drop.
 */
export function moveAccuracyFromWinDrop(winDrop: number): number {
  if (winDrop <= 0) return 100;
  const raw = 103.1668 * Math.exp(-0.04354 * winDrop) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

/**
 * Aggregate accuracy for a player's moves in a game.
 */
export function computeGameAccuracy(winDrops: number[]): number {
  if (winDrops.length === 0) return 100;
  const scores = winDrops.map(moveAccuracyFromWinDrop);
  const avg = scores.reduce((acc, s) => acc + s, 0) / scores.length;
  return Math.round(avg * 10) / 10;
}

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function calculateMaterialBalance(fen: string): { white: number; black: number; diff: number } {
  const boardPart = fen.split(' ')[0];
  let white = 0;
  let black = 0;
  for (const ch of boardPart) {
    if (ch >= 'A' && ch <= 'Z') {
      white += PIECE_VALUES[ch.toLowerCase()] ?? 0;
    } else if (ch >= 'a' && ch <= 'z') {
      black += PIECE_VALUES[ch] ?? 0;
    }
  }
  return { white, black, diff: white - black };
}

export interface ClassificationInput {
  color: PieceColor;
  playedUci: string;
  playedSan: string;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  /** White-perspective centipawns before move */
  evalBeforeCp: number;
  /** White-perspective mate before move */
  mateBefore: number | null;
  /** White-perspective centipawns after move */
  evalAfterCp: number;
  /** White-perspective mate after move */
  mateAfter: number | null;
  /** Terminal checkmate winner right after the played move, if checkmate occurred */
  checkmateWinnerAfter?: PieceColor | null;
  /** Same-depth 2nd-best move eval (White perspective) */
  secondBestEvalCp: number | null;
  secondBestMateIn?: number | null;
  /** Same-depth root eval of the played move if it appeared in MultiPV at fenBefore */
  playedMoveRootEvalCp?: number | null;
  playedMoveRootMateIn?: number | null;
  fenBefore: string;
  fenAfter: string;
  isBookMove: boolean;
  legalMoveCount: number;
  /** Context from the immediately preceding opponent move */
  isRecapture?: boolean;
  prevMoveWasError?: boolean;
  config: ClassificationConfigMap;
}

export interface ClassificationResult {
  classification: MoveClassificationKey;
  cpLoss: number;
  winPercentBefore: number;
  winPercentAfter: number;
  winPercentDrop: number;
  shortNote: string;
}

export function classifyMove(input: ClassificationInput): ClassificationResult {
  const {
    color,
    playedUci,
    playedSan,
    bestMoveUci,
    bestMoveSan,
    evalBeforeCp,
    mateBefore,
    evalAfterCp,
    mateAfter,
    checkmateWinnerAfter = null,
    secondBestEvalCp,
    secondBestMateIn = null,
    playedMoveRootEvalCp = null,
    playedMoveRootMateIn = null,
    fenBefore,
    fenAfter,
    isBookMove,
    legalMoveCount,
    isRecapture = false,
    prevMoveWasError = false,
    config,
  } = input;

  // Always normalize to the MOVER's perspective (+ = good for mover, - = bad for mover)
  const sign = color === 'w' ? 1 : -1;
  const moverEvalBefore = evalBeforeCp * sign;
  const moverEvalAfter = evalAfterCp * sign;

  const isExactBest = bestMoveUci !== null && playedUci === bestMoveUci;
  const deliveredCheckmate = checkmateWinnerAfter === color;

  const hadForcedMateForMover = mateBefore !== null && mateBefore * sign > 0;
  const stillHasForcedMateForMover =
    deliveredCheckmate || (mateAfter !== null && mateAfter * sign > 0);
  const alreadyFacingMate = mateBefore !== null && mateBefore * sign < 0;
  const allowedMateAgainstMover =
    (checkmateWinnerAfter !== null && checkmateWinnerAfter !== color) ||
    (mateAfter !== null && mateAfter * sign < 0);

  const winPercentBefore = evalToWinPercent(evalBeforeCp, mateBefore, color, null);
  const winPercentAfter = evalToWinPercent(evalAfterCp, mateAfter, color, checkmateWinnerAfter);

  // Use consistent same-depth root comparison when the played move is already in MultiPV
  // and no new mate discrepancy was discovered at fenAfter.
  let effectiveWinDrop = Math.max(0, Math.round((winPercentBefore - winPercentAfter) * 10) / 10);
  let rawCpLoss = Math.max(0, Math.round(moverEvalBefore - moverEvalAfter));

  if (deliveredCheckmate) {
    effectiveWinDrop = 0;
    rawCpLoss = 0;
  } else if (isExactBest && !allowedMateAgainstMover) {
    // Playing Stockfish's exact #1 move has 0 true centipawn loss (prevents 1-ply horizon jitter)
    effectiveWinDrop = 0;
    rawCpLoss = 0;
  } else if (
    playedMoveRootEvalCp !== null &&
    !allowedMateAgainstMover &&
    !(hadForcedMateForMover && !stillHasForcedMateForMover)
  ) {
    const rootWinAfter = evalToWinPercent(
      playedMoveRootEvalCp,
      playedMoveRootMateIn,
      color,
      checkmateWinnerAfter
    );
    const rootWinDrop = Math.max(0, Math.round((winPercentBefore - rootWinAfter) * 10) / 10);
    const rootCpLoss = Math.max(0, Math.round(moverEvalBefore - playedMoveRootEvalCp * sign));
    // Take the tighter of root-level MultiPV diff and child-level diff to prevent false penalties
    effectiveWinDrop = Math.min(effectiveWinDrop, rootWinDrop);
    rawCpLoss = Math.min(rawCpLoss, rootCpLoss);
  }

  const cpLoss = Math.min(rawCpLoss, 1500);
  const winPercentDrop = effectiveWinDrop;

  // Compute 2nd-best move gap (for Brilliant & Great uniqueness checks)
  const hasSecondAlternative = legalMoveCount > 1 && (secondBestEvalCp !== null || secondBestMateIn !== null);
  const secondBestWinPercent = hasSecondAlternative
    ? evalToWinPercent(secondBestEvalCp ?? 0, secondBestMateIn, color, null)
    : null;
  const secondBestWinGap =
    secondBestWinPercent !== null ? Math.max(0, winPercentAfter - secondBestWinPercent) : 0;
  const secondBestCpGap =
    hasSecondAlternative && secondBestEvalCp !== null
      ? Math.round(moverEvalBefore - secondBestEvalCp * sign)
      : 0;

  // 1. BOOK MOVE
  // Strictly recognized opening theory, and never hiding a real tactical error
  if (isBookMove && config.book.enabled && winPercentDrop < 8.5 && cpLoss < 95 && !allowedMateAgainstMover) {
    return {
      classification: 'book',
      cpLoss: 0,
      winPercentBefore,
      winPercentAfter,
      winPercentDrop: 0,
      shortNote: `${playedSan} is an established opening book move.`,
    };
  }

  // 2. BLUNDER (Serious error that damages the player's OWN position)
  // Checked BEFORE Miss so throwing a winning position all the way into a LOST position is a Blunder, not a Miss!
  const allowedNewForcedMate = allowedMateAgainstMover && !alreadyFacingMate;
  const collapsedFromPlayableToLosing =
    winPercentBefore >= 42 && winPercentAfter <= 32 && winPercentDrop >= 16;
  const threwWinIntoLoss =
    winPercentBefore >= 68 && winPercentAfter < 38 && moverEvalAfter <= -120;
  const severeCollapseIntoWorse =
    winPercentDrop >= 20 && (winPercentAfter < 40 || moverEvalAfter <= -150);
  const worsenedFromBadToHopeless =
    winPercentBefore >= 18 && winPercentDrop >= 18 && moverEvalAfter <= -380;

  if (
    !isExactBest &&
    !deliveredCheckmate &&
    (allowedNewForcedMate ||
      collapsedFromPlayableToLosing ||
      threwWinIntoLoss ||
      severeCollapseIntoWorse ||
      worsenedFromBadToHopeless)
  ) {
    let shortNote: string;
    if (allowedNewForcedMate) {
      shortNote = `${playedSan} is a blunder that allows a forced checkmate${
        bestMoveSan ? `; ${bestMoveSan} was required.` : '.'
      }`;
    } else if (threwWinIntoLoss) {
      shortNote = `${playedSan} blunders away a winning position into a lost one${
        bestMoveSan ? `; ${bestMoveSan} kept the win.` : '.'
      }`;
    } else if (winPercentBefore >= 45 && winPercentBefore <= 58 && winPercentAfter <= 32) {
      shortNote = `${playedSan} turns a level position into a losing one${
        bestMoveSan ? `; ${bestMoveSan} was much better.` : '.'
      }`;
    } else {
      shortNote = bestMoveSan
        ? `${playedSan} is a blunder that severely damages your position; ${bestMoveSan} was needed.`
        : `${playedSan} is a serious blunder that damages your position.`;
    }

    return {
      classification: 'blunder',
      cpLoss,
      winPercentBefore,
      winPercentAfter,
      winPercentDrop,
      shortNote,
    };
  }

  // 3. MISS (Failed to seize a clear winning opportunity / mate / decisive advantage WITHOUT becoming lost)
  const missedForcedMateSafely =
    hadForcedMateForMover &&
    !stillHasForcedMateForMover &&
    moverEvalAfter < 450 &&
    winPercentAfter >= 42 &&
    moverEvalAfter >= -60;

  const threwWinningToEqual =
    winPercentBefore >= 68 &&
    winPercentAfter >= 42 &&
    winPercentAfter <= 65 &&
    moverEvalAfter >= -60 &&
    winPercentDrop >= 15;

  const missedOpponentBlunderPunishment =
    prevMoveWasError &&
    winPercentBefore >= 66 &&
    winPercentAfter >= 44 &&
    winPercentDrop >= 13;

  if (
    config.miss.enabled &&
    !isExactBest &&
    !deliveredCheckmate &&
    (missedForcedMateSafely || threwWinningToEqual || missedOpponentBlunderPunishment)
  ) {
    let shortNote: string;
    if (missedForcedMateSafely) {
      shortNote = bestMoveSan
        ? `${playedSan} missed a forced checkmate starting with ${bestMoveSan}.`
        : `${playedSan} missed a forced checkmate opportunity.`;
    } else if (winPercentAfter <= 56 && winPercentBefore >= 70) {
      shortNote = bestMoveSan
        ? `${playedSan} lets a winning position slip into equality; ${bestMoveSan} kept a decisive edge.`
        : `${playedSan} lets a winning position slip into a draw.`;
    } else {
      shortNote = bestMoveSan
        ? `${playedSan} missed a strong winning opportunity with ${bestMoveSan}.`
        : `${playedSan} missed a clear tactical opportunity.`;
    }

    return {
      classification: 'miss',
      cpLoss,
      winPercentBefore,
      winPercentAfter,
      winPercentDrop,
      shortNote,
    };
  }

  // 4. BRILLIANT MOVE
  // Genuine tactical sacrifice (not a simple recapture, not an only legal move, not already trivially winning)
  const brilliantMaxCp = config.brilliant.maxCpLoss ?? 12;
  const isSoleMateFindingSacrifice =
    stillHasForcedMateForMover &&
    !deliveredCheckmate &&
    hasSecondAlternative &&
    (secondBestMateIn === null || secondBestMateIn * sign <= 0);

  if (
    config.brilliant.enabled &&
    legalMoveCount > 1 &&
    !isRecapture &&
    (isExactBest || (winPercentDrop <= 1.0 && cpLoss <= brilliantMaxCp)) &&
    ((winPercentBefore < 88 && moverEvalBefore < 500) || isSoleMateFindingSacrifice) &&
    (winPercentAfter >= 55 || stillHasForcedMateForMover)
  ) {
    const isGenuineSacrifice = detectGenuineSacrifice(fenBefore, fenAfter, playedUci, color);
    const isCriticalChoice =
      secondBestWinGap >= 10 || secondBestCpGap >= 95 || isSoleMateFindingSacrifice;

    if (isGenuineSacrifice && isCriticalChoice) {
      return {
        classification: 'brilliant',
        cpLoss: isExactBest ? 0 : cpLoss,
        winPercentBefore,
        winPercentAfter,
        winPercentDrop: isExactBest ? 0 : winPercentDrop,
        shortNote: `${playedSan} is a brilliant sacrifice that finds a decisive tactical resource.`,
      };
    }
  }

  // 5. GREAT MOVE
  // Critical only-strong-move in a demanding position (never a trivial recapture or only legal move)
  const greatMaxCp = config.great.maxCpLoss ?? 12;
  if (
    config.great.enabled &&
    legalMoveCount > 1 &&
    !isRecapture &&
    (isExactBest || (winPercentDrop <= 1.0 && cpLoss <= greatMaxCp)) &&
    winPercentAfter >= 42 &&
    moverEvalBefore < 600
  ) {
    const isOnlySavingMove =
      secondBestWinPercent !== null &&
      secondBestWinPercent <= 38 &&
      winPercentAfter >= 46 &&
      secondBestWinGap >= 14;
    const isOnlyWinningMove =
      secondBestWinPercent !== null &&
      secondBestWinPercent <= 54 &&
      winPercentAfter >= 66 &&
      secondBestWinGap >= 15;
    const isSoleForcedMate =
      stillHasForcedMateForMover &&
      !deliveredCheckmate &&
      hasSecondAlternative &&
      (secondBestMateIn === null || secondBestMateIn * sign <= 0) &&
      secondBestWinPercent !== null &&
      secondBestWinPercent < 80;

    // Guard against trivial 2-move check evasions where the other king step is an obvious blunder
    const isTrivialCheckEscape = isTrivialCheckEvasion(fenBefore, legalMoveCount);

    if (!isTrivialCheckEscape && (isOnlySavingMove || isOnlyWinningMove || isSoleForcedMate)) {
      const reason = isSoleForcedMate
        ? `${playedSan} finds the only forcing checkmate continuation.`
        : isOnlySavingMove
          ? `${playedSan} finds the only critical defensive resource to hold the position.`
          : `${playedSan} finds the only strong move to seize a clear advantage.`;

      return {
        classification: 'great',
        cpLoss: isExactBest ? 0 : cpLoss,
        winPercentBefore,
        winPercentAfter,
        winPercentDrop: isExactBest ? 0 : winPercentDrop,
        shortNote: reason,
      };
    }
  }

  // Compute win-probability ceilings aligned with the user's configured maxCpLoss settings
  const bestMaxCp = config.best.maxCpLoss ?? 15;
  const excellentMaxCp = config.excellent.maxCpLoss ?? 30;
  const goodMaxCp = config.good.maxCpLoss ?? 65;
  const inaccuracyMaxCp = config.inaccuracy.maxCpLoss ?? 115;
  const mistakeMaxCp = config.mistake.maxCpLoss ?? 210;

  const bestMaxWinDrop = Math.max(1.0, cpThresholdToWinDrop(bestMaxCp));
  const excellentMaxWinDrop = Math.max(2.5, cpThresholdToWinDrop(excellentMaxCp));
  const goodMaxWinDrop = Math.max(5.5, cpThresholdToWinDrop(goodMaxCp));
  const inaccuracyMaxWinDrop = Math.max(10.0, cpThresholdToWinDrop(inaccuracyMaxCp));
  const mistakeMaxWinDrop = Math.max(17.5, cpThresholdToWinDrop(mistakeMaxCp));

  // 6. BEST MOVE
  // Matches engine's top move or equals best evaluation within tight tolerance
  if (
    config.best.enabled &&
    (deliveredCheckmate ||
      isExactBest ||
      (winPercentDrop <= bestMaxWinDrop &&
        cpLoss <= bestMaxCp + 5 &&
        (!hadForcedMateForMover || stillHasForcedMateForMover)))
  ) {
    const note =
      legalMoveCount === 1
        ? `${playedSan} is the only legal move and matches the best available evaluation.`
        : deliveredCheckmate
          ? `${playedSan} delivers checkmate.`
          : `${playedSan} is the strongest move in the position.`;

    return {
      classification: 'best',
      cpLoss: isExactBest || deliveredCheckmate ? 0 : cpLoss,
      winPercentBefore,
      winPercentAfter,
      winPercentDrop: isExactBest || deliveredCheckmate ? 0 : winPercentDrop,
      shortNote: note,
    };
  }

  // 7. EXCELLENT MOVE
  if (
    config.excellent.enabled &&
    winPercentDrop <= excellentMaxWinDrop &&
    (!hadForcedMateForMover || stillHasForcedMateForMover)
  ) {
    return {
      classification: 'excellent',
      cpLoss,
      winPercentBefore,
      winPercentAfter,
      winPercentDrop,
      shortNote: bestMoveSan
        ? `${playedSan} is a very strong move, nearly equal to ${bestMoveSan}.`
        : `${playedSan} is an excellent continuation.`,
    };
  }

  // 8. GOOD MOVE
  if (
    config.good.enabled &&
    winPercentDrop <= goodMaxWinDrop &&
    (!hadForcedMateForMover || stillHasForcedMateForMover)
  ) {
    return {
      classification: 'good',
      cpLoss,
      winPercentBefore,
      winPercentAfter,
      winPercentDrop,
      shortNote: bestMoveSan
        ? `${playedSan} is a sound move, though ${bestMoveSan} kept slightly more pressure.`
        : `${playedSan} is a solid, playable move.`,
    };
  }

  // 9. INACCURACY
  if (config.inaccuracy.enabled && winPercentDrop <= inaccuracyMaxWinDrop) {
    return {
      classification: 'inaccuracy',
      cpLoss,
      winPercentBefore,
      winPercentAfter,
      winPercentDrop,
      shortNote: bestMoveSan
        ? `${playedSan} is an inaccuracy; ${bestMoveSan} maintained a better position.`
        : `${playedSan} makes the position noticeably less accurate.`,
    };
  }

  // 10. MISTAKE
  if (config.mistake.enabled && winPercentDrop <= mistakeMaxWinDrop) {
    return {
      classification: 'mistake',
      cpLoss,
      winPercentBefore,
      winPercentAfter,
      winPercentDrop,
      shortNote: bestMoveSan
        ? `${playedSan} is a mistake that weakens your position; ${bestMoveSan} was much stronger.`
        : `${playedSan} causes a substantial deterioration in the position.`,
    };
  }

  // 11. BLUNDER (fallback for any extreme drop > mistake threshold)
  return {
    classification: 'blunder',
    cpLoss,
    winPercentBefore,
    winPercentAfter,
    winPercentDrop,
    shortNote: bestMoveSan
      ? `${playedSan} is a blunder; ${bestMoveSan} was needed to avoid a severe loss of advantage.`
      : `${playedSan} is a serious blunder.`,
  };
}

/**
 * Checks whether the position before the move is a simple check evasion with only 2-3 king moves
 * so standard forced-looking king sidesteps aren't inflated to "Great".
 */
function isTrivialCheckEvasion(fenBefore: string, legalMoveCount: number): boolean {
  if (legalMoveCount > 3) return false;
  try {
    const chess = new Chess(fenBefore);
    if (!chess.inCheck()) return false;
    const moves = chess.moves({ verbose: true });
    // If every legal move is simply a king step, don't call it "Great"
    return moves.every((m) => m.piece === 'k');
  } catch {
    return false;
  }
}

/**
 * Verifies a genuine material sacrifice:
 * Either (A) the moved non-pawn piece lands on a square where the opponent can legally capture it
 * for a net material gain >= 2 points (exchange sacrifice or full piece/queen sacrifice), OR
 * (B) the mover intentionally leaves another higher-value piece (N/B/R/Q) hanging to a cheaper/undefended
 * opponent capture while executing a counter-tactic.
 */
function detectGenuineSacrifice(
  fenBefore: string,
  fenAfter: string,
  uci: string,
  mover: PieceColor
): boolean {
  try {
    const before = new Chess(fenBefore);
    const after = new Chess(fenAfter);
    const opponent: PieceColor = mover === 'w' ? 'b' : 'w';

    const from = uci.slice(0, 2) as Parameters<Chess['get']>[0];
    const to = uci.slice(2, 4) as Parameters<Chess['get']>[0];
    const movedPiece = before.get(from);
    if (!movedPiece || movedPiece.type === 'k') return false;

    const capturedPiece = before.get(to);
    const immediateGain = capturedPiece ? (PIECE_VALUES[capturedPiece.type] ?? 0) : 0;

    // Check all opponent legal captures in `fenAfter`
    const oppCaptures = after.moves({ verbose: true }).filter((m) => Boolean(m.captured));

    for (const cap of oppCaptures) {
      const victimType = cap.captured!;
      const victimVal = PIECE_VALUES[victimType] ?? 0;
      const attackerVal = PIECE_VALUES[cap.piece] ?? 0;
      if (victimVal < 3) continue; // Pawn sacrifices alone are handled conservatively

      const targetSquare = cap.to as Parameters<Chess['get']>[0];
      const isDefendedByMover = after.isAttacked(targetSquare, mover);

      // Case A: The moved piece itself is placed en prise on `to`
      // Counts as a genuine sacrifice if either undefended OR opponent can capture with a cheaper piece
      // (e.g., Knight sacrificed for a pawn where pawn captures Knight: victimVal=3, immediateGain=1 -> risk=2)
      if (cap.to === to) {
        const materialRisked = victimVal - immediateGain;
        const opponentWinsMaterial = !isDefendedByMover || attackerVal < victimVal;
        if (opponentWinsMaterial && materialRisked >= 2) {
          return true;
        }
      }

      // Case B: Another piece (not the one that just moved) is left en prise for a counter-attack
      if (cap.to !== to) {
        const netLossIfTaken = isDefendedByMover ? victimVal - attackerVal : victimVal;
        const overallNetSacrifice = netLossIfTaken - immediateGain;
        if (overallNetSacrifice >= 3) {
          const wasAttackedBefore = before.isAttacked(targetSquare, opponent);
          if (wasAttackedBefore || !isDefendedByMover) {
            return true;
          }
        }
      }
    }

    return false;
  } catch {
    return false;
  }
}

export function formatEvalScore(
  scoreCp: number,
  mateIn: number | null,
  checkmateWinner: PieceColor | null = null
): string {
  if (checkmateWinner !== null) {
    return checkmateWinner === 'w' ? '1-0' : '0-1';
  }
  if (mateIn !== null) {
    if (mateIn === 0) return '#';
    return mateIn > 0 ? `M${mateIn}` : `-M${Math.abs(mateIn)}`;
  }
  const pawns = scoreCp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return pawns > 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

export function createEmptyCounts(): Record<MoveClassificationKey, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}
