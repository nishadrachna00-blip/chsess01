import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, GraduationCap, Loader2, Play, Sparkles } from 'lucide-react';
import type { AnalyzedGame, ClassificationConfigMap, PieceColor } from '../types/chess';
import { computePersonalStats } from '../chess/stats';
import { CLASSIFICATION_ORDER } from '../chess/classifications';
import { ClassificationBadge } from './ClassificationBadge';

interface StatsDashboardProps {
  games: AnalyzedGame[];
  classificationConfig: ClassificationConfigMap;
  onOpenImport: () => void;
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({
  games,
  classificationConfig,
  onOpenImport,
}) => {
  const [colorFilter, setColorFilter] = useState<PieceColor | 'all'>('all');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachReport, setCoachReport] = useState<string | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);

  const stats = useMemo(
    () => computePersonalStats(games, colorFilter),
    [games, colorFilter]
  );

  const handleGenerateCoachInsights = async () => {
    if (stats.totalGames === 0) return;
    setCoachLoading(true);
    setCoachError(null);
    try {
      const snapshot = {
        totalGamesAnalyzed: stats.totalGames,
        colorFilter,
        record: {
          wins: stats.wins,
          draws: stats.draws,
          losses: stats.losses,
          winRatePercent: stats.winRate,
        },
        averageAccuracy: stats.averageAccuracy,
        errorRatesPerGame: {
          blunders: stats.blundersPerGame,
          mistakes: stats.mistakesPerGame,
          inaccuracies: stats.inaccuraciesPerGame,
          missedWins: stats.missedWinsPerGame,
        },
        phaseBreakdown: stats.phaseStats,
        topOpenings: stats.openingStats.slice(0, 6),
        recentAccuracyTrend: stats.progressSeries.slice(-10),
      };

      const res = await fetch('/api/coach/personal-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statsSnapshot: snapshot }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to fetch coaching insights (${res.status}).`);
      }
      setCoachReport(String(data.report || '').trim());
    } catch (err) {
      setCoachError(
        err instanceof Error
          ? err.message
          : 'Could not reach AI Coach right now. Your local stats above are still up to date.'
      );
    } finally {
      setCoachLoading(false);
    }
  };

  if (games.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-10 text-center space-y-4">
          <h1 className="font-display font-extrabold text-2xl text-[#1c1b18] dark:text-white">
            Your Chess Stats
          </h1>
          <p className="text-sm text-[#69655f] dark:text-[#a6a29a] max-w-md mx-auto leading-relaxed">
            Review a game with Stockfish to start tracking your accuracy, openings, and recurring patterns automatically.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenImport}
              className="btn-chess-primary px-6 py-3 rounded-lg text-sm font-display font-bold text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation"
            >
              <Play size={15} fill="currentColor" />
              Analyze First Game
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header + Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-[#1c1b18] dark:text-white tracking-tight">
            Your Stats
          </h1>
          <p className="text-sm text-[#69655f] dark:text-[#a6a29a] mt-1">
            {stats.totalGames} {stats.totalGames === 1 ? 'game' : 'games'} · {stats.totalPlayerMoves} moves reviewed
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#efefea] dark:bg-[#1e222b] border border-black/[0.06] dark:border-white/[0.06]">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'w', label: 'White' },
                { id: 'b', label: 'Black' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setColorFilter(opt.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap touch-manipulation ${
                  colorFilter === opt.id
                    ? 'bg-white dark:bg-[#2b3140] text-[#14161a] dark:text-white shadow-sm'
                    : 'text-[#646b78] dark:text-[#94a0b4] hover:text-[#14161a] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGenerateCoachInsights}
            disabled={coachLoading || stats.totalGames === 0}
            className="btn-chess-primary px-4 py-2.5 rounded-lg text-xs sm:text-sm font-display font-bold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation"
          >
            {coachLoading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles size={14} />
                Coach Report
              </>
            )}
          </button>
        </div>
      </div>

      {/* AI Cross-Game Coach Report */}
      {(coachReport || coachError) && (
        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1c1b18] dark:text-white">
            <GraduationCap size={18} className="text-[#81b64c]" />
            Coach Summary
          </div>
          {coachError ? (
            <div className="rounded-lg bg-red-500/10 border border-red-500/25 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{coachError}</span>
            </div>
          ) : (
            <div className="text-sm text-[#262421] dark:text-[#e8e5df] leading-relaxed whitespace-pre-line">
              {coachReport}
            </div>
          )}
        </div>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5">
          <p className="text-xs font-medium text-[#69655f] dark:text-[#9c9890]">Accuracy</p>
          <p className="font-display font-extrabold text-3xl tabular-nums text-[#1c1b18] dark:text-white mt-1.5">
            {stats.averageAccuracy.toFixed(1)}%
          </p>
          <p className="text-xs text-[#75716b] dark:text-[#9c9890] mt-1 font-mono tabular-nums">
            {stats.totalGames} {stats.totalGames === 1 ? 'game' : 'games'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5">
          <p className="text-xs font-medium text-[#69655f] dark:text-[#9c9890]">Win Rate</p>
          <p className="font-display font-extrabold text-3xl tabular-nums text-[#1c1b18] dark:text-white mt-1.5">
            {stats.winRate.toFixed(0)}%
          </p>
          <p className="text-xs text-[#75716b] dark:text-[#9c9890] mt-1 font-mono tabular-nums">
            {stats.wins}W · {stats.draws}D · {stats.losses}L
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5">
          <p className="text-xs font-medium text-[#69655f] dark:text-[#9c9890]">Blunders / Game</p>
          <p className="font-display font-extrabold text-3xl tabular-nums text-[#ca3431] dark:text-[#ef625e] mt-1.5">
            {stats.blundersPerGame.toFixed(1)}
          </p>
          <p className="text-xs text-[#75716b] dark:text-[#9c9890] mt-1 font-mono tabular-nums">
            {stats.classificationTotals.blunder} total
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5">
          <p className="text-xs font-medium text-[#69655f] dark:text-[#9c9890]">Mistakes / Game</p>
          <p className="font-display font-extrabold text-3xl tabular-nums text-[#e6912c] mt-1.5">
            {stats.mistakesPerGame.toFixed(1)}
          </p>
          <p className="text-xs text-[#75716b] dark:text-[#9c9890] mt-1 font-mono tabular-nums">
            {stats.classificationTotals.miss} missed wins
          </p>
        </div>
      </div>

      {/* Progress Over Time + Phase Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5">
          <h2 className="font-display font-bold text-base text-[#1c1b18] dark:text-white mb-4">
            Accuracy Over Time
          </h2>

          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats.progressSeries}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#81b64c" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#81b64c" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8a867e' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#8a867e' }} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as (typeof stats.progressSeries)[number];
                    return (
                      <div className="bg-[#1c1b18] text-white text-xs px-3 py-2 rounded-lg shadow-lg border border-white/15 space-y-0.5">
                        <div className="font-display font-bold">{p.opening}</div>
                        <div className="font-mono tabular-nums text-[#96cc60]">
                          Accuracy: {p.accuracy.toFixed(1)}%
                        </div>
                        <div className="font-mono tabular-nums text-[#b8b4ad]">
                          {p.date} · {p.blunders} {p.blunders === 1 ? 'blunder' : 'blunders'}
                        </div>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="accuracy"
                  stroke="#81b64c"
                  strokeWidth={2.5}
                  fill="url(#accGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Phase Accuracy & Error Profile */}
        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display font-bold text-base text-[#1c1b18] dark:text-white mb-4">
              By Game Phase
            </h2>

            <div className="space-y-4">
              {stats.phaseStats.map((phase) => (
                <div key={phase.phase} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1c1b18] dark:text-[#f2f0eb]">
                      {phase.phase}
                    </span>
                    <span className="font-mono tabular-nums text-[#69655f] dark:text-[#a6a29a]">
                      {phase.totalMoves > 0 ? `${phase.avgCpLoss} avg cp` : 'No moves'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#81b64c] transition-all duration-300"
                      style={{ width: `${phase.accuracyEstimate}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#75716b] dark:text-[#9c9890]">
                    <span>{phase.blunders}B</span>
                    <span aria-hidden="true">·</span>
                    <span>{phase.mistakes}M</span>
                    <span aria-hidden="true">·</span>
                    <span>{phase.inaccuracies}I</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-black/8 dark:border-white/10">
            <div className="flex flex-wrap gap-2.5">
              {CLASSIFICATION_ORDER.filter(
                (k) => (stats.classificationTotals[k] ?? 0) > 0
              ).map((k) => (
                <div
                  key={k}
                  className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#302e2b] dark:text-[#dfdcd6]"
                >
                  <ClassificationBadge item={classificationConfig[k]} size="xs" />
                  <span>{stats.classificationTotals[k]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Tactical vs Positional Weaknesses */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-[#1c1b18] dark:text-white">
              Tactics
            </h2>
            <span className="font-mono tabular-nums text-sm font-bold text-[#5d8734] dark:text-[#96cc60]">
              {stats.tacticalWeaknessScore}/100
            </span>
          </div>
          <ul className="space-y-2 text-sm text-[#35332f] dark:text-[#dfdcd6]">
            {stats.tacticalFindings.map((finding, idx) => (
              <li key={idx} className="leading-relaxed">
                {finding}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-[#1c1b18] dark:text-white">
              Positional Play
            </h2>
            <span className="font-mono tabular-nums text-sm font-bold text-[#5c8bb0] dark:text-[#7db2db]">
              {stats.positionalWeaknessScore}/100
            </span>
          </div>
          <ul className="space-y-2 text-sm text-[#35332f] dark:text-[#dfdcd6]">
            {stats.positionalFindings.map((finding, idx) => (
              <li key={idx} className="leading-relaxed">
                {finding}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Openings List */}
      <div className="rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/10">
          <h2 className="font-display font-bold text-base text-[#1c1b18] dark:text-white">
            Openings Played
          </h2>
        </div>

        <div className="divide-y divide-black/6 dark:divide-white/8">
          {stats.openingStats.map((row) => (
            <div
              key={row.openingName}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
            >
              <div className="min-w-0">
                <span className="font-medium text-sm text-[#1c1b18] dark:text-[#f2f0eb]">
                  {row.openingName}
                </span>
                {row.ecoCode && (
                  <span className="ml-2 font-mono text-xs text-[#75716b] dark:text-[#9c9890]">
                    {row.ecoCode}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
                <span className="text-[#69655f] dark:text-[#a6a29a]">
                  {row.games} {row.games === 1 ? 'game' : 'games'} · {row.wins}W {row.draws}D {row.losses}L
                </span>
                <span className="font-bold text-[#5d8734] dark:text-[#96cc60] min-w-[44px] text-right">
                  {row.avgAccuracy.toFixed(1)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
