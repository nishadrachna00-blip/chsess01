import React, { useEffect, useState } from 'react';
import { AlertCircle, GraduationCap, Loader2, RefreshCw, X } from 'lucide-react';
import type { AnalyzedGame } from '../types/chess';
import { formatEvalScore } from '../chess/classifications';

interface GameReportModalProps {
  open: boolean;
  game: AnalyzedGame | null;
  onClose: () => void;
  onSaveSummary: (gameId: string, summary: string) => void;
}

export const GameReportModal: React.FC<GameReportModalProps> = ({
  open,
  game,
  onClose,
  onSaveSummary,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);

  const generateReport = async (targetGame: AnalyzedGame) => {
    setLoading(true);
    setError(null);
    try {
      const keyMoments = targetGame.moves
        .filter((m) =>
          ['brilliant', 'great', 'miss', 'blunder', 'mistake'].includes(m.classification)
        )
        .slice(0, 14)
        .map((m) => ({
          moveNumber: m.moveNumber,
          color: m.color,
          san: m.san,
          classification: m.classification,
          evalBefore: formatEvalScore(m.evalBeforeCp, m.mateBefore),
          evalAfter: formatEvalScore(m.evalAfterCp, m.mateAfter),
          bestMoveSan: m.bestMoveSan,
        }));

      const res = await fetch('/api/coach/game-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          white: targetGame.headers.white,
          black: targetGame.headers.black,
          result: targetGame.headers.result,
          openingName: targetGame.openingName,
          ecoCode: targetGame.ecoCode,
          whiteAccuracy: targetGame.whiteAccuracy,
          blackAccuracy: targetGame.blackAccuracy,
          playerColor: targetGame.playerColor,
          totalMoves: targetGame.moves.length,
          keyMoments,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to generate coaching report (${res.status}).`);
      }

      const summary = String(data.summary || '').trim();
      setReport(summary);
      onSaveSummary(targetGame.id, summary);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach AI Coach service. Local Stockfish analysis remains available.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !game) return;
    if (game.aiGameSummary) {
      setReport(game.aiGameSummary);
      setError(null);
    } else {
      setReport(null);
      void generateReport(game);
    }
  }, [open, game?.id]);

  if (!open || !game) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#81b64c]/18 text-[#5d8734] dark:text-[#96cc60] flex items-center justify-center">
              <GraduationCap size={18} />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-[#1c1b18] dark:text-white">
                AI Coach Game Report
              </h2>
              <p className="text-xs text-[#69655f] dark:text-[#a6a29a]">
                {game.headers.white} vs {game.headers.black} · {game.openingName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#69655f] dark:text-[#a6a29a] hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 size={24} className="animate-spin text-[#81b64c]" />
              <p className="text-sm font-medium text-[#35332f] dark:text-[#dfdcd6]">
                Synthesizing Stockfish turning points into your coaching report...
              </p>
            </div>
          ) : error ? (
            <div className="rounded-lg bg-red-500/10 border border-red-500/25 p-4 text-sm text-red-700 dark:text-red-300 flex items-start gap-2.5">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => void generateReport(game)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold underline cursor-pointer"
                >
                  <RefreshCw size={12} />
                  Try again
                </button>
              </div>
            </div>
          ) : report ? (
            <div className="text-sm text-[#262421] dark:text-[#e8e5df] leading-relaxed whitespace-pre-line">
              {report}
            </div>
          ) : null}
        </div>

        <div className="px-5 py-3.5 border-t border-black/[0.07] dark:border-white/[0.08] flex items-center justify-between bg-[#f6f6f3] dark:bg-[#171a21]">
          <button
            type="button"
            disabled={loading}
            onClick={() => void generateReport(game)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c5955] dark:text-[#b8b4ad] hover:text-[#1c1b18] dark:hover:text-white cursor-pointer disabled:opacity-45"
          >
            <RefreshCw size={13} />
            Regenerate
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#1c1b18] dark:bg-white/12 text-white hover:opacity-90 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
