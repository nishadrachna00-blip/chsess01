import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Brain,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  Play,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  AnalyzedGame,
  ClassificationConfigMap,
  CoachMessage,
  PositionEval,
  ReviewedMove,
} from '../types/chess';
import { formatEvalScore } from '../chess/classifications';
import { ClassificationBadge } from './ClassificationBadge';

interface CoachPanelProps {
  mode: 'review' | 'analysis';
  currentFen: string;
  turn: 'w' | 'b';
  openingName: string;
  reviewedGame: AnalyzedGame | null;
  activeMove: ReviewedMove | null;
  liveEval: PositionEval | null;
  recentSans: string[];
  classificationConfig: ClassificationConfigMap;
  onSaveMoveExplanation?: (ply: number, explanation: string) => void;
  onPreviewBestMove?: (uci: string) => void;
  onPrevMove?: () => void;
  onNextMove?: () => void;
  onBackToSummary?: () => void;
  canGoPrev?: boolean;
  canGoNext?: boolean;
}

const QUICK_QUESTIONS = [
  'What is my opponent threatening here?',
  'Explain the key tactical or positional idea.',
  'Why is the engine top move strongest?',
  'What opening or endgame principle applies?',
];

export const CoachPanel: React.FC<CoachPanelProps> = ({
  mode,
  currentFen,
  turn,
  openingName,
  reviewedGame,
  activeMove,
  liveEval,
  recentSans,
  classificationConfig,
  onSaveMoveExplanation,
  onPreviewBestMove,
  onPrevMove,
  onNextMove,
  onBackToSummary,
  canGoPrev = false,
  canGoNext = false,
}) => {
  const [explainingMove, setExplainingMove] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [localExplanation, setLocalExplanation] = useState<string | null>(null);

  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [questionInput, setQuestionInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Sync displayed explanation when activeMove changes
  useEffect(() => {
    setMoveError(null);
    setLocalExplanation(activeMove?.aiExplanation ?? null);
  }, [activeMove?.ply, activeMove?.aiExplanation]);

  // Clear Q&A thread when switching games
  useEffect(() => {
    setMessages([]);
    setAskError(null);
  }, [reviewedGame?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, asking]);

  const handleExplainMove = async () => {
    if (!activeMove) return;
    setExplainingMove(true);
    setMoveError(null);

    try {
      const nextPlyMove =
        reviewedGame && activeMove.ply < reviewedGame.moves.length
          ? reviewedGame.moves[activeMove.ply]
          : null;

      const res = await fetch('/api/coach/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moveNumber: activeMove.moveNumber,
          color: activeMove.color,
          san: activeMove.san,
          classification: classificationConfig[activeMove.classification].label,
          evalBefore: formatEvalScore(activeMove.evalBeforeCp, activeMove.mateBefore),
          evalAfter: formatEvalScore(activeMove.evalAfterCp, activeMove.mateAfter),
          cpLoss: activeMove.cpLoss,
          bestMoveSan: activeMove.bestMoveSan,
          bestLineSan: activeMove.bestLineSan,
          fenBefore: activeMove.fenBefore,
          fenAfter: activeMove.fenAfter,
          openingName: activeMove.openingName || openingName,
          recentMoves: recentSans.slice(-10),
          opponentThreatLine: nextPlyMove?.bestLineSan?.slice(0, 4).join(' ') || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Coach request failed (${res.status}).`);
      }

      const text = String(data.explanation || '').trim();
      setLocalExplanation(text);
      onSaveMoveExplanation?.(activeMove.ply, text);
    } catch (err) {
      setMoveError(
        err instanceof Error
          ? err.message
          : 'Unable to reach AI Chess Coach. Local Stockfish analysis remains available.'
      );
    } finally {
      setExplainingMove(false);
    }
  };

  const handleAskQuestion = async (rawQuestion?: string) => {
    const q = (rawQuestion ?? questionInput).trim();
    if (!q || asking) return;

    const userMsg: CoachMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!rawQuestion) setQuestionInput('');
    setAsking(true);
    setAskError(null);

    try {
      const engineLinesPayload = (liveEval?.lines ?? []).slice(0, 3).map((l) => ({
        multipv: l.multipv,
        evalText: formatEvalScore(l.scoreCp ?? 0, l.mateIn),
        pvSan: l.pvSan,
      }));

      const res = await fetch('/api/coach/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          fen: currentFen,
          turn,
          openingName,
          lastMoveSan: activeMove?.san || recentSans[recentSans.length - 1] || undefined,
          engineLines: engineLinesPayload,
          recentMoves: recentSans.slice(-12),
          conversationHistory: messages.slice(-4).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Coach request failed (${res.status}).`);
      }

      const coachMsg: CoachMessage = {
        id: `c_${Date.now()}`,
        role: 'coach',
        content: String(data.answer || 'No response returned.').trim(),
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, coachMsg]);
    } catch (err) {
      setAskError(
        err instanceof Error
          ? err.message
          : 'Could not reach AI Coach. Check your connection or API quota.'
      );
    } finally {
      setAsking(false);
    }
  };

  const activeCfg = activeMove ? classificationConfig[activeMove.classification] : null;
  const evalBeforeStr = activeMove
    ? formatEvalScore(activeMove.evalBeforeCp, activeMove.mateBefore)
    : null;
  const evalAfterStr = activeMove
    ? formatEvalScore(
        activeMove.evalAfterCp,
        activeMove.mateAfter,
        activeMove.checkmateWinnerAfter ?? null
      )
    : null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#81b64c]/18 text-[#5d8734] dark:text-[#96cc60] flex items-center justify-center shrink-0">
            <GraduationCap size={16} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-bold text-sm text-[#1c1b18] dark:text-white leading-tight truncate">
              AI Chess Coach
            </h2>
            <p className="text-[11px] text-[#69655f] dark:text-[#9c9890] truncate">
              Grounded in Stockfish 19 evaluations
            </p>
          </div>
        </div>
        {mode === 'review' && onBackToSummary && (
          <button
            type="button"
            onClick={onBackToSummary}
            className="text-xs font-medium text-[#69655f] dark:text-[#b8b4ad] hover:text-[#1c1b18] dark:hover:text-white px-2 py-1 rounded hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap"
          >
            Summary
          </button>
        )}
      </div>

      {/* Pinned Top Walkthrough Navigation — stays stationary and always reachable without scrolling */}
      {mode === 'review' && (onPrevMove || onNextMove) && (
        <div className="shrink-0 px-4 py-2.5 border-b border-black/[0.08] dark:border-white/[0.08] bg-[#f3f3ef]/85 dark:bg-[#171a21]/85 flex items-center gap-2">
          <button
            type="button"
            onClick={onPrevMove}
            disabled={!canGoPrev}
            title="Previous move (Left Arrow or J)"
            className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-[#252a35] border border-black/[0.08] dark:border-white/[0.09] hover:bg-[#efefea] dark:hover:bg-[#2d3442] disabled:opacity-35 text-xs font-semibold text-[#14161a] dark:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          <button
            type="button"
            onClick={onNextMove}
            disabled={!canGoNext}
            title="Next move (Right Arrow or L)"
            className="btn-chess-primary flex-1 h-10 px-3 rounded-xl text-xs font-display font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap"
          >
            Next Move
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
        {/* Move Review Speech Card (when a reviewed move is active) */}
        {activeMove && activeCfg ? (
          <div className="rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.07] dark:border-white/[0.08] p-3.5 space-y-3">
            {/* Classification Headline */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClassificationBadge item={activeCfg} size="lg" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono font-bold text-sm text-[#1c1b18] dark:text-white">
                      {activeMove.moveNumber}
                      {activeMove.color === 'w' ? '.' : '...'} {activeMove.san}
                    </span>
                    <span
                      style={{ color: activeCfg.color }}
                      className="font-display font-bold text-sm"
                    >
                      is {activeCfg.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#69655f] dark:text-[#9c9890] mt-0.5">
                    <span>
                      {evalBeforeStr} → {evalAfterStr}
                    </span>
                    {activeMove.cpLoss > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>-{activeMove.cpLoss} cp</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Engine Verdict */}
            <p className="text-sm text-[#35332f] dark:text-[#dfdcd6] leading-relaxed">
              {activeMove.shortNote}
            </p>

            {/* Better Continuation Suggestion */}
            {activeMove.bestMoveSan && activeMove.bestMoveSan !== activeMove.san && (
              <div className="rounded-lg bg-white/80 dark:bg-[#2c2a26] border border-black/8 dark:border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-[#69655f] dark:text-[#9c9890] block">
                    Best continuation
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#1c1b18] dark:text-[#f2f0eb] truncate block">
                    {activeMove.bestLineSan.slice(0, 5).join(' ') || activeMove.bestMoveSan}
                  </span>
                </div>
                {onPreviewBestMove && activeMove.bestMoveUci && (
                  <button
                    type="button"
                    onClick={() => onPreviewBestMove(activeMove.bestMoveUci!)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#81b64c]/18 text-[#4c7525] dark:text-[#9bd365] hover:bg-[#81b64c]/28 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <Play size={11} fill="currentColor" />
                    Show Move
                  </button>
                )}
              </div>
            )}

            {/* Deep AI Explanation Area */}
            {localExplanation ? (
              <div className="pt-2 border-t border-black/8 dark:border-white/8 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-display font-semibold text-[#5d8734] dark:text-[#96cc60]">
                  <Brain size={13} />
                  Coach Breakdown
                </div>
                <div className="text-sm text-[#262421] dark:text-[#e8e5df] leading-relaxed whitespace-pre-line">
                  {localExplanation}
                </div>
              </div>
            ) : (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleExplainMove}
                  disabled={explainingMove}
                  className="w-full py-2 px-3 rounded-lg bg-[#1c1b18] dark:bg-white/10 hover:bg-[#2f2d29] dark:hover:bg-white/16 text-white text-xs font-display font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {explainingMove ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Analyzing move reasoning...
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      Explain Why with AI Coach
                    </>
                  )}
                </button>
              </div>
            )}

            {moveError && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>{moveError}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.07] dark:border-white/[0.08] p-3.5">
            <p className="text-sm font-medium text-[#1c1b18] dark:text-[#f2f0eb]">
              {mode === 'review'
                ? 'Starting Position'
                : openingName || 'Interactive Analysis Board'}
            </p>
            <p className="text-xs text-[#69655f] dark:text-[#a6a29a] mt-1 leading-relaxed">
              {mode === 'review'
                ? 'Tap Next Move above to step through Stockfish evaluations and coaching explanations.'
                : 'Make moves on the board or ask a question below. Every coaching answer is grounded in live Stockfish lines.'}
            </p>
          </div>
        )}

        {/* Quick Coaching Prompts */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-[#69655f] dark:text-[#9c9890]">
            Ask Coach about this position
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={asking}
                onClick={() => handleAskQuestion(q)}
                className="text-left text-xs px-3 py-2 rounded-lg bg-black/4 dark:bg-white/5 hover:bg-black/8 dark:hover:bg-white/10 border border-black/6 dark:border-white/8 text-[#302e2b] dark:text-[#dbd8d2] transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Q&A Conversation History */}
        {messages.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-[#81b64c]/18 dark:bg-[#81b64c]/20 text-[#1c1b18] dark:text-[#f2f0eb] ml-6'
                    : 'bg-[#ebe9e4] dark:bg-[#211f1c] border border-black/8 dark:border-white/8 text-[#262421] dark:text-[#e8e5df] mr-2'
                }`}
              >
                {msg.content}
              </div>
            ))}
            {asking && (
              <div className="rounded-xl px-3.5 py-2.5 bg-[#ebe9e4] dark:bg-[#211f1c] border border-black/8 dark:border-white/8 text-xs text-[#69655f] dark:text-[#a6a29a] flex items-center gap-2 mr-4">
                <Loader2 size={14} className="animate-spin text-[#81b64c]" />
                Coach is evaluating the lines...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}

        {askError && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{askError}</span>
          </div>
        )}
      </div>

      {/* Ask Coach Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleAskQuestion();
        }}
        className="p-3 border-t border-black/[0.08] dark:border-white/[0.08] bg-[#f3f3ef]/70 dark:bg-[#171a21]/80"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder="Ask about threats, tactics, or plans..."
            className="flex-1 min-w-0 bg-white dark:bg-[#232833] border border-black/[0.1] dark:border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-[#14161a] dark:text-white placeholder:text-[#8a909e] focus:outline-none focus:ring-2 focus:ring-[#81b64c]/60"
          />
          <button
            type="submit"
            disabled={asking || !questionInput.trim()}
            className="p-2.5 rounded-xl bg-[#81b64c] hover:bg-[#91c65b] disabled:opacity-45 text-white transition-colors shrink-0 cursor-pointer"
            aria-label="Send question to coach"
          >
            <Send size={15} />
          </button>
        </div>
      </form>
    </div>
  );
};
