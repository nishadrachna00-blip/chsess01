import React from 'react';
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { User, Sparkles, Settings2, FileText, RefreshCw } from 'lucide-react';
import type { AnalyzedGame, ClassificationConfigMap, MoveClassificationKey } from '../types/chess';
import { CLASSIFICATION_ORDER, formatEvalScore } from '../chess/classifications';
import { ClassificationBadge } from './ClassificationBadge';

interface GameReviewSummaryProps {
  game: AnalyzedGame;
  classificationConfig: ClassificationConfigMap;
  currentPly: number;
  onStartWalkthrough: () => void;
  onSelectPly: (ply: number) => void;
  onOpenClassificationSettings: () => void;
  onRequestGameReport: () => void;
  onReanalyzeGame?: () => void;
}

export const GameReviewSummary: React.FC<GameReviewSummaryProps> = ({
  game,
  classificationConfig,
  currentPly,
  onStartWalkthrough,
  onSelectPly,
  onOpenClassificationSettings,
  onRequestGameReport,
  onReanalyzeGame,
}) => {
  // Build evaluation chart series clamped cleanly to [-8, +8] pawns
  const evalSeries = React.useMemo(() => {
    const pts = [
      {
        ply: 0,
        label: 'Start',
        evalPawns: 0.2,
        displayEval: '+0.2',
        san: 'Start',
      },
    ];
    for (const m of game.moves) {
      let pawns = m.evalAfterCp / 100;
      if (m.checkmateWinnerAfter) {
        pawns = m.checkmateWinnerAfter === 'w' ? 8 : -8;
      } else if (m.mateAfter !== null) {
        pawns = m.mateAfter > 0 ? 8 : -8;
      }
      const clamped = Math.max(-8, Math.min(8, pawns));
      pts.push({
        ply: m.ply,
        label: `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}`,
        evalPawns: Math.round(clamped * 100) / 100,
        displayEval: formatEvalScore(m.evalAfterCp, m.mateAfter, m.checkmateWinnerAfter ?? null),
        san: m.san,
      });
    }
    return pts;
  }, [game.moves]);

  // Rows to show in the iconic 3-column Chess.com-style breakdown table
  const visibleRows: MoveClassificationKey[] = CLASSIFICATION_ORDER.filter(
    (k) => classificationConfig[k]?.enabled
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10">
        <div>
          <h2 className="font-display font-bold text-base text-[#1c1b18] dark:text-white leading-tight">
            Game Review
          </h2>
          <p className="text-xs text-[#69655f] dark:text-[#a6a29a] mt-0.5 truncate max-w-[240px]">
            {game.ecoCode ? `${game.ecoCode} · ` : ''}
            {game.openingName}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {onReanalyzeGame && (
            <button
              type="button"
              onClick={onReanalyzeGame}
              className="p-1.5 rounded-md text-[#69655f] dark:text-[#a6a29a] hover:text-[#1c1b18] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Reanalyze full game with Stockfish 19"
              aria-label="Reanalyze game"
            >
              <RefreshCw size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onRequestGameReport}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#1c1b18] dark:text-[#e5e2dc] bg-black/5 dark:bg-white/8 hover:bg-black/10 dark:hover:bg-white/14 transition-colors cursor-pointer whitespace-nowrap"
            title="Full AI Game Report"
          >
            <FileText size={13} />
            Report
          </button>
          <button
            type="button"
            onClick={onOpenClassificationSettings}
            className="p-1.5 rounded-md text-[#69655f] dark:text-[#a6a29a] hover:text-[#1c1b18] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="Customize classification symbols & thresholds"
            aria-label="Customize classification settings"
          >
            <Settings2 size={15} />
          </button>
        </div>
      </div>

      {/* Scrollable Review Card Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* Evaluation Advantage Chart */}
        <div className="rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.07] dark:border-white/[0.07] p-3">
          <div className="flex items-center justify-between text-[11px] text-[#69655f] dark:text-[#9c9890] mb-1.5">
            <span className="font-medium">Evaluation Graph</span>
            <span className="font-mono tabular-nums">Depth {game.depth} · {game.moves.length} plies</span>
          </div>
          <div className="h-[88px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={evalSeries}
                margin={{ top: 4, right: 4, left: 4, bottom: 0 }}
                onClick={(state) => {
                  const idx = state?.activeTooltipIndex;
                  if (typeof idx === 'number' && evalSeries[idx]) {
                    onSelectPly(evalSeries[idx].ply);
                  }
                }}
              >
                <defs>
                  <linearGradient id="evalFillWhite" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity={0.9} />
                    <stop offset="50%" stopColor="#ffffff" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#3a3835" stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="ply" hide />
                <YAxis domain={[-8, 8]} hide />
                <ReferenceLine y={0} stroke="rgba(148,148,148,0.45)" strokeDasharray="2 2" />
                {currentPly > 0 && (
                  <ReferenceLine x={currentPly} stroke="#81b64c" strokeWidth={2} />
                )}
                <Tooltip
                  cursor={{ stroke: '#81b64c', strokeWidth: 1.5 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as (typeof evalSeries)[number];
                    return (
                      <div className="bg-[#1c1b18] text-white text-xs px-2.5 py-1.5 rounded-md shadow-lg border border-white/15 font-mono tabular-nums">
                        <span className="font-semibold">{p.label}</span>
                        <span className="ml-2 text-[#81b64c]">{p.displayEval}</span>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="evalPawns"
                  stroke="#d4d1cb"
                  strokeWidth={1.6}
                  fill="url(#evalFillWhite)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Players Row */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1">
          <div className="flex flex-col items-center text-center min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#e6e4de] dark:bg-[#3c3a37] border-2 border-white/80 dark:border-white/20 flex items-center justify-center mb-1.5 shadow-sm">
              <User size={20} className="text-[#4a4742] dark:text-[#d5d2cb]" />
            </div>
            <span className="text-xs font-semibold text-[#1c1b18] dark:text-[#f2f0eb] truncate max-w-[115px]">
              {game.headers.white}
            </span>
            {game.headers.whiteElo && (
              <span className="text-[11px] font-mono tabular-nums text-[#75716b] dark:text-[#9c9890]">
                {game.headers.whiteElo}
              </span>
            )}
          </div>

          <span className="text-xs font-mono font-bold text-[#75716b] dark:text-[#9c9890] px-1">
            {game.headers.result}
          </span>

          <div className="flex flex-col items-center text-center min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#2e2c29] dark:bg-[#1e1d1a] border-2 border-black/25 dark:border-white/15 flex items-center justify-center mb-1.5 shadow-sm">
              <User size={20} className="text-[#c9c5bd]" />
            </div>
            <span className="text-xs font-semibold text-[#1c1b18] dark:text-[#f2f0eb] truncate max-w-[115px]">
              {game.headers.black}
            </span>
            {game.headers.blackElo && (
              <span className="text-[11px] font-mono tabular-nums text-[#75716b] dark:text-[#9c9890]">
                {game.headers.blackElo}
              </span>
            )}
          </div>
        </div>

        {/* Accuracy Comparison Boxes (Matching Screenshot 1) */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-1">
          <div className="flex justify-center">
            <div className="min-w-[78px] px-3.5 py-2 rounded-lg bg-white text-[#1f1d1a] font-display font-extrabold text-lg tabular-nums text-center shadow-sm border border-black/10">
              {game.whiteAccuracy.toFixed(1)}
            </div>
          </div>
          <span className="text-xs font-semibold text-[#69655f] dark:text-[#b8b4ad]">
            Accuracy
          </span>
          <div className="flex justify-center">
            <div className="min-w-[78px] px-3.5 py-2 rounded-lg bg-[#3c3a37] dark:bg-[#1e1d1a] text-white font-display font-extrabold text-lg tabular-nums text-center shadow-sm border border-white/10">
              {game.blackAccuracy.toFixed(1)}
            </div>
          </div>
        </div>

        {/* 3-Column Move Classification Breakdown Table */}
        <div className="divide-y divide-black/6 dark:divide-white/6 border-t border-b border-black/8 dark:border-white/8">
          {visibleRows.map((key) => {
            const cfg = classificationConfig[key];
            const wCount = game.whiteCounts[key] ?? 0;
            const bCount = game.blackCounts[key] ?? 0;

            return (
              <div
                key={key}
                className="grid grid-cols-[1fr_140px_1fr] items-center py-2 px-1 text-sm"
              >
                <span
                  style={{ color: wCount > 0 ? cfg.color : undefined }}
                  className={`text-center font-display font-bold tabular-nums ${
                    wCount === 0 ? 'text-[#a39f97] dark:text-[#6e6b65]' : ''
                  }`}
                >
                  {wCount}
                </span>

                <div className="flex items-center justify-center gap-2">
                  <ClassificationBadge item={cfg} size="sm" />
                  <span className="text-xs font-medium text-[#3b3935] dark:text-[#d5d2cb] w-[72px] text-left truncate">
                    {cfg.label}
                  </span>
                </div>

                <span
                  style={{ color: bCount > 0 ? cfg.color : undefined }}
                  className={`text-center font-display font-bold tabular-nums ${
                    bCount === 0 ? 'text-[#a39f97] dark:text-[#6e6b65]' : ''
                  }`}
                >
                  {bCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Signature Green Start Review CTA */}
      <div className="p-4 border-t border-black/[0.08] dark:border-white/[0.08] bg-[#f3f3ef]/80 dark:bg-[#171a21]/80">
        <button
          type="button"
          onClick={onStartWalkthrough}
          className="btn-chess-primary w-full py-3 px-5 rounded-xl text-white font-display font-extrabold text-base tracking-tight flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles size={18} />
          Start Review
        </button>
      </div>
    </div>
  );
};
