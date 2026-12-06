import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  FlipVertical2,
  GitBranch,
  GraduationCap,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Undo2,
  User,
} from 'lucide-react';
import type { BoardTheme, EngineLine, PieceColor, PositionEval } from '../types/chess';
import { calculateMaterialBalance, formatEvalScore } from '../chess/classifications';
import {
  getOpeningLesson,
  lookupOpeningBookNode,
  OPENING_LESSONS,
  type OpeningCandidate,
  type OpeningLesson,
} from '../chess/openingCurriculum';
import { soundManager } from '../chess/sound';
import { getLiveStockfishEngine } from '../chess/stockfishEngine';
import { ChessBoard, type BoardArrow } from './ChessBoard';
import { ChessPieceSvg } from './ChessPieces';
import { EvalBar } from './EvalBar';

const PREVIEW_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PREVIEW_RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function computeSignaturePosition(signatureMoves: string): {
  board: ReturnType<Chess['board']>;
  lastMove: { from: string; to: string } | null;
} {
  const chess = new Chess();
  let lastMove: { from: string; to: string } | null = null;
  const tokens = signatureMoves
    .replace(/\d+\.+/g, ' ')
    .replace(/[!?]+/g, '')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  for (const san of tokens) {
    try {
      const m = chess.move(san);
      if (m) lastMove = { from: m.from, to: m.to };
    } catch {
      break;
    }
  }
  return { board: chess.board(), lastMove };
}

function getOpeningEmblemPiece(lesson: OpeningLesson): { type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: PieceColor } {
  const id = lesson.id.toLowerCase();
  if (id.includes('italian')) return { type: 'b', color: lesson.primarySide };
  if (id.includes('sicilian')) return { type: 'p', color: lesson.primarySide };
  if (id.includes('reti')) return { type: 'n', color: lesson.primarySide };
  if (id.includes('queen')) return { type: 'q', color: lesson.primarySide };
  if (id.includes('london')) return { type: 'b', color: lesson.primarySide };
  if (id.includes('french') || id.includes('caro')) return { type: 'p', color: lesson.primarySide };
  return { type: 'k', color: lesson.primarySide };
}

const OpeningMiniBoard: React.FC<{
  signatureMoves: string;
  boardTheme: BoardTheme;
  flipped: boolean;
}> = ({ signatureMoves, boardTheme, flipped }) => {
  const { board, lastMove } = useMemo(
    () => computeSignaturePosition(signatureMoves),
    [signatureMoves]
  );

  const rowOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <div className="w-full aspect-square rounded-xl overflow-hidden grid grid-cols-8 grid-rows-8 ring-1 ring-black/15 dark:ring-white/15 shadow-sm select-none">
      {rowOrder.map((r) =>
        colOrder.map((c) => {
          const piece = board[r][c];
          const sq = `${PREVIEW_FILES[c]}${PREVIEW_RANKS[r]}`;
          const isLight = (r + c) % 2 === 0;
          const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
          return (
            <div
              key={sq}
              className="relative flex items-center justify-center"
              style={{
                backgroundColor: isLight ? boardTheme.light : boardTheme.dark,
              }}
            >
              {isLast && (
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundColor: isLight ? boardTheme.lastMoveLight : boardTheme.lastMoveDark,
                    opacity: 0.75,
                  }}
                />
              )}
              {piece && (
                <div className="relative z-10 w-[84%] h-[84%]">
                  <ChessPieceSvg type={piece.type} color={piece.color} />
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

type SparringStrength = 'friendly' | 'club' | 'strong';
type GamePhase = 'opening' | 'middlegame' | 'endgame';

interface CandidateOption {
  san: string;
  uci?: string;
  name?: string;
  style: string;
  idea: string;
  evalText?: string;
  fromBook?: boolean;
}

interface CoachMoveNote {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  san: string;
  phase: GamePhase;
  fromBook: boolean;
  whyPlayed: string;
  advantageGained: string;
  strategyNote: string;
  candidatesForStudent: CandidateOption[];
  aiEnhanced?: boolean;
}

interface SparringMove {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  isCheck: boolean;
  isCapture: boolean;
  isCastle: boolean;
  evalAfterCp: number;
  mateAfter: number | null;
  checkmateWinnerAfter: PieceColor | null;
  coachNote?: CoachMoveNote;
}

interface OpeningsViewProps {
  boardTheme: BoardTheme;
  onRunFullGameReview: (pgn: string, playerColor: PieceColor) => void;
}

function detectPhase(fen: string, plyCount: number): GamePhase {
  if (plyCount <= 12) return 'opening';
  const piecePlacement = fen.split(' ')[0] ?? '';
  let majorMinorCount = 0;
  for (const ch of piecePlacement) {
    if ('qrbnQRBN'.includes(ch)) majorMinorCount++;
  }
  if (majorMinorCount <= 6) return 'endgame';
  return 'middlegame';
}

function sanToUci(fen: string, san: string): string | undefined {
  try {
    const chess = new Chess(fen);
    const m = chess.move(san);
    if (!m) return undefined;
    return `${m.from}${m.to}${m.promotion ?? ''}`;
  } catch {
    return undefined;
  }
}

function triggerSound(opts: { isCheck: boolean; isCapture: boolean; isCastle: boolean }) {
  if (opts.isCheck) soundManager.playCheck();
  else if (opts.isCastle) soundManager.playCastle();
  else if (opts.isCapture) soundManager.playCapture();
  else soundManager.playMove();
}

export const OpeningsView: React.FC<OpeningsViewProps> = ({
  boardTheme,
  onRunFullGameReview,
}) => {
  // Setup / Picker state
  const [selectedOpeningId, setSelectedOpeningId] = useState<string>('italian');
  const selectedLesson: OpeningLesson = useMemo(
    () => getOpeningLesson(selectedOpeningId),
    [selectedOpeningId]
  );
  const [variationId, setVariationId] = useState<string>(selectedLesson.variations[0]?.id ?? 'main');
  const [roleMode, setRoleMode] = useState<'coach-plays' | 'user-plays'>('coach-plays');
  const [strength, setStrength] = useState<SparringStrength>('club');
  const [inGame, setInGame] = useState<boolean>(false);

  // Sync variation preset when switching opening
  useEffect(() => {
    setVariationId(selectedLesson.variations[0]?.id ?? 'main');
  }, [selectedLesson]);

  // Active sparring game state
  const [moves, setMoves] = useState<SparringMove[]>([]);
  const [viewPly, setViewPly] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [showCandidateArrows, setShowCandidateArrows] = useState<boolean>(true);
  const [hoveredCandidateSan, setHoveredCandidateSan] = useState<string | null>(null);
  const [autoAiCoach, setAutoAiCoach] = useState<boolean>(true);

  // Live candidate options for the student on the current live position
  const [liveCandidates, setLiveCandidates] = useState<CandidateOption[]>([]);
  const [openingStartNote, setOpeningStartNote] = useState<CoachMoveNote | null>(null);

  // Async engine / AI coach status
  const [coachThinking, setCoachThinking] = useState<boolean>(false);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [gameOverText, setGameOverText] = useState<string | null>(null);

  // Session token to prevent stale async callbacks after restart/takeback/exit
  const sessionRef = useRef<number>(0);

  // Determine colors:
  // If roleMode === 'coach-plays', Coach plays the opening's primarySide (e.g. White for Italian/Reti, Black for Sicilian)
  // and User plays the opposite side.
  const coachColor: PieceColor =
    roleMode === 'coach-plays'
      ? selectedLesson.primarySide
      : selectedLesson.primarySide === 'w'
        ? 'b'
        : 'w';
  const userColor: PieceColor = coachColor === 'w' ? 'b' : 'w';

  const isViewingLive = viewPly === moves.length;

  const currentFen = useMemo(() => {
    if (viewPly <= 0) return START_FEN;
    return moves[viewPly - 1]?.fenAfter ?? START_FEN;
  }, [moves, viewPly]);

  const liveFen = useMemo(() => {
    if (moves.length === 0) return START_FEN;
    return moves[moves.length - 1].fenAfter;
  }, [moves]);

  const currentLastMove = useMemo(() => {
    if (viewPly <= 0) return null;
    const m = moves[viewPly - 1];
    return m ? { from: m.from, to: m.to } : null;
  }, [moves, viewPly]);

  const currentTurn: PieceColor = useMemo(() => {
    const parts = currentFen.split(' ');
    return parts[1] === 'b' ? 'b' : 'w';
  }, [currentFen]);

  const liveTurn: PieceColor = useMemo(() => {
    const parts = liveFen.split(' ');
    return parts[1] === 'b' ? 'b' : 'w';
  }, [liveFen]);

  const currentPhase: GamePhase = useMemo(
    () => detectPhase(currentFen, viewPly),
    [currentFen, viewPly]
  );

  // Determine the EvalBar score (0.0 at starting position, real Stockfish eval after moves)
  const displayEval = useMemo(() => {
    if (currentFen === START_FEN) {
      return { scoreCp: 0, mateIn: null as number | null, checkmateWinner: null as PieceColor | null };
    }
    const m = moves[viewPly - 1];
    if (m) {
      return {
        scoreCp: m.evalAfterCp,
        mateIn: m.mateAfter,
        checkmateWinner: m.checkmateWinnerAfter,
      };
    }
    return { scoreCp: 0, mateIn: null as number | null, checkmateWinner: null as PieceColor | null };
  }, [currentFen, moves, viewPly]);

  // Active Coach note for the currently viewed move (or the most recent Coach move up to viewPly)
  const displayedCoachNote: CoachMoveNote | null = useMemo(() => {
    if (viewPly === 0) return openingStartNote;
    for (let i = viewPly - 1; i >= 0; i--) {
      if (moves[i]?.coachNote) return moves[i].coachNote!;
    }
    return openingStartNote;
  }, [moves, viewPly, openingStartNote]);

  // Candidate moves to display on the board / panel
  const displayedCandidates: CandidateOption[] = useMemo(() => {
    if (!isViewingLive) {
      return displayedCoachNote?.candidatesForStudent ?? [];
    }
    if (liveTurn === userColor && !gameOverText) {
      return liveCandidates;
    }
    return displayedCoachNote?.candidatesForStudent ?? [];
  }, [isViewingLive, liveTurn, userColor, gameOverText, liveCandidates, displayedCoachNote]);

  // Helper to evaluate a FEN with Stockfish MultiPV=3 safely
  const evaluateWithStockfish = useCallback(
    async (fen: string, depth: number): Promise<PositionEval | null> => {
      try {
        const engine = getLiveStockfishEngine();
        return await engine.evaluatePosition(fen, { depth, multiPv: 3 });
      } catch {
        return null;
      }
    },
    []
  );

  // Convert Stockfish MultiPV lines to clean student candidate options
  const buildStockfishCandidates = useCallback(
    (fen: string, lines: EngineLine[]): CandidateOption[] => {
      const seen = new Set<string>();
      const out: CandidateOption[] = [];
      const styles = ['Top Engine Line', 'Strong Alternative', 'Dynamic Option'];
      for (let i = 0; i < lines.length && out.length < 3; i++) {
        const line = lines[i];
        const san = line.pvSan[0];
        const uci = line.pvUci[0];
        if (!san || seen.has(san)) continue;
        seen.add(san);
        const evalText = formatEvalScore(line.scoreCp ?? 0, line.mateIn);
        const continuation = line.pvSan.slice(0, 4).join(' ');
        out.push({
          san,
          uci: uci || sanToUci(fen, san),
          style: styles[out.length] ?? 'Candidate',
          idea: `Continuation: ${continuation}`,
          evalText,
          fromBook: false,
        });
      }
      return out;
    },
    []
  );

  // Fetch AI Coach explanation for a Coach move from /api/coach/opening-move
  const fetchAiCoachExplanation = useCallback(
    async (params: {
      sessionToken: number;
      moveIndex: number; // 0-based index in moves array
      coachMoveSan: string;
      fenBefore: string;
      fenAfter: string;
      historySans: string[];
      phase: GamePhase;
      evalText: string;
      studentCandidates: CandidateOption[];
      bookHint?: string;
    }) => {
      setAiLoading(true);
      setAiError(null);
      try {
        const res = await fetch('/api/coach/opening-move', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            openingName: selectedLesson.name,
            phase: params.phase,
            coachColor,
            coachMoveSan: params.coachMoveSan,
            fenBefore: params.fenBefore,
            fenAfter: params.fenAfter,
            moveHistory: params.historySans,
            evalAfter: params.evalText,
            bookHint: params.bookHint,
            candidateLines: params.studentCandidates.map((c) => ({
              san: c.san,
              evalText: c.evalText ?? params.evalText,
              pvSan: [c.san],
            })),
          }),
        });
        const data = await res.json();
        if (sessionRef.current !== params.sessionToken) return;
        if (!res.ok) {
          throw new Error(data.error || `AI Coach request failed (${res.status}).`);
        }

        const aiIdeas: Array<{ san: string; style: string; idea: string }> = Array.isArray(
          data.candidateIdeas
        )
          ? data.candidateIdeas
          : [];

        const mergedCandidates: CandidateOption[] = params.studentCandidates.map((cand) => {
          const match = aiIdeas.find(
            (a) => a.san.trim().toLowerCase() === cand.san.trim().toLowerCase()
          );
          if (!match) return cand;
          return {
            ...cand,
            style: cand.fromBook ? cand.style : match.style || cand.style,
            idea: cand.fromBook ? cand.idea : match.idea || cand.idea,
          };
        });

        setMoves((prev) =>
          prev.map((m, idx) =>
            idx !== params.moveIndex
              ? m
              : {
                  ...m,
                  coachNote: {
                    ply: m.ply,
                    moveNumber: m.moveNumber,
                    color: m.color,
                    san: m.san,
                    phase: params.phase,
                    fromBook: Boolean(m.coachNote?.fromBook),
                    whyPlayed: String(data.whyPlayed || m.coachNote?.whyPlayed || ''),
                    advantageGained: String(data.advantageGained || m.coachNote?.advantageGained || ''),
                    strategyNote: String(data.strategyNote || m.coachNote?.strategyNote || ''),
                    candidatesForStudent: mergedCandidates,
                    aiEnhanced: true,
                  },
                }
          )
        );

        // Also refresh live candidates if we're still on that exact position
        setLiveCandidates((prev) =>
          prev.length === mergedCandidates.length &&
          prev.every((p, idx) => p.san === mergedCandidates[idx]?.san)
            ? mergedCandidates
            : prev
        );
      } catch (err) {
        if (sessionRef.current !== params.sessionToken) return;
        setAiError(
          err instanceof Error
            ? err.message
            : 'AI Coach is temporarily unavailable. Stockfish & opening notes are still active.'
        );
      } finally {
        if (sessionRef.current === params.sessionToken) {
          setAiLoading(false);
        }
      }
    },
    [selectedLesson.name, coachColor]
  );

  // Check game over message cleanly
  const computeGameOverLabel = (chess: Chess): string | null => {
    if (!chess.isGameOver()) return null;
    if (chess.isCheckmate()) {
      const winner = chess.turn() === 'w' ? 'Black' : 'White';
      const youWon = (chess.turn() === 'w' && userColor === 'b') || (chess.turn() === 'b' && userColor === 'w');
      return youWon
        ? `Checkmate! You won as ${winner}.`
        : `Checkmate — Coach won as ${winner}.`;
    }
    if (chess.isStalemate()) return 'Draw by stalemate.';
    if (chess.isThreefoldRepetition()) return 'Draw by threefold repetition.';
    if (chess.isInsufficientMaterial()) return 'Draw by insufficient material.';
    return 'Game drawn.';
  };

  // Coach executes its move (Opening Book first -> seamless Stockfish WASM for full middlegame & endgame!)
  const runCoachTurn = useCallback(
    async (currentHistory: SparringMove[], sessionToken: number) => {
      const fenBefore =
        currentHistory.length === 0 ? START_FEN : currentHistory[currentHistory.length - 1].fenAfter;
      const chessBefore = new Chess(fenBefore);
      if (chessBefore.isGameOver()) {
        setGameOverText(computeGameOverLabel(chessBefore));
        return;
      }

      setCoachThinking(true);
      setAiError(null);

      // Brief natural pause so the user sees their own move settle on the board
      await new Promise((r) => setTimeout(r, 340));
      if (sessionRef.current !== sessionToken) return;

      const sanHistory = currentHistory.map((m) => m.san);
      const bookMatch = lookupOpeningBookNode(selectedLesson, sanHistory, fenBefore, variationId);

      let chosenUci: string | null = null;
      let chosenSan: string | null = null;
      let fromBook = false;

      if (bookMatch && bookMatch.resolvedTrainerMove) {
        chosenSan = bookMatch.resolvedTrainerMove;
        chosenUci = sanToUci(fenBefore, chosenSan) ?? null;
        fromBook = Boolean(chosenUci);
      }

      // If out of book (middlegame / endgame or user played a sideline), use Stockfish WASM!
      if (!chosenUci) {
        const searchDepth = strength === 'friendly' ? 8 : strength === 'club' ? 11 : 14;
        const evalBefore = await evaluateWithStockfish(fenBefore, searchDepth);
        if (sessionRef.current !== sessionToken) return;

        if (evalBefore && evalBefore.lines.length > 0) {
          let pickedLine = evalBefore.lines[0];
          // On Friendly strength, occasionally choose 2nd candidate if within 60cp so full games stay fun and winnable
          if (
            strength === 'friendly' &&
            evalBefore.lines.length >= 2 &&
            Math.random() < 0.35
          ) {
            const topCp = evalBefore.lines[0].scoreCp;
            const secondCp = evalBefore.lines[1].scoreCp;
            if (topCp !== null && secondCp !== null && Math.abs(topCp - secondCp) <= 60) {
              pickedLine = evalBefore.lines[1];
            }
          }
          chosenUci = pickedLine.pvUci[0] ?? evalBefore.bestMoveUci;
        }
      }

      if (!chosenUci) {
        // Fallback to first legal move if engine was interrupted
        const legal = chessBefore.moves({ verbose: true });
        if (legal.length === 0) {
          setCoachThinking(false);
          setGameOverText(computeGameOverLabel(chessBefore));
          return;
        }
        chosenUci = `${legal[0].from}${legal[0].to}${legal[0].promotion ?? ''}`;
      }

      const chessAfter = new Chess(fenBefore);
      const played = chessAfter.move({
        from: chosenUci.slice(0, 2),
        to: chosenUci.slice(2, 4),
        promotion: chosenUci.length > 4 ? chosenUci[4] : 'q',
      });
      if (!played) {
        setCoachThinking(false);
        return;
      }

      const fenAfter = chessAfter.fen();
      const nextPly = currentHistory.length + 1;
      const moveNumber = Math.floor((nextPly - 1) / 2) + 1;
      const isCheck = chessAfter.inCheck();
      const isCapture = Boolean(played.captured);
      const isCastle = played.flags.includes('k') || played.flags.includes('q');
      const phase = detectPhase(fenAfter, nextPly);

      triggerSound({ isCheck, isCapture, isCastle });

      // Evaluate resulting position with Stockfish (MultiPV=3) to get accurate eval bar + student's verified top 3 candidates!
      const postEval = chessAfter.isGameOver()
        ? null
        : await evaluateWithStockfish(fenAfter, 12);
      if (sessionRef.current !== sessionToken) return;

      const checkmateWinnerAfter: PieceColor | null = chessAfter.isCheckmate()
        ? played.color
        : null;
      const evalAfterCp = checkmateWinnerAfter
        ? checkmateWinnerAfter === 'w'
          ? 10000
          : -10000
        : postEval?.scoreCp ?? 0;
      const mateAfter = checkmateWinnerAfter ? 0 : postEval?.mateIn ?? null;
      const evalText = formatEvalScore(evalAfterCp, mateAfter, checkmateWinnerAfter);

      // Look up if there's a curated opening branch point for the STUDENT on this new position!
      const updatedSanHistory = [...sanHistory, played.san];
      const studentBookNode = lookupOpeningBookNode(
        selectedLesson,
        updatedSanHistory,
        fenAfter,
        variationId
      );

      let studentCandidates: CandidateOption[] = [];
      if (studentBookNode && studentBookNode.validCandidates.length > 0) {
        studentCandidates = studentBookNode.validCandidates.map((c: OpeningCandidate) => ({
          san: c.san,
          uci: sanToUci(fenAfter, c.san),
          name: c.name,
          style: c.style,
          idea: c.idea,
          fromBook: true,
        }));
      } else if (postEval && postEval.lines.length > 0) {
        studentCandidates = buildStockfishCandidates(fenAfter, postEval.lines);
      }

      // Build immediate baseline CoachNote (instant from book if in opening, or clean engine summary before AI enhances)
      const instantNote: CoachMoveNote = {
        ply: nextPly,
        moveNumber,
        color: played.color,
        san: played.san,
        phase,
        fromBook,
        whyPlayed: fromBook && bookMatch
          ? bookMatch.node.whyPlayed
          : `I played ${played.san} to improve piece coordination and keep active pressure in this ${phase} position.`,
        advantageGained: fromBook && bookMatch
          ? bookMatch.node.advantageGained
          : `Stockfish evaluates the position at ${evalText} after ${played.san}.`,
        strategyNote:
          studentBookNode && studentBookNode.node.strategyNote
            ? studentBookNode.node.strategyNote
            : fromBook && bookMatch
              ? bookMatch.node.strategyNote
              : `Choose from the 2–3 candidate replies below—each one steers the ${phase} strategy in a different direction.`,
        candidatesForStudent: studentCandidates,
        aiEnhanced: false,
      };

      const entry: SparringMove = {
        ply: nextPly,
        moveNumber,
        color: played.color,
        san: played.san,
        uci: `${played.from}${played.to}${played.promotion ?? ''}`,
        from: played.from,
        to: played.to,
        fenBefore,
        fenAfter,
        isCheck,
        isCapture,
        isCastle,
        evalAfterCp,
        mateAfter,
        checkmateWinnerAfter,
        coachNote: instantNote,
      };

      const nextHistory = [...currentHistory, entry];
      setMoves(nextHistory);
      setViewPly(nextHistory.length);
      setLiveCandidates(studentCandidates);
      setCoachThinking(false);

      const over = computeGameOverLabel(chessAfter);
      if (over) {
        setGameOverText(over);
        window.setTimeout(() => soundManager.playGameEnd(), 160);
        return;
      }

      // Automatically fetch rich AI explanation when Auto AI Coach is enabled AND we are out of book (middlegame/endgame),
      // OR let the user tap "Ask AI Coach" anytime during the opening book!
      if (autoAiCoach && !fromBook) {
        void fetchAiCoachExplanation({
          sessionToken,
          moveIndex: nextHistory.length - 1,
          coachMoveSan: played.san,
          fenBefore,
          fenAfter,
          historySans: updatedSanHistory,
          phase,
          evalText,
          studentCandidates,
        });
      }
    },
    [
      selectedLesson,
      variationId,
      strength,
      evaluateWithStockfish,
      buildStockfishCandidates,
      autoAiCoach,
      fetchAiCoachExplanation,
      userColor,
    ]
  );

  // Start a new full sparring game
  const startNewGame = useCallback(() => {
    const token = ++sessionRef.current;
    getLiveStockfishEngine().stop();
    setMoves([]);
    setViewPly(0);
    setGameOverText(null);
    setAiError(null);
    setAiLoading(false);
    setHoveredCandidateSan(null);
    setFlipped(userColor === 'b');
    setInGame(true);

    // Prepare opening-start note & candidate options if user plays White (move 1)
    if (userColor === 'w') {
      const startBook = lookupOpeningBookNode(selectedLesson, [], START_FEN, variationId);
      const startCandidates: CandidateOption[] = (startBook?.validCandidates ?? []).map((c) => ({
        san: c.san,
        uci: sanToUci(START_FEN, c.san),
        name: c.name,
        style: c.style,
        idea: c.idea,
        fromBook: true,
      }));
      setLiveCandidates(startCandidates);
      setOpeningStartNote({
        ply: 0,
        moveNumber: 1,
        color: 'w',
        san: '',
        phase: 'opening',
        fromBook: true,
        whyPlayed: `You have the White pieces! Make your first move to enter the ${selectedLesson.name}.`,
        advantageGained: selectedLesson.keyGoals[0] ?? 'Fight for central control and rapid piece development.',
        strategyNote:
          startBook?.node.strategyNote ??
          'Pick one of the candidate moves below or tap a piece on the board to start the game.',
        candidatesForStudent: startCandidates,
      });
    } else {
      // Coach plays White move 1 right away!
      setLiveCandidates([]);
      setOpeningStartNote(null);
      void runCoachTurn([], token);
    }
  }, [userColor, selectedLesson, variationId, runCoachTurn]);

  // Handle user playing a move on the board (or clicking a candidate move button!)
  const handleUserMove = useCallback(
    (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n'): boolean => {
      if (!inGame || coachThinking || gameOverText || !isViewingLive) return false;
      if (liveTurn !== userColor) return false;

      try {
        const chess = new Chess(liveFen);
        const move = chess.move({ from, to, promotion: promotion ?? 'q' });
        if (!move) return false;

        const token = ++sessionRef.current;
        const fenAfter = chess.fen();
        const nextPly = moves.length + 1;
        const moveNumber = Math.floor((nextPly - 1) / 2) + 1;
        const isCheck = chess.inCheck();
        const isCapture = Boolean(move.captured);
        const isCastle = move.flags.includes('k') || move.flags.includes('q');
        const checkmateWinnerAfter: PieceColor | null = chess.isCheckmate() ? move.color : null;

        triggerSound({ isCheck, isCapture, isCastle });

        const prevEvalCp = moves.length > 0 ? moves[moves.length - 1].evalAfterCp : 0;

        const entry: SparringMove = {
          ply: nextPly,
          moveNumber,
          color: move.color,
          san: move.san,
          uci: `${move.from}${move.to}${move.promotion ?? ''}`,
          from: move.from,
          to: move.to,
          fenBefore: liveFen,
          fenAfter,
          isCheck,
          isCapture,
          isCastle,
          evalAfterCp: checkmateWinnerAfter
            ? checkmateWinnerAfter === 'w'
              ? 10000
              : -10000
            : prevEvalCp,
          mateAfter: checkmateWinnerAfter ? 0 : null,
          checkmateWinnerAfter,
        };

        const nextMoves = [...moves, entry];
        setMoves(nextMoves);
        setViewPly(nextMoves.length);
        setHoveredCandidateSan(null);
        setLiveCandidates([]);

        const over = computeGameOverLabel(chess);
        if (over) {
          setGameOverText(over);
          window.setTimeout(() => soundManager.playGameEnd(), 160);
          return true;
        }

        // Trigger Coach's reply seamlessly
        void runCoachTurn(nextMoves, token);
        return true;
      } catch {
        return false;
      }
    },
    [inGame, coachThinking, gameOverText, isViewingLive, liveTurn, userColor, liveFen, moves, runCoachTurn]
  );

  // Play a candidate move by SAN with 1 tap!
  const handlePlayCandidate = (cand: CandidateOption) => {
    if (!isViewingLive || liveTurn !== userColor || coachThinking || gameOverText) return;
    const uci = cand.uci || sanToUci(liveFen, cand.san);
    if (!uci || uci.length < 4) return;
    handleUserMove(
      uci.slice(0, 2),
      uci.slice(2, 4),
      uci.length > 4 ? (uci[4] as 'q' | 'r' | 'b' | 'n') : undefined
    );
  };

  // Takeback (undo back to user's previous turn so they can try a different candidate branch!)
  const handleTakeback = () => {
    if (moves.length === 0) return;
    const token = ++sessionRef.current;
    getLiveStockfishEngine().stop();
    setCoachThinking(false);
    setAiLoading(false);
    setAiError(null);
    setGameOverText(null);

    // Pop moves until it is the user's turn again (at most 2 plies if Coach already replied, or 1 if Coach was thinking)
    let next = [...moves];
    if (next.length > 0 && next[next.length - 1].color === coachColor) {
      next = next.slice(0, -1);
    }
    if (next.length > 0 && next[next.length - 1].color === userColor) {
      next = next.slice(0, -1);
    }

    setMoves(next);
    setViewPly(next.length);

    if (next.length === 0 && coachColor === 'w') {
      setLiveCandidates([]);
      void runCoachTurn([], token);
      return;
    }

    // Restore student's candidate options at the rewound position
    const lastCoachMove = [...next].reverse().find((m) => m.coachNote);
    if (lastCoachMove?.coachNote) {
      setLiveCandidates(lastCoachMove.coachNote.candidatesForStudent);
    } else if (next.length === 0 && openingStartNote) {
      setLiveCandidates(openingStartNote.candidatesForStudent);
    }
  };

  // Build PGN and send to KnightSight's full Game Review!
  const handleSendToFullReview = () => {
    if (moves.length === 0) return;
    const chess = new Chess();
    for (const m of moves) {
      chess.move({ from: m.from, to: m.to, promotion: m.uci.length > 4 ? m.uci[4] : undefined });
    }
    chess.setHeader('Event', `${selectedLesson.name} Sparring`);
    chess.setHeader('White', userColor === 'w' ? 'You' : `Coach (${selectedLesson.name})`);
    chess.setHeader('Black', userColor === 'b' ? 'You' : `Coach (${selectedLesson.name})`);
    onRunFullGameReview(chess.pgn(), userColor);
  };

  // Keyboard shortcuts while inside an active sparring game (ArrowLeft/J, ArrowRight/L, Home, End, F)
  useEffect(() => {
    if (!inGame) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const lower = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || lower === 'j') {
        e.preventDefault();
        setViewPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight' || lower === 'l') {
        e.preventDefault();
        setViewPly((p) => Math.min(moves.length, p + 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setViewPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setViewPly(moves.length);
      } else if (lower === 'f') {
        setFlipped((f) => !f);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inGame, moves.length]);

  // Board arrows for candidate moves (color-coded so user sees 2-3 strategic options visually!)
  const candidateArrows: BoardArrow[] = useMemo(() => {
    if (!showCandidateArrows || !isViewingLive || liveTurn !== userColor || gameOverText) {
      return [];
    }
    const palette = ['#81b64c', '#3b82f6', '#e6912c'];
    const list: BoardArrow[] = [];
    displayedCandidates.slice(0, 3).forEach((cand, idx) => {
      if (hoveredCandidateSan && hoveredCandidateSan !== cand.san) return;
      const uci = cand.uci || sanToUci(liveFen, cand.san);
      if (uci && uci.length >= 4) {
        list.push({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          color: palette[idx % palette.length],
        });
      }
    });
    return list;
  }, [
    showCandidateArrows,
    isViewingLive,
    liveTurn,
    userColor,
    gameOverText,
    displayedCandidates,
    hoveredCandidateSan,
    liveFen,
  ]);

  // Material balance for player strips
  const material = useMemo(() => calculateMaterialBalance(currentFen), [currentFen]);
  const topColor: PieceColor = flipped ? 'w' : 'b';
  const bottomColor: PieceColor = flipped ? 'b' : 'w';
  const topAdvantage = topColor === 'w' ? material.diff : -material.diff;
  const bottomAdvantage = bottomColor === 'w' ? material.diff : -material.diff;
  const topName = topColor === coachColor ? `Coach · ${selectedLesson.name}` : 'You';
  const bottomName = bottomColor === coachColor ? `Coach · ${selectedLesson.name}` : 'You';

  // --- OPENING PICKER SCREEN (MODERN, CLASSY MASTER-DETAIL DESIGN) ---
  if (!inGame) {
    return (
      <div className="w-full max-w-[1040px] mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
        {/* Clean Minimal Header */}
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#1c1b18] dark:text-white tracking-tight leading-tight">
              Openings
            </h1>
            <p className="text-xs sm:text-sm text-[#69655f] dark:text-[#9ea6b5] mt-1">
              Interactive sparring with move ideas from opening to checkmate
            </p>
          </div>
          <span className="hidden sm:inline text-xs font-mono tabular-nums text-[#75716b] dark:text-[#8c95a6]">
            {OPENING_LESSONS.length} lines
          </span>
        </div>

        {/* Sleek Opening Selector Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {OPENING_LESSONS.map((lesson) => {
            const active = lesson.id === selectedOpeningId;
            const emblem = getOpeningEmblemPiece(lesson);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => setSelectedOpeningId(lesson.id)}
                className={`group text-left p-3.5 sm:p-4 rounded-2xl border transition-all duration-150 cursor-pointer touch-manipulation flex flex-col justify-between gap-3 ${
                  active
                    ? 'bg-white dark:bg-[#232730] border-[#81b64c] ring-2 ring-[#81b64c]/25 shadow-sm'
                    : 'bg-white/75 dark:bg-[#232730]/65 border-black/10 dark:border-white/10 hover:bg-white dark:hover:bg-[#232730] hover:border-black/20 dark:hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                      active
                        ? 'bg-[#81b64c]/18 ring-1 ring-[#81b64c]/35'
                        : 'bg-[#f4f3ef] dark:bg-[#1a1e26] border border-black/8 dark:border-white/10'
                    }`}
                  >
                    <span className="w-7 h-7">
                      <ChessPieceSvg type={emblem.type} color={emblem.color} />
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#75716b] dark:text-[#8c95a6]">
                    {lesson.eco}
                  </span>
                </div>

                <div className="min-w-0">
                  <h2 className="font-display font-bold text-sm sm:text-base text-[#1c1b18] dark:text-white leading-tight truncate">
                    {lesson.name}
                  </h2>
                  <p className="font-mono text-[11px] text-[#5d8734] dark:text-[#9bd365] mt-1 truncate">
                    {lesson.signatureMoves}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Classy Master Detail Showcase + Clean Setup Controls */}
        <div className="rounded-3xl bg-white dark:bg-[#232730] border border-black/10 dark:border-white/10 shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-black/8 dark:divide-white/10">
            {/* Left Showcase: Live Mini Opening Board + 3 Crisp Ideas */}
            <div className="p-5 sm:p-6 bg-[#f9f8f5] dark:bg-[#1c2028] flex flex-col gap-4">
              <div className="w-full max-w-[240px] mx-auto lg:max-w-none">
                <OpeningMiniBoard
                  signatureMoves={selectedLesson.signatureMoves}
                  boardTheme={boardTheme}
                  flipped={userColor === 'b'}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display font-extrabold text-lg text-[#1c1b18] dark:text-white leading-tight">
                    {selectedLesson.name}
                  </h3>
                  <span className="font-mono text-xs text-[#75716b] dark:text-[#8c95a6]">
                    {selectedLesson.eco}
                  </span>
                </div>
                <p className="font-mono text-xs font-semibold text-[#5d8734] dark:text-[#9bd365]">
                  {selectedLesson.signatureMoves}
                </p>
              </div>

              <div className="pt-3 border-t border-black/8 dark:border-white/10 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#5c5955] dark:text-[#b8beca]">
                  <Compass size={13} className="text-[#81b64c]" />
                  Core Ideas
                </div>
                <ul className="space-y-1.5 text-xs text-[#4a4742] dark:text-[#c7ccd6]">
                  {selectedLesson.keyGoals.map((goal, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-snug">
                      <span className="font-mono text-[11px] font-bold text-[#81b64c] mt-0.5 shrink-0">
                        0{idx + 1}
                      </span>
                      <span>{goal}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right Controls: Clean Role, Variation, Strength, and Start CTA */}
            <div className="p-5 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                {/* 1. Sparring Side */}
                <div className="space-y-2">
                  <span className="block text-xs font-display font-bold text-[#5c5955] dark:text-[#9ea6b5]">
                    Choose Your Side
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRoleMode('coach-plays')}
                      className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer touch-manipulation ${
                        roleMode === 'coach-plays'
                          ? 'border-[#81b64c] bg-[#81b64c]/10 dark:bg-[#81b64c]/15 ring-1 ring-[#81b64c]/30 text-[#1c1b18] dark:text-white'
                          : 'border-black/10 dark:border-white/10 bg-[#f4f3ef] dark:bg-[#1a1e26] text-[#5c5955] dark:text-[#b8beca] hover:border-black/20 dark:hover:border-white/20'
                      }`}
                    >
                      <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#232730] border border-black/10 dark:border-white/10 flex items-center justify-center shrink-0">
                        <span className="w-6 h-6">
                          <ChessPieceSvg
                            type="k"
                            color={selectedLesson.primarySide === 'w' ? 'b' : 'w'}
                          />
                        </span>
                      </span>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm leading-tight truncate">
                          Play {selectedLesson.primarySide === 'w' ? 'Black' : 'White'}
                        </div>
                        <div className="text-[11px] text-[#69655f] dark:text-[#9ea6b5] mt-0.5 truncate">
                          Defend against {selectedLesson.name}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRoleMode('user-plays')}
                      className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer touch-manipulation ${
                        roleMode === 'user-plays'
                          ? 'border-[#81b64c] bg-[#81b64c]/10 dark:bg-[#81b64c]/15 ring-1 ring-[#81b64c]/30 text-[#1c1b18] dark:text-white'
                          : 'border-black/10 dark:border-white/10 bg-[#f4f3ef] dark:bg-[#1a1e26] text-[#5c5955] dark:text-[#b8beca] hover:border-black/20 dark:hover:border-white/20'
                      }`}
                    >
                      <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#232730] border border-black/10 dark:border-white/10 flex items-center justify-center shrink-0">
                        <span className="w-6 h-6">
                          <ChessPieceSvg type="k" color={selectedLesson.primarySide} />
                        </span>
                      </span>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm leading-tight truncate">
                          Play {selectedLesson.primarySide === 'w' ? 'White' : 'Black'}
                        </div>
                        <div className="text-[11px] text-[#69655f] dark:text-[#9ea6b5] mt-0.5 truncate">
                          Practice playing {selectedLesson.name}
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2. Strategic Variation */}
                <div className="space-y-2">
                  <span className="block text-xs font-display font-bold text-[#5c5955] dark:text-[#9ea6b5]">
                    Opening Line
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {selectedLesson.variations.map((v) => {
                      const active = variationId === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setVariationId(v.id)}
                          className={`px-3.5 py-3 rounded-xl text-left border transition-all cursor-pointer touch-manipulation ${
                            active
                              ? 'border-[#81b64c] bg-[#81b64c]/10 dark:bg-[#81b64c]/15 text-[#1c1b18] dark:text-white'
                              : 'border-black/10 dark:border-white/10 bg-[#f4f3ef] dark:bg-[#1a1e26] text-[#5c5955] dark:text-[#b8beca] hover:border-black/20 dark:hover:border-white/20'
                          }`}
                        >
                          <div className="font-display font-bold text-xs sm:text-sm leading-tight">
                            {v.name}
                          </div>
                          <div className="text-[11px] text-[#69655f] dark:text-[#9ea6b5] mt-1 leading-snug">
                            {v.tagline}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Coach Strength Segmented Control */}
                <div className="space-y-2">
                  <span className="block text-xs font-display font-bold text-[#5c5955] dark:text-[#9ea6b5]">
                    Coach Strength
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#ebe9e4] dark:bg-[#1a1e26]">
                    {(
                      [
                        { id: 'friendly', label: 'Friendly' },
                        { id: 'club', label: 'Club' },
                        { id: 'strong', label: 'Strong' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStrength(s.id)}
                        className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-display font-bold transition-colors cursor-pointer touch-manipulation ${
                          strength === s.id
                            ? 'bg-white dark:bg-[#2d333f] text-[#1c1b18] dark:text-white shadow-sm'
                            : 'text-[#69655f] dark:text-[#9ea6b5] hover:text-[#1c1b18] dark:hover:text-white'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Primary Launch CTA */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={startNewGame}
                  className="btn-chess-primary w-full py-3.5 px-6 rounded-2xl text-sm sm:text-base font-display font-extrabold text-white inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                >
                  <Play size={16} fill="currentColor" />
                  Start {selectedLesson.name}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- ACTIVE SPARRING WORKSTATION ---
  const activeMoveForDeepExplain =
    viewPly > 0 && moves[viewPly - 1]?.color === coachColor ? moves[viewPly - 1] : null;

  return (
    <div className="w-full max-w-[1380px] mx-auto px-3 sm:px-6 py-4 flex-1 flex flex-col gap-3">
      {/* Clean Top Sparring Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              sessionRef.current++;
              getLiveStockfishEngine().stop();
              setInGame(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] text-[#1c1b18] dark:text-white font-semibold transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
          >
            <ArrowLeft size={14} />
            Openings
          </button>
          <span className="font-display font-bold text-sm text-[#1c1b18] dark:text-white truncate">
            {selectedLesson.name}
          </span>
          <span className="hidden sm:inline text-[#69655f] dark:text-[#a6a29a] whitespace-nowrap">
            · {currentPhase === 'opening' ? 'Opening Phase' : currentPhase === 'middlegame' ? 'Middlegame' : 'Endgame'}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowCandidateArrows((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
              showCandidateArrows
                ? 'bg-[#81b64c]/15 border-[#81b64c]/40 text-[#4c7525] dark:text-[#9bd365]'
                : 'bg-white dark:bg-[#302e2b] border-black/10 dark:border-white/10 text-[#5c5955] dark:text-[#b8b4ad]'
            }`}
          >
            {showCandidateArrows ? <Eye size={13} /> : <EyeOff size={13} />}
            Arrows
          </button>

          <button
            type="button"
            onClick={handleTakeback}
            disabled={moves.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] disabled:opacity-40 text-[#1c1b18] dark:text-white font-medium transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
            title="Undo your last move to try another candidate branch"
          >
            <Undo2 size={13} />
            Try Another Branch
          </button>

          <button
            type="button"
            onClick={startNewGame}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] text-[#1c1b18] dark:text-white font-medium transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
          >
            <RotateCcw size={13} />
            Restart
          </button>

          {moves.length >= 4 && (
            <button
              type="button"
              onClick={handleSendToFullReview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#81b64c]/18 text-[#4c7525] dark:text-[#9bd365] hover:bg-[#81b64c]/28 font-semibold transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
            >
              <Sparkles size={13} />
              Review Game
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Workstation */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_430px] xl:grid-cols-[minmax(0,1fr)_460px] gap-4 items-start flex-1">
        {/* Left Column: Board + EvalBar + Stationary Navigation */}
        <div className="flex flex-col items-center w-full">
          <div className="w-full max-w-[660px] flex flex-col gap-2">
            {/* Top Player Bar */}
            <div className="flex items-center justify-between px-1 pl-9 sm:pl-10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 rounded-md flex items-center justify-center border shrink-0 ${
                    topColor === 'w'
                      ? 'bg-white border-black/15 text-[#262421]'
                      : 'bg-[#2c2a26] border-white/15 text-[#d5d2cb]'
                  }`}
                >
                  {topColor === coachColor ? <GraduationCap size={15} /> : <User size={15} />}
                </div>
                <span className="font-display font-bold text-sm text-[#1c1b18] dark:text-white truncate">
                  {topName}
                </span>
                {topAdvantage > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#5d8734] dark:text-[#96cc60]">
                    +{topAdvantage}
                  </span>
                )}
              </div>
              {currentTurn === topColor && !gameOverText && (
                <span className="text-[11px] font-medium text-[#69655f] dark:text-[#a6a29a]">
                  {topColor === coachColor && coachThinking ? 'Thinking...' : 'To move'}
                </span>
              )}
            </div>

            {/* Eval Bar + Interactive Button-Click Chessboard */}
            <div className="flex items-stretch gap-2 w-full">
              <EvalBar
                scoreCp={displayEval.scoreCp}
                mateIn={displayEval.mateIn}
                checkmateWinner={displayEval.checkmateWinner}
                flipped={flipped}
              />
              <div className="flex-1 min-w-0">
                <ChessBoard
                  fen={currentFen}
                  theme={boardTheme}
                  flipped={flipped}
                  interactive={isViewingLive && liveTurn === userColor && !coachThinking && !gameOverText}
                  lastMove={currentLastMove}
                  arrows={candidateArrows}
                  onMove={handleUserMove}
                />
              </div>
            </div>

            {/* Bottom Player Bar */}
            <div className="flex items-center justify-between px-1 pl-9 sm:pl-10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 rounded-md flex items-center justify-center border shrink-0 ${
                    bottomColor === 'w'
                      ? 'bg-white border-black/15 text-[#262421]'
                      : 'bg-[#2c2a26] border-white/15 text-[#d5d2cb]'
                  }`}
                >
                  {bottomColor === coachColor ? <GraduationCap size={15} /> : <User size={15} />}
                </div>
                <span className="font-display font-bold text-sm text-[#1c1b18] dark:text-white truncate">
                  {bottomName}
                </span>
                {bottomAdvantage > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#5d8734] dark:text-[#96cc60]">
                    +{bottomAdvantage}
                  </span>
                )}
              </div>
              {currentTurn === bottomColor && !gameOverText && (
                <span className="text-[11px] font-medium text-[#69655f] dark:text-[#a6a29a]">
                  {bottomColor === coachColor && coachThinking ? 'Thinking...' : 'Your turn'}
                </span>
              )}
            </div>

            {/* Stationary Move Navigation Bar directly below board */}
            <div className="pl-9 sm:pl-10 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewPly(0)}
                  disabled={viewPly <= 0}
                  title="First move (Home)"
                  aria-label="Go to start"
                  className="h-10 w-10 shrink-0 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] disabled:opacity-35 flex items-center justify-center text-[#1c1b18] dark:text-white transition-colors cursor-pointer touch-manipulation"
                >
                  <ChevronFirst size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewPly((p) => Math.max(0, p - 1))}
                  disabled={viewPly <= 0}
                  title="Previous move (Left Arrow or J)"
                  aria-label="Previous move"
                  className="flex-1 h-10 px-3 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] disabled:opacity-35 text-xs sm:text-sm font-display font-semibold text-[#1c1b18] dark:text-white flex items-center justify-center gap-1 transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
                >
                  <ChevronLeft size={17} />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setViewPly((p) => Math.min(moves.length, p + 1))}
                  disabled={viewPly >= moves.length}
                  title="Next move (Right Arrow or L)"
                  aria-label="Next move"
                  className="btn-chess-primary flex-1 h-10 px-3 rounded-lg text-xs sm:text-sm font-display font-bold text-white flex items-center justify-center gap-1 cursor-pointer touch-manipulation whitespace-nowrap"
                >
                  Next
                  <ChevronRight size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewPly(moves.length)}
                  disabled={viewPly >= moves.length}
                  title="Latest move (End)"
                  aria-label="Go to latest move"
                  className="h-10 w-10 shrink-0 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] disabled:opacity-35 flex items-center justify-center text-[#1c1b18] dark:text-white transition-colors cursor-pointer touch-manipulation"
                >
                  <ChevronLast size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  title="Flip board (F)"
                  aria-label="Flip board"
                  className="h-10 w-10 shrink-0 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] flex items-center justify-center text-[#5c5955] dark:text-[#c7c3bc] transition-colors cursor-pointer touch-manipulation"
                >
                  <FlipVertical2 size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Opening & Full-Game Coach Panel */}
        <div className="w-full lg:h-[calc(100vh-128px)] lg:min-h-[600px] lg:max-h-[760px] rounded-xl bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 shadow-sm flex flex-col overflow-hidden">
          {/* Panel Header */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-black/10 dark:border-white/10 bg-[#f4f3ef]/70 dark:bg-[#211f1c]/70">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#81b64c]/18 text-[#5d8734] dark:text-[#96cc60] flex items-center justify-center shrink-0">
                <BookOpen size={15} />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-sm text-[#1c1b18] dark:text-white leading-tight truncate">
                  Live Sparring Coach
                </h2>
                <p className="text-[11px] text-[#69655f] dark:text-[#9c9890] truncate">
                  {coachThinking
                    ? 'Coach is choosing a move...'
                    : !isViewingLive
                      ? `Viewing move ${viewPly} of ${moves.length}`
                      : gameOverText
                        ? 'Game complete'
                        : 'Your turn — tap a piece or pick a candidate move'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAutoAiCoach((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                autoAiCoach
                  ? 'bg-[#81b64c]/15 border-[#81b64c]/40 text-[#4c7525] dark:text-[#9bd365]'
                  : 'bg-white dark:bg-[#302e2b] border-black/10 dark:border-white/10 text-[#69655f] dark:text-[#a6a29a]'
              }`}
              title="Automatically explain middlegame and endgame moves with AI Coach"
            >
              Auto AI: {autoAiCoach ? 'On' : 'Off'}
            </button>
          </div>

          {/* Scrollable Coach Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Return to live play banner if user stepped back */}
            {!isViewingLive && (
              <div className="rounded-lg bg-amber-500/12 border border-amber-500/25 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-900 dark:text-amber-200 font-medium">
                  Inspecting earlier move ({viewPly}/{moves.length})
                </span>
                <button
                  type="button"
                  onClick={() => setViewPly(moves.length)}
                  className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-semibold hover:bg-amber-700 transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
                >
                  Back to Live
                </button>
              </div>
            )}

            {/* Game Over Banner */}
            {gameOverText && (
              <div className="rounded-xl bg-[#81b64c]/15 border border-[#81b64c]/35 p-4 space-y-3">
                <p className="font-display font-bold text-base text-[#1c1b18] dark:text-white">
                  {gameOverText}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSendToFullReview}
                    className="btn-chess-primary flex-1 py-2.5 px-3 rounded-lg text-xs font-display font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                  >
                    <Sparkles size={14} />
                    Run Full Game Review
                  </button>
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="py-2.5 px-3.5 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 text-xs font-semibold text-[#1c1b18] dark:text-white hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] cursor-pointer touch-manipulation"
                  >
                    Play Again
                  </button>
                </div>
              </div>
            )}

            {/* Coach Move Explanation Card */}
            {displayedCoachNote ? (
              <div className="rounded-xl bg-[#f4f3ef] dark:bg-[#211f1c] border border-black/8 dark:border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display font-bold text-sm text-[#1c1b18] dark:text-white">
                    {displayedCoachNote.san
                      ? `Coach played ${displayedCoachNote.moveNumber}${displayedCoachNote.color === 'w' ? '.' : '...'} ${displayedCoachNote.san}`
                      : `Start of ${selectedLesson.name}`}
                  </div>
                  <span className="text-[11px] font-medium text-[#69655f] dark:text-[#9c9890]">
                    {displayedCoachNote.fromBook
                      ? 'Opening Book'
                      : displayedCoachNote.phase === 'endgame'
                        ? 'Endgame'
                        : 'Middlegame'}
                  </span>
                </div>

                {aiLoading && (
                  <div className="flex items-center gap-2 text-xs text-[#5d8734] dark:text-[#96cc60]">
                    <Loader2 size={13} className="animate-spin" />
                    Coach is explaining the idea and candidate plans...
                  </div>
                )}

                <div className="space-y-2.5 text-sm leading-relaxed">
                  <div>
                    <p className="text-[11px] font-semibold text-[#69655f] dark:text-[#9c9890] mb-0.5">
                      Why this move
                    </p>
                    <p className="text-[#1c1b18] dark:text-[#f2f0eb]">
                      {displayedCoachNote.whyPlayed}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-[#69655f] dark:text-[#9c9890] mb-0.5">
                      Benefit &amp; advantage gained
                    </p>
                    <p className="text-[#35332f] dark:text-[#dfdcd6]">
                      {displayedCoachNote.advantageGained}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-black/8 dark:border-white/8">
                    <p className="text-[11px] font-semibold text-[#5d8734] dark:text-[#96cc60] mb-0.5">
                      Strategy &amp; plan
                    </p>
                    <p className="text-xs text-[#35332f] dark:text-[#d5d2cb] leading-relaxed">
                      {displayedCoachNote.strategyNote}
                    </p>
                  </div>
                </div>

                {/* On-demand deeper AI explanation button (useful for book moves or if Auto AI is off) */}
                {activeMoveForDeepExplain && !displayedCoachNote.aiEnhanced && !aiLoading && (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = viewPly - 1;
                      const m = moves[idx];
                      if (!m) return;
                      void fetchAiCoachExplanation({
                        sessionToken: sessionRef.current,
                        moveIndex: idx,
                        coachMoveSan: m.san,
                        fenBefore: m.fenBefore,
                        fenAfter: m.fenAfter,
                        historySans: moves.slice(0, viewPly).map((x) => x.san),
                        phase: displayedCoachNote.phase,
                        evalText: formatEvalScore(m.evalAfterCp, m.mateAfter, m.checkmateWinnerAfter),
                        studentCandidates: displayedCoachNote.candidatesForStudent,
                        bookHint: displayedCoachNote.fromBook
                          ? `${displayedCoachNote.whyPlayed} ${displayedCoachNote.advantageGained}`
                          : undefined,
                      });
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-[#1c1b18] dark:bg-white/10 hover:bg-[#2f2d29] dark:hover:bg-white/16 text-white text-xs font-display font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
                  >
                    <Sparkles size={13} />
                    Explain Deeper with AI Coach
                  </button>
                )}

                {aiError && (
                  <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{aiError}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-[#f4f3ef] dark:bg-[#211f1c] border border-black/8 dark:border-white/10 p-4 flex items-center gap-2.5 text-sm text-[#5c5955] dark:text-[#b8b4ad]">
                <Loader2 size={16} className="animate-spin text-[#81b64c] shrink-0" />
                Coach is playing the opening move...
              </div>
            )}

            {/* 2–3 Strategic Candidate Moves Section */}
            {displayedCandidates.length > 0 && !gameOverText && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#1c1b18] dark:text-white">
                    <GitBranch size={14} className="text-[#81b64c]" />
                    Your Candidate Moves (Choose Your Strategy)
                  </div>
                  <span className="text-[11px] text-[#75716b] dark:text-[#9c9890]">
                    Tap to play
                  </span>
                </div>

                <div className="space-y-2">
                  {displayedCandidates.slice(0, 3).map((cand, idx) => {
                    const accentColors = ['#81b64c', '#3b82f6', '#e6912c'];
                    const canPlayNow = isViewingLive && liveTurn === userColor && !coachThinking;
                    return (
                      <button
                        key={`${cand.san}-${idx}`}
                        type="button"
                        disabled={!canPlayNow}
                        onClick={() => handlePlayCandidate(cand)}
                        onMouseEnter={() => setHoveredCandidateSan(cand.san)}
                        onMouseLeave={() => setHoveredCandidateSan(null)}
                        className="w-full text-left p-3 rounded-xl bg-white dark:bg-[#262421] border border-black/10 dark:border-white/10 hover:border-[#81b64c] disabled:opacity-65 transition-all cursor-pointer touch-manipulation space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: accentColors[idx % accentColors.length] }}
                              aria-hidden="true"
                            />
                            <span className="font-mono font-bold text-sm text-[#1c1b18] dark:text-white">
                              {cand.san}
                            </span>
                            {cand.name && (
                              <span className="text-xs font-semibold text-[#35332f] dark:text-[#d5d2cb] truncate">
                                {cand.name}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-[#5d8734] dark:text-[#96cc60] shrink-0">
                            {cand.style}
                            {cand.evalText ? ` · ${cand.evalText}` : ''}
                          </span>
                        </div>
                        <p className="text-xs text-[#5c5955] dark:text-[#b8b4ad] leading-relaxed pl-4">
                          {cand.idea}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Compact Move History Strip */}
            {moves.length > 0 && (
              <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-1.5">
                <p className="text-[11px] font-semibold text-[#69655f] dark:text-[#9c9890]">
                  Moves Played ({moves.length})
                </p>
                <div className="flex flex-wrap gap-1">
                  {moves.map((m) => (
                    <button
                      key={m.ply}
                      type="button"
                      onClick={() => setViewPly(m.ply)}
                      className={`px-2 py-1 rounded text-xs font-mono transition-colors cursor-pointer touch-manipulation ${
                        viewPly === m.ply
                          ? 'bg-[#81b64c]/25 text-[#1c1b18] dark:text-white font-bold'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/10 dark:hover:bg-white/12'
                      }`}
                    >
                      {m.color === 'w' ? `${m.moveNumber}. ` : ''}
                      {m.san}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
