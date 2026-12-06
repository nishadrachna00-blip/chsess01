import { Chess } from 'chess.js';
import type {
  AnalyzedGame,
  ClassificationConfigMap,
  GameHeaders,
  PieceColor,
  PositionEval,
  ReviewedMove,
} from '../types/chess';
import {
  classifyMove,
  computeGameAccuracy,
  createEmptyCounts,
  evalToWinPercent,
} from './classifications';
import { identifyOpening } from './openings';
import { StockfishWorkerClient } from './stockfishEngine';

export const CURRENT_ANALYSIS_VERSION = 2;

export interface ReviewProgress {
  currentPly: number;
  totalPlies: number;
  percent: number;
  statusText: string;
}

export interface ParsedPgnMove {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  san: string;
  uci: string;
  from: string;
  to: string;
  piece: string;
  captured?: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
  legalMoveCount: number;
  isCheck: boolean;
  isCheckmate: boolean;
  isCapture: boolean;
  isCastle: boolean;
}

export interface ParsedPgnResult {
  initialFen: string;
  headers: GameHeaders;
  moves: ParsedPgnMove[];
  cleanPgn: string;
}

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * Parses a PGN string cleanly, preserving custom FEN headers if present,
 * and produces a verified sequence of legal moves with exact before/after FENs.
 */
export function parsePgnToMoves(pgnInput: string): ParsedPgnResult {
  const trimmed = pgnInput.trim();
  if (!trimmed) {
    throw new Error('PGN input is empty. Paste a valid PGN or move list to analyze.');
  }

  const chess = new Chess();
  try {
    chess.loadPgn(trimmed);
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Could not parse PGN: ${err.message}`
        : 'Invalid PGN format. Please check the move notation.'
    );
  }

  const rawHeaders = chess.getHeaders();
  const initialFen = rawHeaders['FEN'] || DEFAULT_START_FEN;

  const verboseHistory = chess.history({ verbose: true });
  if (verboseHistory.length === 0) {
    throw new Error('No moves found in the provided PGN.');
  }

  const replay = new Chess(initialFen);
  const moves: ParsedPgnMove[] = [];

  for (let i = 0; i < verboseHistory.length; i++) {
    const m = verboseHistory[i];
    const fenBefore = replay.fen();
    const legalMoveCount = replay.moves().length;
    const executed = replay.move({
      from: m.from,
      to: m.to,
      promotion: m.promotion,
    });
    if (!executed) {
      throw new Error(`Illegal move encountered at ply ${i + 1}: ${m.san}`);
    }
    const fenAfter = replay.fen();
    const uci = `${executed.from}${executed.to}${executed.promotion ?? ''}`;
    const moveNumber = Math.floor(i / 2) + 1;

    moves.push({
      ply: i + 1,
      moveNumber,
      color: executed.color,
      san: executed.san,
      uci,
      from: executed.from,
      to: executed.to,
      piece: executed.piece,
      captured: executed.captured,
      promotion: executed.promotion,
      fenBefore,
      fenAfter,
      legalMoveCount,
      isCheck: replay.inCheck(),
      isCheckmate: replay.isCheckmate(),
      isCapture: Boolean(executed.captured) || executed.flags.includes('e'),
      isCastle: executed.flags.includes('k') || executed.flags.includes('q'),
    });
  }

  const rawResult = rawHeaders['Result'];
  let result: GameHeaders['result'] =
    rawResult === '1-0' || rawResult === '0-1' || rawResult === '1/2-1/2' ? rawResult : '*';

  if (result === '*' && replay.isCheckmate()) {
    result = replay.turn() === 'w' ? '0-1' : '1-0';
  } else if (result === '*' && replay.isDraw()) {
    result = '1/2-1/2';
  }

  const headers: GameHeaders = {
    white: rawHeaders['White'] && rawHeaders['White'] !== '?' ? rawHeaders['White'] : 'White',
    black: rawHeaders['Black'] && rawHeaders['Black'] !== '?' ? rawHeaders['Black'] : 'Black',
    whiteElo:
      rawHeaders['WhiteElo'] && rawHeaders['WhiteElo'] !== '?' ? rawHeaders['WhiteElo'] : undefined,
    blackElo:
      rawHeaders['BlackElo'] && rawHeaders['BlackElo'] !== '?' ? rawHeaders['BlackElo'] : undefined,
    result,
    date:
      rawHeaders['Date'] && rawHeaders['Date'] !== '????.??.??'
        ? rawHeaders['Date']
        : new Date().toISOString().slice(0, 10),
    event:
      rawHeaders['Event'] && rawHeaders['Event'] !== '?'
        ? rawHeaders['Event']
        : 'Personal Analysis',
    eco: rawHeaders['ECO'],
    opening: rawHeaders['Opening'],
  };

  return {
    initialFen,
    headers,
    moves,
    cleanPgn: chess.pgn(),
  };
}

/**
 * Helper: extracts 2nd-best line info and optional root eval for the played move
 * from a MultiPV PositionEval.
 */
function extractLineSignals(posEval: PositionEval, playedUci: string) {
  const primaryLine = posEval.lines[0];
  const secondLine = posEval.lines[1];

  let secondBestEvalCp: number | null = null;
  let secondBestMateIn: number | null = null;
  if (secondLine) {
    secondBestMateIn = secondLine.mateIn;
    if (secondLine.mateIn !== null) {
      secondBestEvalCp = secondLine.mateIn > 0 ? 10000 : -10000;
    } else {
      secondBestEvalCp = secondLine.scoreCp;
    }
  }

  const playedRootLine = posEval.lines.find((l) => l.pvUci[0] === playedUci) ?? null;
  let playedMoveRootEvalCp: number | null = null;
  let playedMoveRootMateIn: number | null = null;
  if (playedRootLine) {
    playedMoveRootMateIn = playedRootLine.mateIn;
    playedMoveRootEvalCp =
      playedRootLine.mateIn !== null
        ? playedRootLine.mateIn > 0
          ? 10000
          : -10000
        : playedRootLine.scoreCp;
  }

  return {
    primaryLine,
    secondBestEvalCp,
    secondBestMateIn,
    playedMoveRootEvalCp,
    playedMoveRootMateIn,
  };
}

/**
 * Runs full local Stockfish 19 WASM Game Review over every position in the game.
 * - Uses strict UCI `isready` barriers and `ucinewgame` isolation.
 * - MultiPV=3 for accurate top-move, alternative-move, and sacrifice/only-move verification.
 * - Automatically deepens critical positions (large swings, mate changes, or sharp tactics)
 *   to eliminate shallow-horizon misclassifications.
 * - Never fabricates results if Stockfish fails; surfaces explicit errors instead.
 */
export async function runFullGameReview(options: {
  pgn: string;
  depth: number;
  playerColor: PieceColor | 'both';
  classificationConfig: ClassificationConfigMap;
  existingGameId?: string;
  onProgress?: (p: ReviewProgress) => void;
  signal?: AbortSignal;
}): Promise<AnalyzedGame> {
  const {
    pgn,
    depth,
    playerColor,
    classificationConfig,
    existingGameId,
    onProgress,
    signal,
  } = options;
  const parsed = parsePgnToMoves(pgn);
  const totalPlies = parsed.moves.length;
  const baseDepth = Math.max(10, Math.min(20, depth));
  const criticalDepth = Math.min(18, baseDepth + 2);

  const engine = new StockfishWorkerClient();
  try {
    onProgress?.({
      currentPly: 0,
      totalPlies,
      percent: 2,
      statusText: 'Starting local Stockfish 19 WASM engine...',
    });

    await engine.warmup();
    await engine.newGame();

    const positionsToEval = [parsed.initialFen, ...parsed.moves.map((m) => m.fenAfter)];
    const evals: PositionEval[] = [];

    // Pass 1: Base-depth MultiPV=3 evaluation of every position
    for (let i = 0; i < positionsToEval.length; i++) {
      if (signal?.aborted) {
        throw new Error('Game review cancelled.');
      }

      const fen = positionsToEval[i];
      onProgress?.({
        currentPly: i,
        totalPlies,
        percent: Math.min(82, Math.round((i / positionsToEval.length) * 78) + 4),
        statusText:
          i === 0
            ? `Evaluating starting position (depth ${baseDepth})...`
            : `Analyzing move ${parsed.moves[i - 1].moveNumber}${
                parsed.moves[i - 1].color === 'w' ? '.' : '...'
              } ${parsed.moves[i - 1].san} (${i}/${totalPlies})`,
      });

      const posEval = await engine.evaluatePosition(fen, {
        depth: baseDepth,
        multiPv: 3,
      });
      evals.push(posEval);
    }

    // Pass 2: Adaptive Critical-Position Deepening
    // Identify positions with major swings, mate transitions, or large top-2 gaps
    if (criticalDepth > baseDepth) {
      const criticalIndices = new Set<number>();
      for (let i = 0; i < parsed.moves.length; i++) {
        const m = parsed.moves[i];
        const eb = evals[i];
        const ea = evals[i + 1];
        if (eb.isTerminal && ea.isTerminal) continue;

        const wBefore = evalToWinPercent(eb.scoreCp, eb.mateIn, m.color, eb.checkmateWinner ?? null);
        const wAfter = evalToWinPercent(ea.scoreCp, ea.mateIn, m.color, ea.checkmateWinner ?? null);
        const drop = Math.max(0, wBefore - wAfter);
        const mateChanged = (eb.mateIn !== null) !== (ea.mateIn !== null);

        const secondLine = eb.lines[1];
        const secondWin = secondLine
          ? evalToWinPercent(secondLine.scoreCp ?? 0, secondLine.mateIn, m.color, null)
          : wBefore;
        const onlyMoveGap = Math.max(0, wAfter - secondWin);

        if (drop >= 10 || mateChanged || (m.uci === eb.bestMoveUci && onlyMoveGap >= 12)) {
          if (!eb.isTerminal) criticalIndices.add(i);
          if (!ea.isTerminal) criticalIndices.add(i + 1);
        }
      }

      const criticalList = Array.from(criticalIndices).sort((a, b) => a - b);
      for (let idx = 0; idx < criticalList.length; idx++) {
        if (signal?.aborted) {
          throw new Error('Game review cancelled.');
        }
        const posIdx = criticalList[idx];
        onProgress?.({
          currentPly: totalPlies,
          totalPlies,
          percent: Math.min(98, 83 + Math.round(((idx + 1) / Math.max(1, criticalList.length)) * 14)),
          statusText: `Deepening critical position ${idx + 1}/${criticalList.length} (depth ${criticalDepth})...`,
        });

        const deeper = await engine.evaluatePosition(positionsToEval[posIdx], {
          depth: criticalDepth,
          multiPv: 3,
        });
        evals[posIdx] = deeper;
      }
    }

    // Pass 3: Classify every move sequentially with full game context
    const isStandardStart = parsed.initialFen.startsWith(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
    );
    const sanHistory: string[] = [];
    let bestOpeningName = parsed.headers.opening || 'Custom Position';
    let bestEcoCode = parsed.headers.eco || '';
    const reviewedMoves: ReviewedMove[] = [];

    for (let i = 0; i < parsed.moves.length; i++) {
      const m = parsed.moves[i];
      sanHistory.push(m.san);

      let isBookMove = false;
      let moveOpeningName: string | undefined;

      if (isStandardStart) {
        const openingMatch = identifyOpening(sanHistory);
        if (openingMatch) {
          bestOpeningName = openingMatch.name;
          bestEcoCode = openingMatch.eco;
          moveOpeningName = openingMatch.name;
          isBookMove = openingMatch.isExactBookPly;
        }
      }

      const evalBefore = evals[i];
      const evalAfter = evals[i + 1];
      const {
        primaryLine,
        secondBestEvalCp,
        secondBestMateIn,
        playedMoveRootEvalCp,
        playedMoveRootMateIn,
      } = extractLineSignals(evalBefore, m.uci);

      const prevMove = i > 0 ? parsed.moves[i - 1] : null;
      const prevReviewed = i > 0 ? reviewedMoves[i - 1] : null;
      const isRecapture = Boolean(prevMove && prevMove.isCapture && m.isCapture && m.to === prevMove.to);
      const prevMoveWasError = Boolean(
        prevReviewed &&
          (prevReviewed.classification === 'blunder' || prevReviewed.classification === 'mistake')
      );

      const result = classifyMove({
        color: m.color,
        playedUci: m.uci,
        playedSan: m.san,
        bestMoveUci: evalBefore.bestMoveUci,
        bestMoveSan: evalBefore.bestMoveSan,
        evalBeforeCp: evalBefore.scoreCp,
        mateBefore: evalBefore.mateIn,
        evalAfterCp: evalAfter.scoreCp,
        mateAfter: evalAfter.mateIn,
        checkmateWinnerAfter: evalAfter.checkmateWinner ?? null,
        secondBestEvalCp,
        secondBestMateIn,
        playedMoveRootEvalCp,
        playedMoveRootMateIn,
        fenBefore: m.fenBefore,
        fenAfter: m.fenAfter,
        isBookMove,
        legalMoveCount: m.legalMoveCount,
        isRecapture,
        prevMoveWasError,
        config: classificationConfig,
      });

      reviewedMoves.push({
        ply: m.ply,
        moveNumber: m.moveNumber,
        color: m.color,
        san: m.san,
        uci: m.uci,
        from: m.from,
        to: m.to,
        piece: m.piece,
        captured: m.captured,
        promotion: m.promotion,
        fenBefore: m.fenBefore,
        fenAfter: m.fenAfter,
        evalBeforeCp: evalBefore.scoreCp,
        mateBefore: evalBefore.mateIn,
        evalAfterCp: evalAfter.scoreCp,
        mateAfter: evalAfter.mateIn,
        checkmateWinnerAfter: evalAfter.checkmateWinner ?? null,
        bestMoveUci: evalBefore.bestMoveUci,
        bestMoveSan: evalBefore.bestMoveSan,
        bestLineSan: primaryLine?.pvSan ?? (evalBefore.bestMoveSan ? [evalBefore.bestMoveSan] : []),
        secondBestEvalCp,
        secondBestMateIn,
        analysisDepth: Math.max(evalBefore.depth, evalAfter.depth),
        cpLoss: result.cpLoss,
        winPercentBefore: result.winPercentBefore,
        winPercentAfter: result.winPercentAfter,
        winPercentDrop: result.winPercentDrop,
        classification: result.classification,
        shortNote: result.shortNote,
        openingName: moveOpeningName,
        isCheck: m.isCheck,
        isCheckmate: m.isCheckmate,
        isCapture: m.isCapture,
        isCastle: m.isCastle,
      });
    }

    onProgress?.({
      currentPly: totalPlies,
      totalPlies,
      percent: 100,
      statusText: 'Review complete!',
    });

    return buildAnalyzedGameSummary({
      id: existingGameId ?? `game_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      analysisVersion: CURRENT_ANALYSIS_VERSION,
      pgn: parsed.cleanPgn,
      initialFen: parsed.initialFen,
      headers: parsed.headers,
      playerColor,
      openingName:
        bestOpeningName === 'Custom Position' && isStandardStart
          ? 'Unclassified Opening'
          : bestOpeningName,
      ecoCode: bestEcoCode,
      depth: baseDepth,
      moves: reviewedMoves,
    });
  } finally {
    engine.dispose();
  }
}

export function buildAnalyzedGameSummary(
  base: Omit<AnalyzedGame, 'whiteAccuracy' | 'blackAccuracy' | 'whiteCounts' | 'blackCounts'>
): AnalyzedGame {
  const whiteCounts = createEmptyCounts();
  const blackCounts = createEmptyCounts();
  const whiteWinDrops: number[] = [];
  const blackWinDrops: number[] = [];

  for (const m of base.moves) {
    if (m.color === 'w') {
      whiteCounts[m.classification]++;
      if (m.classification !== 'book') {
        whiteWinDrops.push(m.winPercentDrop);
      }
    } else {
      blackCounts[m.classification]++;
      if (m.classification !== 'book') {
        blackWinDrops.push(m.winPercentDrop);
      }
    }
  }

  return {
    ...base,
    whiteAccuracy: computeGameAccuracy(whiteWinDrops),
    blackAccuracy: computeGameAccuracy(blackWinDrops),
    whiteCounts,
    blackCounts,
  };
}

/**
 * Re-applies updated classification logic or user thresholds to an already-analyzed game
 * instantaneously using its stored Stockfish evaluations (also cleanly migrates legacy data
 * that previously contained the removed 'forced' category).
 */
export function reclassifyAnalyzedGame(
  game: AnalyzedGame,
  config: ClassificationConfigMap
): AnalyzedGame {
  const isStandardStart = game.initialFen.startsWith(
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
  );
  const sanHistory: string[] = [];
  const updatedMoves: ReviewedMove[] = [];

  for (let idx = 0; idx < game.moves.length; idx++) {
    const m = game.moves[idx];
    sanHistory.push(m.san);
    let isBookMove = false;
    if (isStandardStart) {
      const match = identifyOpening(sanHistory);
      isBookMove = Boolean(match && match.isExactBookPly);
    }

    let legalMoveCount = 20;
    let checkmateWinnerAfter: PieceColor | null = m.checkmateWinnerAfter ?? null;
    try {
      const cBefore = new Chess(m.fenBefore);
      legalMoveCount = cBefore.moves().length;
      if (checkmateWinnerAfter === null && m.isCheckmate) {
        checkmateWinnerAfter = m.color;
      }
    } catch {
      // Fallback
    }

    const prevMove = idx > 0 ? game.moves[idx - 1] : null;
    const prevUpdated = idx > 0 ? updatedMoves[idx - 1] : null;
    const isRecapture = Boolean(prevMove && prevMove.isCapture && m.isCapture && m.to === prevMove.to);
    const prevMoveWasError = Boolean(
      prevUpdated &&
        (prevUpdated.classification === 'blunder' || prevUpdated.classification === 'mistake')
    );

    const res = classifyMove({
      color: m.color,
      playedUci: m.uci,
      playedSan: m.san,
      bestMoveUci: m.bestMoveUci,
      bestMoveSan: m.bestMoveSan,
      evalBeforeCp: m.evalBeforeCp,
      mateBefore: m.mateBefore,
      evalAfterCp: m.evalAfterCp,
      mateAfter: m.mateAfter,
      checkmateWinnerAfter,
      secondBestEvalCp: m.secondBestEvalCp,
      secondBestMateIn: m.secondBestMateIn ?? null,
      fenBefore: m.fenBefore,
      fenAfter: m.fenAfter,
      isBookMove,
      legalMoveCount,
      isRecapture,
      prevMoveWasError,
      config,
    });

    updatedMoves.push({
      ...m,
      checkmateWinnerAfter,
      cpLoss: res.cpLoss,
      winPercentBefore: res.winPercentBefore,
      winPercentAfter: res.winPercentAfter,
      winPercentDrop: res.winPercentDrop,
      classification: res.classification,
      shortNote: res.shortNote,
    });
  }

  return buildAnalyzedGameSummary({
    ...game,
    moves: updatedMoves,
  });
}
