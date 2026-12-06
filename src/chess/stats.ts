import type { AnalyzedGame, MoveClassificationKey, PieceColor, ReviewedMove } from '../types/chess';
import { createEmptyCounts } from './classifications';

export interface OpeningStatRow {
  openingName: string;
  ecoCode: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  avgAccuracy: number;
}

export interface PhaseStats {
  phase: 'Opening' | 'Middlegame' | 'Endgame';
  totalMoves: number;
  avgCpLoss: number;
  blunders: number;
  mistakes: number;
  inaccuracies: number;
  accuracyEstimate: number;
}

export interface AccuracyPoint {
  index: number;
  date: string;
  label: string;
  accuracy: number;
  blunders: number;
  opening: string;
}

export interface PersonalStatsSummary {
  totalGames: number;
  wins: number;
  losses: number;
  draws: number;
  unfinished: number;
  winRate: number;
  averageAccuracy: number;
  totalPlayerMoves: number;
  blundersPerGame: number;
  mistakesPerGame: number;
  inaccuraciesPerGame: number;
  missedWinsPerGame: number;
  classificationTotals: Record<MoveClassificationKey, number>;
  openingStats: OpeningStatRow[];
  phaseStats: PhaseStats[];
  progressSeries: AccuracyPoint[];
  tacticalWeaknessScore: number; // 0-100 health score derived from real blunders + misses
  positionalWeaknessScore: number; // 0-100 health score derived from inaccuracies + middlegame/endgame drift
  tacticalFindings: string[];
  positionalFindings: string[];
}

function getGamePhase(move: ReviewedMove, totalPlies: number): 'Opening' | 'Middlegame' | 'Endgame' {
  if (move.moveNumber <= 10) return 'Opening';
  if (move.ply >= Math.max(44, Math.floor(totalPlies * 0.72))) return 'Endgame';
  return 'Middlegame';
}

function getRelevantMoves(game: AnalyzedGame, colorFilter: PieceColor | 'all'): ReviewedMove[] {
  if (colorFilter === 'w') return game.moves.filter((m) => m.color === 'w');
  if (colorFilter === 'b') return game.moves.filter((m) => m.color === 'b');
  if (game.playerColor === 'w') return game.moves.filter((m) => m.color === 'w');
  if (game.playerColor === 'b') return game.moves.filter((m) => m.color === 'b');
  return game.moves;
}

function getGamePlayerAccuracy(game: AnalyzedGame, colorFilter: PieceColor | 'all'): number {
  if (colorFilter === 'w') return game.whiteAccuracy;
  if (colorFilter === 'b') return game.blackAccuracy;
  if (game.playerColor === 'w') return game.whiteAccuracy;
  if (game.playerColor === 'b') return game.blackAccuracy;
  return Math.round(((game.whiteAccuracy + game.blackAccuracy) / 2) * 10) / 10;
}

function getGameOutcomeForPlayer(
  game: AnalyzedGame,
  colorFilter: PieceColor | 'all'
): 'win' | 'loss' | 'draw' | 'unfinished' {
  const res = game.headers.result;
  if (res === '*') return 'unfinished';
  if (res === '1/2-1/2') return 'draw';
  const side: PieceColor =
    colorFilter === 'w' || colorFilter === 'b'
      ? colorFilter
      : game.playerColor === 'b'
        ? 'b'
        : 'w';
  if (side === 'w') return res === '1-0' ? 'win' : 'loss';
  return res === '0-1' ? 'win' : 'loss';
}

export function computePersonalStats(
  games: AnalyzedGame[],
  colorFilter: PieceColor | 'all' = 'all'
): PersonalStatsSummary {
  const filteredGames =
    colorFilter === 'all'
      ? games
      : games.filter((g) => g.playerColor === 'both' || g.playerColor === colorFilter);

  const sortedChronological = [...filteredGames].sort((a, b) => a.createdAt - b.createdAt);
  const totalGames = sortedChronological.length;

  const classificationTotals = createEmptyCounts();
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let unfinished = 0;
  let accSum = 0;
  let totalPlayerMoves = 0;

  const openingMap = new Map<
    string,
    { ecoCode: string; games: number; wins: number; draws: number; losses: number; accSum: number }
  >();

  const phaseAccum: Record<
    'Opening' | 'Middlegame' | 'Endgame',
    { moves: number; cpLossSum: number; blunders: number; mistakes: number; inaccuracies: number }
  > = {
    Opening: { moves: 0, cpLossSum: 0, blunders: 0, mistakes: 0, inaccuracies: 0 },
    Middlegame: { moves: 0, cpLossSum: 0, blunders: 0, mistakes: 0, inaccuracies: 0 },
    Endgame: { moves: 0, cpLossSum: 0, blunders: 0, mistakes: 0, inaccuracies: 0 },
  };

  const progressSeries: AccuracyPoint[] = [];

  for (let i = 0; i < sortedChronological.length; i++) {
    const game = sortedChronological[i];
    const outcome = getGameOutcomeForPlayer(game, colorFilter);
    if (outcome === 'win') wins++;
    else if (outcome === 'loss') losses++;
    else if (outcome === 'draw') draws++;
    else unfinished++;

    const acc = getGamePlayerAccuracy(game, colorFilter);
    accSum += acc;

    const moves = getRelevantMoves(game, colorFilter);
    totalPlayerMoves += moves.length;
    let gameBlunders = 0;

    for (const m of moves) {
      classificationTotals[m.classification]++;
      if (m.classification === 'blunder') gameBlunders++;

      const phase = getGamePhase(m, game.moves.length);
      phaseAccum[phase].moves++;
      phaseAccum[phase].cpLossSum += m.cpLoss;
      if (m.classification === 'blunder') phaseAccum[phase].blunders++;
      if (m.classification === 'mistake') phaseAccum[phase].mistakes++;
      if (m.classification === 'inaccuracy') phaseAccum[phase].inaccuracies++;
    }

    const opName = game.openingName || 'Unclassified Opening';
    const existingOp = openingMap.get(opName) ?? {
      ecoCode: game.ecoCode || '',
      games: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      accSum: 0,
    };
    existingOp.games++;
    if (outcome === 'win') existingOp.wins++;
    else if (outcome === 'draw') existingOp.draws++;
    else if (outcome === 'loss') existingOp.losses++;
    existingOp.accSum += acc;
    openingMap.set(opName, existingOp);

    progressSeries.push({
      index: i + 1,
      date: game.headers.date || new Date(game.createdAt).toLocaleDateString(),
      label: `G${i + 1}`,
      accuracy: acc,
      blunders: gameBlunders,
      opening: opName,
    });
  }

  const decidedGames = wins + losses + draws;
  const winRate = decidedGames > 0 ? Math.round((wins / decidedGames) * 1000) / 10 : 0;
  const averageAccuracy = totalGames > 0 ? Math.round((accSum / totalGames) * 10) / 10 : 0;

  const blundersPerGame =
    totalGames > 0 ? Math.round((classificationTotals.blunder / totalGames) * 10) / 10 : 0;
  const mistakesPerGame =
    totalGames > 0 ? Math.round((classificationTotals.mistake / totalGames) * 10) / 10 : 0;
  const inaccuraciesPerGame =
    totalGames > 0 ? Math.round((classificationTotals.inaccuracy / totalGames) * 10) / 10 : 0;
  const missedWinsPerGame =
    totalGames > 0 ? Math.round((classificationTotals.miss / totalGames) * 10) / 10 : 0;

  const openingStats: OpeningStatRow[] = Array.from(openingMap.entries())
    .map(([openingName, data]) => {
      const decided = data.wins + data.draws + data.losses;
      return {
        openingName,
        ecoCode: data.ecoCode,
        games: data.games,
        wins: data.wins,
        draws: data.draws,
        losses: data.losses,
        winRate: decided > 0 ? Math.round((data.wins / decided) * 100) : 0,
        avgAccuracy: Math.round((data.accSum / data.games) * 10) / 10,
      };
    })
    .sort((a, b) => b.games - a.games);

  const phaseStats: PhaseStats[] = (['Opening', 'Middlegame', 'Endgame'] as const).map((phase) => {
    const p = phaseAccum[phase];
    const avgCpLoss = p.moves > 0 ? Math.round(p.cpLossSum / p.moves) : 0;
    const accuracyEstimate =
      p.moves > 0 ? Math.max(0, Math.min(100, Math.round((100 - avgCpLoss * 0.42) * 10) / 10)) : 0;
    return {
      phase,
      totalMoves: p.moves,
      avgCpLoss,
      blunders: p.blunders,
      mistakes: p.mistakes,
      inaccuracies: p.inaccuracies,
      accuracyEstimate,
    };
  });

  // Data-driven tactical & positional weakness analysis
  const tacticalErrorRate =
    totalPlayerMoves > 0
      ? (classificationTotals.blunder * 2 + classificationTotals.miss * 1.5 + classificationTotals.mistake) /
        totalPlayerMoves
      : 0;
  const tacticalWeaknessScore = Math.max(
    0,
    Math.min(100, Math.round(100 - tacticalErrorRate * 320))
  );

  const positionalErrorRate =
    totalPlayerMoves > 0
      ? (classificationTotals.inaccuracy * 1.4 + classificationTotals.mistake * 0.8) / totalPlayerMoves
      : 0;
  const positionalWeaknessScore = Math.max(
    0,
    Math.min(100, Math.round(100 - positionalErrorRate * 280))
  );

  const tacticalFindings: string[] = [];
  const positionalFindings: string[] = [];

  if (totalGames > 0) {
    if (blundersPerGame >= 1.5) {
      tacticalFindings.push(
        `Averaging ${blundersPerGame} blunders per game — focus on a pre-move blunder check for checks, captures, and undefended pieces.`
      );
    } else if (blundersPerGame > 0) {
      tacticalFindings.push(
        `Blunder rate is ${blundersPerGame} per game across ${totalGames} analyzed ${totalGames === 1 ? 'game' : 'games'}.`
      );
    } else {
      tacticalFindings.push('Zero blunders recorded across your analyzed games.');
    }

    if (classificationTotals.miss > 0) {
      tacticalFindings.push(
        `${classificationTotals.miss} missed winning ${classificationTotals.miss === 1 ? 'opportunity' : 'opportunities'} (${missedWinsPerGame}/game) — train forcing tactical puzzles to convert advantages.`
      );
    }

    const worstTacticalPhase = [...phaseStats]
      .filter((p) => p.totalMoves > 0)
      .sort((a, b) => b.blunders + b.mistakes - (a.blunders + a.mistakes))[0];
    if (worstTacticalPhase && worstTacticalPhase.blunders + worstTacticalPhase.mistakes > 0) {
      tacticalFindings.push(
        `Most tactical errors occur in the ${worstTacticalPhase.phase} (${worstTacticalPhase.blunders} blunders, ${worstTacticalPhase.mistakes} mistakes).`
      );
    }

    if (inaccuraciesPerGame >= 3) {
      positionalFindings.push(
        `High inaccuracy frequency (${inaccuraciesPerGame}/game) suggests gradual strategic drift in quiet positions.`
      );
    } else {
      positionalFindings.push(
        `Inaccuracy rate stands at ${inaccuraciesPerGame} per game (${classificationTotals.inaccuracy} total).`
      );
    }

    const worstCpPhase = [...phaseStats]
      .filter((p) => p.totalMoves > 0)
      .sort((a, b) => b.avgCpLoss - a.avgCpLoss)[0];
    if (worstCpPhase) {
      positionalFindings.push(
        `Highest average centipawn loss is in the ${worstCpPhase.phase} (${worstCpPhase.avgCpLoss} avg cp loss per move).`
      );
    }

    const weakestOpening = [...openingStats]
      .filter((o) => o.games >= 1)
      .sort((a, b) => a.avgAccuracy - b.avgAccuracy)[0];
    if (weakestOpening && openingStats.length > 1) {
      positionalFindings.push(
        `Lowest opening accuracy in ${weakestOpening.openingName} (${weakestOpening.avgAccuracy}% avg accuracy).`
      );
    }
  }

  return {
    totalGames,
    wins,
    losses,
    draws,
    unfinished,
    winRate,
    averageAccuracy,
    totalPlayerMoves,
    blundersPerGame,
    mistakesPerGame,
    inaccuraciesPerGame,
    missedWinsPerGame,
    classificationTotals,
    openingStats,
    phaseStats,
    progressSeries,
    tacticalWeaknessScore,
    positionalWeaknessScore,
    tacticalFindings,
    positionalFindings,
  };
}
