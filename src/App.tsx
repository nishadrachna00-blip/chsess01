import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Check,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Copy,
  Cpu,
  FlipVertical2,
  Globe,
  GraduationCap,
  History,
  Home,
  List,
  Loader2,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  AnalyzedGame,
  AppView,
  BoardThemeId,
  ClassificationConfigMap,
  PieceColor,
  PositionEval,
  ReviewedMove,
} from './types/chess';
import {
  calculateMaterialBalance,
  formatEvalScore,
} from './chess/classifications';
import {
  reclassifyAnalyzedGame,
  runFullGameReview,
  type ReviewProgress,
} from './chess/gameReviewer';
import { identifyOpening } from './chess/openings';
import { soundManager } from './chess/sound';
import { getLiveStockfishEngine } from './chess/stockfishEngine';
import {
  clearPausedOfflineMatch,
  clearPausedOnlineMatch,
  clearUsername,
  loadAnalyzedGames,
  loadBoardTheme,
  loadClassificationConfig,
  loadPausedOfflineMatch,
  loadPausedOnlineMatch,
  loadRecentUsernames,
  loadSoundEnabled,
  loadUiTheme,
  loadUsername,
  saveAnalyzedGames,
  saveBoardTheme,
  saveClassificationConfig,
  saveSoundEnabled,
  saveUiTheme,
  saveUsername,
  type PausedOfflineMatch,
  type PausedOnlineMatch,
} from './chess/storage';
import { BOARD_THEMES, BOARD_THEME_LIST } from './chess/themes';
import { BrandMark } from './components/BrandMark';
import { ChessBoard, type BoardArrow } from './components/ChessBoard';
import { ClassificationSettingsModal } from './components/ClassificationSettingsModal';
import { CoachPanel } from './components/CoachPanel';
import { EnginePanel } from './components/EnginePanel';
import { EvalBar } from './components/EvalBar';
import { GameReportModal } from './components/GameReportModal';
import { GameReviewSummary } from './components/GameReviewSummary';
import { HistoryView } from './components/HistoryView';
import { HomeHub } from './components/HomeHub';
import { ImportModal } from './components/ImportModal';
import { MoveList, type MoveListItem } from './components/MoveList';
import { OpeningsView } from './components/OpeningsView';
import { PlayFriendView, type PlayLaunchPreset } from './components/PlayFriendView';
import { StatsDashboard } from './components/StatsDashboard';
import { UsernameGate } from './components/UsernameGate';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface ManualMoveEntry {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  san: string;
  uci: string;
  from: string;
  to: string;
  fenAfter: string;
  isCapture: boolean;
  isCastle: boolean;
  isCheck: boolean;
}

export default function App() {
  // Persisted app preferences
  const [username, setUsername] = useState<string | null>(() => loadUsername());
  const [recentUsernames, setRecentUsernames] = useState<string[]>(() => loadRecentUsernames());
  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>(() => loadUiTheme());
  const [boardThemeId, setBoardThemeId] = useState<BoardThemeId>(() => loadBoardTheme());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const enabled = loadSoundEnabled();
    soundManager.enabled = enabled;
    return enabled;
  });
  const [classificationConfig, setClassificationConfig] = useState<ClassificationConfigMap>(() =>
    loadClassificationConfig()
  );
  const [savedGames, setSavedGames] = useState<AnalyzedGame[]>(() => loadAnalyzedGames());
  const [pausedOffline, setPausedOffline] = useState<PausedOfflineMatch | null>(() =>
    loadPausedOfflineMatch()
  );
  const [pausedOnline, setPausedOnline] = useState<PausedOnlineMatch | null>(() =>
    loadPausedOnlineMatch()
  );

  const refreshPausedMatches = useCallback(() => {
    setPausedOffline(loadPausedOfflineMatch());
    setPausedOnline(loadPausedOnlineMatch());
  }, []);

  const handleSignInUsername = (rawName: string) => {
    const saved = saveUsername(rawName);
    setUsername(saved);
    setRecentUsernames(loadRecentUsernames());
  };

  const handleSignOutUsername = () => {
    clearUsername();
    setDrawerOpen(false);
    setUsername(null);
    setRecentUsernames(loadRecentUsernames());
  };

  // Navigation & modals (supports ?room=CODE invite links straight into Online Play)
  const [playPreset, setPlayPreset] = useState<PlayLaunchPreset | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room')?.trim().toUpperCase();
    if (room && room.length >= 4) {
      return {
        connection: 'online',
        rules: 'classic',
        joinCode: room.slice(0, 6),
        lockedConnection: true,
      };
    }
    return null;
  });
  const [view, setView] = useState<AppView>(() => {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room')?.trim();
    return room && room.length >= 4 ? 'play' : 'home';
  });
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inActivePlayMatch, setInActivePlayMatch] = useState(false);
  const optionsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (view !== 'play') {
      setInActivePlayMatch(false);
    }
    if (view === 'home') {
      refreshPausedMatches();
    }
  }, [view, refreshPausedMatches]);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    if (!optionsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOptionsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [optionsOpen]);

  // Active Game Review state (starts unselected so user picks which game to analyze)
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [reviewPly, setReviewPly] = useState<number>(0);
  const [reviewSubTab, setReviewSubTab] = useState<'summary' | 'coach' | 'moves' | 'engine'>(
    'summary'
  );
  const [reviewProgress, setReviewProgress] = useState<ReviewProgress | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const reviewAbortRef = useRef<AbortController | null>(null);

  // Exploratory sideline while in Game Review (user drags pieces off the main game line)
  const [sidelineFen, setSidelineFen] = useState<string | null>(null);
  const [sidelineLastMove, setSidelineLastMove] = useState<{ from: string; to: string } | null>(
    null
  );

  // Interactive Analysis Board state
  const [analysisInitialFen, setAnalysisInitialFen] = useState<string>(START_FEN);
  const [analysisMoves, setAnalysisMoves] = useState<ManualMoveEntry[]>([]);
  const [analysisPly, setAnalysisPly] = useState<number>(0);
  const [analysisRightTab, setAnalysisRightTab] = useState<'engine' | 'coach'>('engine');
  const [vsEngine, setVsEngine] = useState<boolean>(false);

  // Shared board controls & live Stockfish state
  const [flipped, setFlipped] = useState<boolean>(false);
  const [engineEnabled, setEngineEnabled] = useState<boolean>(true);
  const [engineDepth, setEngineDepth] = useState<number>(16);
  const [showArrows, setShowArrows] = useState<boolean>(true);
  const [liveEval, setLiveEval] = useState<PositionEval | null>(null);
  const [engineBusy, setEngineBusy] = useState<boolean>(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState<'pgn' | 'fen' | null>(null);

  const activeGame = useMemo(
    () => savedGames.find((g) => g.id === activeGameId) ?? null,
    [savedGames, activeGameId]
  );

  const boardTheme = BOARD_THEMES[boardThemeId];

  // Sync light/dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', uiTheme === 'dark');
    saveUiTheme(uiTheme);
  }, [uiTheme]);

  useEffect(() => {
    saveBoardTheme(boardThemeId);
  }, [boardThemeId]);

  useEffect(() => {
    soundManager.enabled = soundEnabled;
    saveSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    saveAnalyzedGames(savedGames);
  }, [savedGames]);

  // Determine the currently visible board FEN, last move, turn, opening, and active ReviewedMove
  const isReviewPickerScreen = view === 'review' && !activeGame && reviewProgress === null;
  const isBoardScreen =
    (view === 'review' && (Boolean(activeGame) || reviewProgress !== null)) ||
    view === 'analysis';

  const activeReviewedMove: ReviewedMove | null = useMemo(() => {
    if (view !== 'review' || !activeGame || sidelineFen !== null) return null;
    if (reviewPly <= 0 || reviewPly > activeGame.moves.length) return null;
    return activeGame.moves[reviewPly - 1];
  }, [view, activeGame, reviewPly, sidelineFen]);

  const currentFen = useMemo(() => {
    if (view === 'review') {
      if (sidelineFen) return sidelineFen;
      if (!activeGame) return START_FEN;
      if (reviewPly <= 0) return activeGame.initialFen;
      const move = activeGame.moves[reviewPly - 1];
      return move ? move.fenAfter : activeGame.initialFen;
    }
    // Analysis board
    if (analysisPly <= 0) return analysisInitialFen;
    return analysisMoves[analysisPly - 1]?.fenAfter ?? analysisInitialFen;
  }, [view, sidelineFen, activeGame, reviewPly, analysisPly, analysisInitialFen, analysisMoves]);

  const currentTurn: PieceColor = useMemo(() => {
    const parts = currentFen.split(' ');
    return parts[1] === 'b' ? 'b' : 'w';
  }, [currentFen]);

  const currentLastMove = useMemo(() => {
    if (view === 'review') {
      if (sidelineFen) return sidelineLastMove;
      if (activeReviewedMove) {
        return { from: activeReviewedMove.from, to: activeReviewedMove.to };
      }
      return null;
    }
    const m = analysisPly > 0 ? analysisMoves[analysisPly - 1] : null;
    return m ? { from: m.from, to: m.to } : null;
  }, [view, sidelineFen, sidelineLastMove, activeReviewedMove, analysisPly, analysisMoves]);

  const recentSans = useMemo(() => {
    if (view === 'review' && activeGame) {
      return activeGame.moves.slice(0, reviewPly).map((m) => m.san);
    }
    return analysisMoves.slice(0, analysisPly).map((m) => m.san);
  }, [view, activeGame, reviewPly, analysisMoves, analysisPly]);

  const currentOpeningLabel = useMemo(() => {
    if (view === 'review' && activeGame && !sidelineFen) {
      if (activeGame.openingName) {
        return activeGame.ecoCode
          ? `${activeGame.ecoCode} · ${activeGame.openingName}`
          : activeGame.openingName;
      }
    }
    const isStdStart =
      view === 'analysis' ? analysisInitialFen.startsWith('rnbqkbnr/pppppppp') : true;
    if (isStdStart && recentSans.length > 0) {
      const match = identifyOpening(recentSans);
      if (match) return `${match.eco} · ${match.name}`;
    }
    return 'Starting Position';
  }, [view, activeGame, sidelineFen, analysisInitialFen, recentSans]);

  // Run live Stockfish 19 WASM evaluation on the active board position (debounced cleanly)
  // Pauses while a full-game batch review is actively running to keep CPU snappy.
  useEffect(() => {
    if (!isBoardScreen || !engineEnabled || reviewProgress !== null) {
      setEngineBusy(false);
      return;
    }

    let cancelled = false;
    const engine = getLiveStockfishEngine();
    setEngineBusy(true);
    setEngineError(null);

    const timer = window.setTimeout(() => {
      engine
        .evaluatePosition(currentFen, {
          depth: engineDepth,
          multiPv: 3,
          onUpdate: (ev) => {
            if (!cancelled) {
              setLiveEval(ev);
            }
          },
        })
        .then((finalEv) => {
          if (!cancelled) {
            setLiveEval(finalEv);
            setEngineBusy(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : 'Stockfish worker failed to evaluate.';
            if (!msg.toLowerCase().includes('superseded')) {
              setEngineError(msg);
            }
            setEngineBusy(false);
          }
        });
    }, 110);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      engine.stop();
    };
  }, [currentFen, isBoardScreen, engineEnabled, engineDepth, reviewProgress]);

  // Play vs Stockfish automatic bot reply in Analysis mode
  useEffect(() => {
    if (view !== 'analysis' || !vsEngine || reviewProgress !== null) return;
    const botColor: PieceColor = flipped ? 'w' : 'b';
    if (currentTurn !== botColor) return;

    const chess = new Chess(currentFen);
    if (chess.isGameOver()) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const engine = getLiveStockfishEngine();
        const ev = await engine.evaluatePosition(currentFen, { depth: 12, multiPv: 1 });
        if (cancelled || !ev.bestMoveUci) return;
        const from = ev.bestMoveUci.slice(0, 2);
        const to = ev.bestMoveUci.slice(2, 4);
        const promo = ev.bestMoveUci.length > 4 ? (ev.bestMoveUci[4] as 'q' | 'r' | 'b' | 'n') : undefined;
        handleBoardMove(from, to, promo);
      } catch {
        // Ignore bot interruption
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [view, vsEngine, currentFen, currentTurn, flipped, reviewProgress]);

  // Evaluation bar score (prefers stored Game Review eval when viewing a reviewed move, or live Stockfish)
  const displayEval = useMemo(() => {
    // Show an exact 50/50 equal bar (0.0) before any move is played from the starting position
    if (currentFen === START_FEN) {
      return { scoreCp: 0, mateIn: null, checkmateWinner: null as PieceColor | null };
    }
    if (view === 'review' && activeGame && !sidelineFen) {
      if (reviewPly === 0) {
        const firstMove = activeGame.moves[0];
        if (firstMove) {
          return {
            scoreCp: firstMove.evalBeforeCp,
            mateIn: firstMove.mateBefore,
            checkmateWinner: null as PieceColor | null,
          };
        }
      } else if (activeReviewedMove) {
        return {
          scoreCp: activeReviewedMove.evalAfterCp,
          mateIn: activeReviewedMove.mateAfter,
          checkmateWinner: activeReviewedMove.checkmateWinnerAfter ?? null,
        };
      }
    }
    if (liveEval && liveEval.fen === currentFen) {
      return {
        scoreCp: liveEval.scoreCp,
        mateIn: liveEval.mateIn,
        checkmateWinner: liveEval.checkmateWinner ?? null,
      };
    }
    return { scoreCp: 0, mateIn: null, checkmateWinner: null as PieceColor | null };
  }, [view, activeGame, sidelineFen, reviewPly, activeReviewedMove, liveEval, currentFen]);

  // Arrows on the board:
  // In Game Review on a suboptimal move -> show green arrow for Stockfish's best move from the previous position if previewing or live best move!
  const boardArrows: BoardArrow[] = useMemo(() => {
    if (!showArrows) return [];
    const list: BoardArrow[] = [];

    if (view === 'review' && activeReviewedMove && !sidelineFen) {
      // Show live engine's best reply for the current position in subtle blue-green
      if (liveEval && liveEval.fen === currentFen && liveEval.bestMoveUci && liveEval.bestMoveUci.length >= 4) {
        list.push({
          from: liveEval.bestMoveUci.slice(0, 2),
          to: liveEval.bestMoveUci.slice(2, 4),
          color: '#81b64c',
        });
      }
      return list;
    }

    if (liveEval && liveEval.fen === currentFen && liveEval.bestMoveUci && liveEval.bestMoveUci.length >= 4) {
      list.push({
        from: liveEval.bestMoveUci.slice(0, 2),
        to: liveEval.bestMoveUci.slice(2, 4),
        color: '#81b64c',
      });
    }
    return list;
  }, [showArrows, view, activeReviewedMove, sidelineFen, liveEval, currentFen]);

  // Move sound trigger helper
  const triggerMoveSound = (opts: { isCheck?: boolean; isCapture?: boolean; isCastle?: boolean }) => {
    if (opts.isCheck) soundManager.playCheck();
    else if (opts.isCastle) soundManager.playCastle();
    else if (opts.isCapture) soundManager.playCapture();
    else soundManager.playMove();
  };

  // Interactive board move handler (supports Analysis moves AND Review "what-if" sidelines!)
  const handleBoardMove = useCallback(
    (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n'): boolean => {
      try {
        const chess = new Chess(currentFen);
        const move = chess.move({ from, to, promotion: promotion ?? 'q' });
        if (!move) return false;

        const isCheck = chess.inCheck();
        const isCapture = Boolean(move.captured);
        const isCastle = move.flags.includes('k') || move.flags.includes('q');
        triggerMoveSound({ isCheck, isCapture, isCastle });

        if (chess.isGameOver()) {
          window.setTimeout(() => soundManager.playGameEnd(), 160);
        }

        if (view === 'review') {
          // Check if the user played the exact next move of the reviewed game!
          if (!sidelineFen && activeGame && reviewPly < activeGame.moves.length) {
            const nextMove = activeGame.moves[reviewPly];
            if (nextMove.from === from && nextMove.to === to) {
              setReviewPly(reviewPly + 1);
              return true;
            }
          }
          // Otherwise enter exploratory sideline
          setSidelineFen(chess.fen());
          setSidelineLastMove({ from: move.from, to: move.to });
          return true;
        }

        // Analysis board mode: branch/append move cleanly
        const truncated = analysisMoves.slice(0, analysisPly);
        const nextPly = truncated.length + 1;
        const entry: ManualMoveEntry = {
          ply: nextPly,
          moveNumber: Math.floor((nextPly - 1) / 2) + 1,
          color: move.color,
          san: move.san,
          uci: `${move.from}${move.to}${move.promotion ?? ''}`,
          from: move.from,
          to: move.to,
          fenAfter: chess.fen(),
          isCapture,
          isCastle,
          isCheck,
        };
        setAnalysisMoves([...truncated, entry]);
        setAnalysisPly(nextPly);
        return true;
      } catch {
        return false;
      }
    },
    [currentFen, view, sidelineFen, activeGame, reviewPly, analysisMoves, analysisPly]
  );

  // Step to a ply in Review or Analysis
  const handleSelectPly = useCallback(
    (ply: number) => {
      if (view === 'review' && activeGame) {
        const clamped = Math.max(0, Math.min(activeGame.moves.length, ply));
        setSidelineFen(null);
        setSidelineLastMove(null);
        if (clamped !== reviewPly) {
          setReviewPly(clamped);
          if (clamped > 0) {
            const m = activeGame.moves[clamped - 1];
            triggerMoveSound({
              isCheck: m.isCheck,
              isCapture: m.isCapture,
              isCastle: m.isCastle,
            });
          }
        }
      } else if (view === 'analysis') {
        const clamped = Math.max(0, Math.min(analysisMoves.length, ply));
        if (clamped !== analysisPly) {
          setAnalysisPly(clamped);
          if (clamped > 0) {
            const m = analysisMoves[clamped - 1];
            triggerMoveSound({
              isCheck: m.isCheck,
              isCapture: m.isCapture,
              isCastle: m.isCastle,
            });
          }
        }
      }
    },
    [view, activeGame, reviewPly, analysisMoves, analysisPly]
  );

  // Preview the engine's better move from the position BEFORE the current reviewed move
  const handlePreviewBestMove = useCallback(
    (uci: string) => {
      if (!activeReviewedMove || uci.length < 4) return;
      try {
        const chess = new Chess(activeReviewedMove.fenBefore);
        const move = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : 'q',
        });
        if (!move) return;
        triggerMoveSound({
          isCheck: chess.inCheck(),
          isCapture: Boolean(move.captured),
          isCastle: move.flags.includes('k') || move.flags.includes('q'),
        });
        setSidelineFen(chess.fen());
        setSidelineLastMove({ from: move.from, to: move.to });
      } catch {
        // Ignore invalid preview
      }
    },
    [activeReviewedMove]
  );

  // Keyboard shortcuts for smooth chess navigation (ArrowLeft/J, ArrowRight/L, Home, End, F)
  useEffect(() => {
    if (!isBoardScreen || importOpen || settingsOpen || reportModalOpen) return;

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

      const maxPly = view === 'review' ? activeGame?.moves.length ?? 0 : analysisMoves.length;
      const curPly = view === 'review' ? reviewPly : analysisPly;
      const lowerKey = e.key.toLowerCase();

      if (e.key === 'ArrowLeft' || lowerKey === 'j') {
        e.preventDefault();
        handleSelectPly(curPly - 1);
      } else if (e.key === 'ArrowRight' || lowerKey === 'l') {
        e.preventDefault();
        handleSelectPly(curPly + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleSelectPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        handleSelectPly(maxPly);
      } else if (lowerKey === 'f') {
        setFlipped((f) => !f);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isBoardScreen,
    importOpen,
    settingsOpen,
    reportModalOpen,
    view,
    activeGame,
    analysisMoves.length,
    reviewPly,
    analysisPly,
    handleSelectPly,
  ]);

  // Run full local Stockfish 19 Game Review (or reanalyze an existing saved game in place)
  const handleRunGameReview = async (
    pgn: string,
    depth: number,
    playerColor: PieceColor | 'both',
    existingGameId?: string
  ) => {
    reviewAbortRef.current?.abort();
    const controller = new AbortController();
    reviewAbortRef.current = controller;

    setView('review');
    setReviewError(null);
    setSidelineFen(null);
    setSidelineLastMove(null);
    setReviewProgress({
      currentPly: 0,
      totalPlies: 1,
      percent: 2,
      statusText: 'Initializing local Stockfish 19 WASM...',
    });

    try {
      const reviewed = await runFullGameReview({
        pgn,
        depth,
        playerColor,
        classificationConfig,
        existingGameId,
        onProgress: (p) => setReviewProgress(p),
        signal: controller.signal,
      });

      setSavedGames((prev) =>
        existingGameId
          ? prev.map((g) => (g.id === existingGameId ? reviewed : g))
          : [reviewed, ...prev]
      );
      setActiveGameId(reviewed.id);
      setReviewPly(reviewed.moves.length);
      setReviewSubTab('summary');
      setFlipped(playerColor === 'b');
      setReviewProgress(null);
      soundManager.playGameEnd();
    } catch (err) {
      setReviewProgress(null);
      const msg = err instanceof Error ? err.message : 'Game review failed.';
      if (!msg.toLowerCase().includes('cancelled')) {
        setReviewError(msg);
      }
    }
  };

  // Review moves manually entered on the Analysis Board
  const handleReviewAnalysisBoard = () => {
    if (analysisMoves.length === 0) return;
    const chess = new Chess(analysisInitialFen);
    for (const m of analysisMoves) {
      chess.move({ from: m.from, to: m.to, promotion: m.uci.length > 4 ? m.uci[4] : undefined });
    }
    if (analysisInitialFen !== START_FEN) {
      chess.setHeader('FEN', analysisInitialFen);
      chess.setHeader('SetUp', '1');
    }
    chess.setHeader('White', 'White');
    chess.setHeader('Black', 'Black');
    const pgn = chess.pgn();
    void handleRunGameReview(pgn, 14, flipped ? 'b' : 'w');
  };

  // Update classification settings & immediately re-classify all saved games!
  const handleSaveClassificationConfig = (nextConfig: ClassificationConfigMap) => {
    setClassificationConfig(nextConfig);
    saveClassificationConfig(nextConfig);
    setSavedGames((prev) => prev.map((g) => reclassifyAnalyzedGame(g, nextConfig)));
  };

  // Persist cached AI explanation on a reviewed move
  const handleSaveMoveExplanation = (ply: number, explanation: string) => {
    if (!activeGameId) return;
    setSavedGames((prev) =>
      prev.map((g) =>
        g.id !== activeGameId
          ? g
          : {
              ...g,
              moves: g.moves.map((m) => (m.ply === ply ? { ...m, aiExplanation: explanation } : m)),
            }
      )
    );
  };

  const handleSaveGameSummary = (gameId: string, summary: string) => {
    setSavedGames((prev) =>
      prev.map((g) => (g.id === gameId ? { ...g, aiGameSummary: summary } : g))
    );
  };

  const handleCopyText = async (type: 'pgn' | 'fen') => {
    let text = currentFen;
    if (type === 'pgn') {
      if (view === 'review' && activeGame) {
        text = activeGame.pgn;
      } else {
        const chess = new Chess(analysisInitialFen);
        for (const m of analysisMoves) {
          chess.move({ from: m.from, to: m.to, promotion: m.uci.length > 4 ? m.uci[4] : undefined });
        }
        text = chess.pgn();
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFlag(type);
      window.setTimeout(() => setCopiedFlag(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  // Player strip info + material advantage
  const material = useMemo(() => calculateMaterialBalance(currentFen), [currentFen]);
  const topColor: PieceColor = flipped ? 'w' : 'b';
  const bottomColor: PieceColor = flipped ? 'b' : 'w';

  const getPlayerLabel = (color: PieceColor) => {
    if (view === 'review' && activeGame) {
      return {
        name: color === 'w' ? activeGame.headers.white : activeGame.headers.black,
        elo: color === 'w' ? activeGame.headers.whiteElo : activeGame.headers.blackElo,
      };
    }
    if (view === 'analysis' && vsEngine && color === (flipped ? 'w' : 'b')) {
      return { name: 'Stockfish 19', elo: 'WASM' };
    }
    return { name: color === 'w' ? 'White' : 'Black', elo: undefined };
  };

  const topPlayer = getPlayerLabel(topColor);
  const bottomPlayer = getPlayerLabel(bottomColor);
  const topAdvantage = topColor === 'w' ? material.diff : -material.diff;
  const bottomAdvantage = bottomColor === 'w' ? material.diff : -material.diff;

  // Move list items for current view
  const moveListItems: MoveListItem[] = useMemo(() => {
    if (view === 'review' && activeGame) {
      return activeGame.moves.map((m) => ({
        ply: m.ply,
        moveNumber: m.moveNumber,
        color: m.color,
        san: m.san,
        classification: m.classification,
        evalLabel: formatEvalScore(m.evalAfterCp, m.mateAfter),
      }));
    }
    return analysisMoves.map((m) => ({
      ply: m.ply,
      moveNumber: m.moveNumber,
      color: m.color,
      san: m.san,
    }));
  }, [view, activeGame, analysisMoves]);

  // Classification badge displayed on destination square in Review mode
  const boardClassificationBadge = useMemo(() => {
    if (view !== 'review' || !activeReviewedMove || sidelineFen) return null;
    const cfg = classificationConfig[activeReviewedMove.classification];
    if (!cfg) return null;
    return {
      square: activeReviewedMove.to,
      config: cfg,
    };
  }, [view, activeReviewedMove, sidelineFen, classificationConfig]);

  if (!username) {
    return (
      <UsernameGate
        recentUsernames={recentUsernames}
        onSignIn={handleSignInUsername}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f6f3] dark:bg-[#15181e] text-[#14161a] dark:text-[#f3f4f6]">
      {/* Refined Glassmorphic Minimal Header with 3-Line Side Menu Trigger (hidden during active matches) */}
      {!(view === 'play' && inActivePlayMatch) && (
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-3 bg-white/85 dark:bg-[#15181e]/85 backdrop-blur-md border-b border-black/[0.07] dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="w-10 h-10 -ml-1.5 rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center text-[#14161a] dark:text-[#f3f4f6] transition-colors cursor-pointer touch-manipulation"
            >
              <Menu size={20} />
            </button>

            <button
              type="button"
              onClick={() => setView('home')}
              className="cursor-pointer touch-manipulation text-base sm:text-[17px]"
            >
              <BrandMark size="sm" />
            </button>
          </div>

          {/* Quiet current section context on sub-pages */}
          {view !== 'home' && (
            <span className="text-xs font-display font-semibold text-[#646b78] dark:text-[#94a0b4] whitespace-nowrap">
              {view === 'play'
                ? playPreset?.connection === 'online'
                  ? 'Play Online'
                  : 'Pass & Play'
                : view === 'openings'
                  ? 'Learn Openings'
                  : view === 'review'
                    ? 'Game Review'
                    : view === 'analysis'
                      ? 'Analysis Board'
                      : view === 'history'
                        ? 'Saved Games'
                        : 'Performance Stats'}
            </span>
          )}
        </header>
      )}

      {/* Slide-Out Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
            onClick={() => setDrawerOpen(false)}
          />

          {/* Drawer Panel */}
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-[#1b1f27] border-r border-black/[0.08] dark:border-white/[0.08] shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div className="p-4 space-y-5">
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-3.5 border-b border-black/[0.07] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setView('home');
                    setDrawerOpen(false);
                  }}
                  className="cursor-pointer text-base"
                >
                  <BrandMark size="sm" />
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-9 h-9 rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center text-[#5e6470] dark:text-[#94a0b4] cursor-pointer touch-manipulation"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Active Signed-In Profile */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.06] dark:border-white/[0.07]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#81b64c]/18 text-[#497222] dark:text-[#9bd365] font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                    {username.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-[#14161a] dark:text-[#f5f6f8] truncate leading-tight">
                      {username}
                    </div>
                    <div className="text-[11px] text-[#646b78] dark:text-[#94a0b4]">
                      Signed in
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOutUsername}
                  title="Switch username"
                  aria-label="Switch username"
                  className="p-2 rounded-xl text-[#646b78] dark:text-[#94a0b4] hover:text-[#14161a] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0 touch-manipulation"
                >
                  <LogOut size={15} />
                </button>
              </div>

              {/* Navigation Links */}
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setView('home');
                    setDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-display transition-colors cursor-pointer touch-manipulation ${
                    view === 'home'
                      ? 'bg-[#81b64c]/16 text-[#41651e] dark:text-[#9bd365] font-bold'
                      : 'text-[#35332f] dark:text-[#dfdcd6] hover:bg-black/5 dark:hover:bg-white/8 font-medium'
                  }`}
                >
                  <Home
                    size={18}
                    className={
                      view === 'home'
                        ? 'text-[#5d8734] dark:text-[#9bd365]'
                        : 'text-[#69655f] dark:text-[#a6a29a]'
                    }
                  />
                  <span className="truncate">Home</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPlayPreset({ connection: 'offline', rules: 'classic', lockedConnection: true });
                    setView('play');
                    setDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-display transition-colors cursor-pointer touch-manipulation ${
                    view === 'play' && playPreset?.connection !== 'online'
                      ? 'bg-[#81b64c]/16 text-[#41651e] dark:text-[#9bd365] font-bold'
                      : 'text-[#35332f] dark:text-[#dfdcd6] hover:bg-black/5 dark:hover:bg-white/8 font-medium'
                  }`}
                >
                  <Users
                    size={18}
                    className={
                      view === 'play' && playPreset?.connection !== 'online'
                        ? 'text-[#5d8734] dark:text-[#9bd365]'
                        : 'text-[#69655f] dark:text-[#a6a29a]'
                    }
                  />
                  <span className="truncate">Pass &amp; Play</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPlayPreset({ connection: 'online', rules: 'classic', lockedConnection: true });
                    setView('play');
                    setDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-display transition-colors cursor-pointer touch-manipulation ${
                    view === 'play' && playPreset?.connection === 'online'
                      ? 'bg-[#81b64c]/16 text-[#41651e] dark:text-[#9bd365] font-bold'
                      : 'text-[#35332f] dark:text-[#dfdcd6] hover:bg-black/5 dark:hover:bg-white/8 font-medium'
                  }`}
                >
                  <Globe
                    size={18}
                    className={
                      view === 'play' && playPreset?.connection === 'online'
                        ? 'text-[#5d8734] dark:text-[#9bd365]'
                        : 'text-[#69655f] dark:text-[#a6a29a]'
                    }
                  />
                  <span className="truncate">Play Online</span>
                </button>

                {(
                  [
                    { id: 'openings', label: 'Learn Openings', icon: BookOpen },
                    { id: 'review', label: 'Game Review', icon: Sparkles },
                    { id: 'analysis', label: 'Analysis Board', icon: Cpu },
                    {
                      id: 'history',
                      label: savedGames.length > 0 ? `Saved Games (${savedGames.length})` : 'Saved Games',
                      icon: History,
                    },
                    { id: 'stats', label: 'Performance Stats', icon: BarChart3 },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = view === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'review' && reviewProgress === null) {
                          setActiveGameId(null);
                          setSidelineFen(null);
                          setSidelineLastMove(null);
                          setReviewError(null);
                        }
                        setView(item.id);
                        setDrawerOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-display transition-colors cursor-pointer touch-manipulation ${
                        active
                          ? 'bg-[#81b64c]/16 text-[#41651e] dark:text-[#9bd365] font-bold'
                          : 'text-[#35332f] dark:text-[#dfdcd6] hover:bg-black/5 dark:hover:bg-white/8 font-medium'
                      }`}
                    >
                      <Icon size={18} className={active ? 'text-[#5d8734] dark:text-[#9bd365]' : 'text-[#69655f] dark:text-[#a6a29a]'} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Quick Actions */}
              <div className="pt-3 border-t border-black/8 dark:border-white/10 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setImportOpen(true);
                  }}
                  className="btn-chess-primary w-full py-2.5 px-4 rounded-xl text-sm font-display font-bold text-white flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                >
                  <Upload size={15} />
                  Import PGN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-display font-semibold text-[#5c5955] dark:text-[#b8b4ad] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer touch-manipulation"
                >
                  <Settings2 size={16} />
                  Customize Move Symbols
                </button>
              </div>
            </div>

            {/* Bottom Appearance & Board Theme Controls */}
            <div className="p-4 border-t border-black/[0.07] dark:border-white/[0.08] space-y-3 bg-[#f6f6f3]/80 dark:bg-[#15181e]/80">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#e9e9e3] dark:bg-[#232833]">
                <button
                  type="button"
                  onClick={() => setUiTheme('light')}
                  className={`py-2 rounded-lg text-xs font-display font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    uiTheme === 'light'
                      ? 'bg-white text-[#14161a] shadow-sm'
                      : 'text-[#646b78] dark:text-[#94a0b4]'
                  }`}
                >
                  <Sun size={14} />
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setUiTheme('dark')}
                  className={`py-2 rounded-lg text-xs font-display font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    uiTheme === 'dark'
                      ? 'bg-[#313847] text-white shadow-sm'
                      : 'text-[#646b78] dark:text-[#94a0b4]'
                  }`}
                >
                  <Moon size={14} />
                  Dark
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {BOARD_THEME_LIST.map((t) => {
                  const selected = t.id === boardThemeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBoardThemeId(t.id)}
                      title={`${t.name} board`}
                      className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#81b64c] bg-[#81b64c]/14'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#232833]'
                      }`}
                    >
                      <span className="grid grid-cols-2 w-5 h-5 rounded-sm overflow-hidden ring-1 ring-black/15">
                        <span style={{ backgroundColor: t.light }} />
                        <span style={{ backgroundColor: t.dark }} />
                        <span style={{ backgroundColor: t.dark }} />
                        <span style={{ backgroundColor: t.light }} />
                      </span>
                      <span className="text-[10px] font-medium text-[#5e6470] dark:text-[#94a0b4] truncate max-w-full">
                        {t.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {view === 'home' && (
          <HomeHub
            savedGamesCount={savedGames.length}
            pausedOffline={pausedOffline}
            pausedOnline={pausedOnline}
            onNavigate={(nextView) => {
              if (nextView === 'review' && reviewProgress === null) {
                setActiveGameId(null);
                setSidelineFen(null);
                setSidelineLastMove(null);
                setReviewError(null);
              }
              setView(nextView);
            }}
            onLaunchPlay={(preset) => {
              setPlayPreset({ ...preset });
              setView('play');
            }}
            onOpenImport={() => setImportOpen(true)}
            onResumeOffline={() => {
              setPlayPreset({
                connection: 'offline',
                rules: pausedOffline?.rulesMode ?? 'classic',
                lockedConnection: true,
                resumeOffline: true,
              });
              setView('play');
            }}
            onResumeOnline={() => {
              setPlayPreset({
                connection: 'online',
                rules: pausedOnline?.mode ?? 'classic',
                lockedConnection: true,
                resumeOnline: true,
              });
              setView('play');
            }}
            onDiscardOffline={() => {
              clearPausedOfflineMatch();
              setPausedOffline(null);
            }}
            onDiscardOnline={() => {
              clearPausedOnlineMatch();
              setPausedOnline(null);
            }}
          />
        )}

        {view === 'play' && (
          <PlayFriendView
            username={username}
            boardTheme={boardTheme}
            initialPreset={playPreset}
            onRunFullGameReview={(pgn, playerColor) =>
              void handleRunGameReview(pgn, 14, playerColor)
            }
            onBackHome={() => {
              refreshPausedMatches();
              setView('home');
            }}
            onActiveMatchChange={setInActivePlayMatch}
            onPausedMatchesChange={refreshPausedMatches}
          />
        )}

        {isReviewPickerScreen && (
          <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="font-display font-extrabold text-2xl text-[#1c1b18] dark:text-white tracking-tight">
                  Game Review
                </h1>
                <p className="text-xs sm:text-sm text-[#69655f] dark:text-[#a6a29a] mt-0.5">
                  Choose a game to analyze or paste a new PGN
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="btn-chess-primary px-4 py-2.5 rounded-xl text-sm font-display font-bold text-white inline-flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap touch-manipulation"
              >
                <Upload size={15} />
                Paste PGN
              </button>
            </div>

            {reviewError && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/25 p-3.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{reviewError}</span>
              </div>
            )}

            {savedGames.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-8 sm:p-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#81b64c]/15 text-[#497222] dark:text-[#9bd365] flex items-center justify-center mx-auto">
                  <Sparkles size={22} />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display font-bold text-lg text-[#14161a] dark:text-white">
                    No analyzed games yet
                  </h2>
                  <p className="text-xs sm:text-sm text-[#646b78] dark:text-[#94a0b4] max-w-sm mx-auto">
                    Paste any PGN to run full Stockfish analysis, accuracy scores, and AI coaching.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="btn-chess-primary px-5 py-2.5 rounded-xl text-sm font-display font-bold text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation"
                >
                  <Upload size={15} />
                  Paste PGN
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[#646b78] dark:text-[#94a0b4]">
                    Select a saved game ({savedGames.length})
                  </span>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.07] overflow-hidden">
                  {[...savedGames]
                    .sort((a, b) => b.createdAt - a.createdAt)
                    .map((game) => (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => {
                          setActiveGameId(game.id);
                          setReviewPly(game.moves.length);
                          setSidelineFen(null);
                          setSidelineLastMove(null);
                          setReviewSubTab('summary');
                        }}
                        className="w-full text-left p-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors cursor-pointer touch-manipulation"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="font-display font-bold text-sm sm:text-base text-[#1c1b18] dark:text-white truncate">
                            {game.headers.white}
                            <span className="text-[#8a867e] font-normal mx-1.5">vs</span>
                            {game.headers.black}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#69655f] dark:text-[#9ea6b5]">
                            <span className="truncate max-w-[200px] sm:max-w-[320px]">
                              {game.openingName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {Math.ceil(game.moves.length / 2)} moves
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {game.headers.date || new Date(game.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right font-mono tabular-nums text-xs">
                            <div className="font-bold text-[#1c1b18] dark:text-white">
                              {game.headers.result}
                            </div>
                            <div className="text-[#69655f] dark:text-[#9ea6b5]">
                              {game.whiteAccuracy.toFixed(0)}% / {game.blackAccuracy.toFixed(0)}%
                            </div>
                          </div>
                          <ChevronRight size={17} className="text-[#8a867e]" />
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {isBoardScreen && (
          <div className="w-full max-w-[1380px] mx-auto px-3 sm:px-6 py-4 flex-1 flex flex-col gap-3">
            {/* Simple, Uncluttered Workspace Bar */}
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                {view === 'review' && activeGame && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGameId(null);
                      setSidelineFen(null);
                      setSidelineLastMove(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] text-[#1c1b18] dark:text-[#f2f0eb] font-semibold transition-colors cursor-pointer whitespace-nowrap touch-manipulation shrink-0"
                  >
                    <ChevronLeft size={14} />
                    Games
                  </button>
                )}
                <span className="font-medium text-[#5c5955] dark:text-[#b8b4ad] truncate max-w-[180px] sm:max-w-[440px]">
                  {currentOpeningLabel}
                </span>
                {sidelineFen && view === 'review' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSidelineFen(null);
                      setSidelineLastMove(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
                  >
                    <RotateCcw size={13} />
                    Back to Game
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {view === 'analysis' && (
                  <>
                    <button
                      type="button"
                      onClick={handleReviewAnalysisBoard}
                      disabled={analysisMoves.length === 0 || reviewProgress !== null}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#81b64c]/18 text-[#4c7525] dark:text-[#9bd365] hover:bg-[#81b64c]/28 disabled:opacity-40 font-semibold transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
                    >
                      <Sparkles size={13} />
                      Review ({analysisMoves.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAnalysisInitialFen(START_FEN);
                        setAnalysisMoves([]);
                        setAnalysisPly(0);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/8 hover:bg-black/10 dark:hover:bg-white/14 text-[#302e2b] dark:text-[#dfdcd6] font-medium transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
                    >
                      <RotateCcw size={13} />
                      Reset
                    </button>
                  </>
                )}

                {/* Consolidated Options Menu */}
                <div className="relative" ref={optionsMenuRef}>
                  <button
                    type="button"
                    onClick={() => setOptionsOpen((open) => !open)}
                    aria-expanded={optionsOpen}
                    aria-haspopup="menu"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.1] hover:bg-[#efefea] dark:hover:bg-[#252a35] text-[#14161a] dark:text-[#f3f4f6] font-medium transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
                  >
                    <SlidersHorizontal size={14} />
                    Options
                  </button>

                  {optionsOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-3.5 space-y-3.5 z-40"
                    >
                      {/* Light / Dark Appearance */}
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-semibold text-[#69655f] dark:text-[#a6a29a]">
                          Appearance
                        </span>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#ebe9e4] dark:bg-[#211f1c]">
                          <button
                            type="button"
                            onClick={() => setUiTheme('light')}
                            className={`py-2 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation ${
                              uiTheme === 'light'
                                ? 'bg-white text-[#1c1b18] shadow-sm'
                                : 'text-[#69655f] dark:text-[#a6a29a] hover:text-[#1c1b18] dark:hover:text-white'
                            }`}
                          >
                            <Sun size={14} />
                            Light
                          </button>
                          <button
                            type="button"
                            onClick={() => setUiTheme('dark')}
                            className={`py-2 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation ${
                              uiTheme === 'dark'
                                ? 'bg-[#34322e] text-white shadow-sm'
                                : 'text-[#69655f] dark:text-[#a6a29a] hover:text-[#1c1b18] dark:hover:text-white'
                            }`}
                          >
                            <Moon size={14} />
                            Dark
                          </button>
                        </div>
                      </div>

                      {/* Board Theme Swatches */}
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-semibold text-[#69655f] dark:text-[#a6a29a]">
                          Board Style
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {BOARD_THEME_LIST.map((t) => {
                            const selected = t.id === boardThemeId;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setBoardThemeId(t.id)}
                                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer touch-manipulation ${
                                  selected
                                    ? 'border-[#81b64c] bg-[#81b64c]/12 text-[#1c1b18] dark:text-white font-semibold'
                                    : 'border-black/8 dark:border-white/10 bg-[#f4f3ef] dark:bg-[#211f1c] text-[#35332f] dark:text-[#d5d2cb] hover:border-black/20 dark:hover:border-white/25'
                                }`}
                              >
                                <span className="grid grid-cols-2 w-4 h-4 rounded-sm overflow-hidden shrink-0 ring-1 ring-black/15">
                                  <span style={{ backgroundColor: t.light }} />
                                  <span style={{ backgroundColor: t.dark }} />
                                  <span style={{ backgroundColor: t.dark }} />
                                  <span style={{ backgroundColor: t.light }} />
                                </span>
                                <span className="truncate">{t.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Quick Actions */}
                      <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setOptionsOpen(false);
                            setSettingsOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#1c1b18] dark:text-[#f2f0eb] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer touch-manipulation"
                        >
                          <Settings2 size={14} className="text-[#69655f] dark:text-[#a6a29a]" />
                          Customize Move Symbols
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyText('fen')}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#1c1b18] dark:text-[#f2f0eb] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer touch-manipulation"
                        >
                          {copiedFlag === 'fen' ? (
                            <Check size={14} className="text-[#5d8734] dark:text-[#96cc60]" />
                          ) : (
                            <Copy size={14} className="text-[#69655f] dark:text-[#a6a29a]" />
                          )}
                          {copiedFlag === 'fen' ? 'Position FEN Copied' : 'Copy Position FEN'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Primary 2-Column Chess Workstation */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_450px] gap-4 items-start flex-1">
              {/* Left Column: Eval Bar + Chessboard + Player Strips */}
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
                        <User size={15} />
                      </div>
                      <span className="font-display font-bold text-sm text-[#1c1b18] dark:text-white truncate">
                        {topPlayer.name}
                      </span>
                      {topPlayer.elo && (
                        <span className="font-mono tabular-nums text-xs text-[#75716b] dark:text-[#9c9890]">
                          ({topPlayer.elo})
                        </span>
                      )}
                      {topAdvantage > 0 && (
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#5d8734] dark:text-[#96cc60]">
                          +{topAdvantage}
                        </span>
                      )}
                    </div>
                    {currentTurn === topColor && (
                      <span className="text-[11px] font-medium text-[#69655f] dark:text-[#a6a29a]">
                        To move
                      </span>
                    )}
                  </div>

                  {/* Eval Bar + 8x8 Interactive Board */}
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
                        interactive={reviewProgress === null}
                        lastMove={currentLastMove}
                        arrows={boardArrows}
                        classificationBadge={boardClassificationBadge}
                        onMove={handleBoardMove}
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
                        <User size={15} />
                      </div>
                      <span className="font-display font-bold text-sm text-[#1c1b18] dark:text-white truncate">
                        {bottomPlayer.name}
                      </span>
                      {bottomPlayer.elo && (
                        <span className="font-mono tabular-nums text-xs text-[#75716b] dark:text-[#9c9890]">
                          ({bottomPlayer.elo})
                        </span>
                      )}
                      {bottomAdvantage > 0 && (
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#5d8734] dark:text-[#96cc60]">
                          +{bottomAdvantage}
                        </span>
                      )}
                    </div>
                    {currentTurn === bottomColor && (
                      <span className="text-[11px] font-medium text-[#69655f] dark:text-[#a6a29a]">
                        To move
                      </span>
                    )}
                  </div>

                  {/* Stationary Move Navigation Bar directly under the board — no scrolling, never shifts */}
                  {(() => {
                    const activePly = view === 'review' ? reviewPly : analysisPly;
                    const totalPlies =
                      view === 'review' ? activeGame?.moves.length ?? 0 : analysisMoves.length;
                    const canPrev = activePly > 0 && reviewProgress === null;
                    const canNext = activePly < totalPlies && reviewProgress === null;
                    return (
                      <div className="pl-9 sm:pl-10 pt-1">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSelectPly(0)}
                            disabled={!canPrev}
                            title="First move (Home)"
                            aria-label="Go to start"
                            className="h-10 w-10 shrink-0 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] disabled:opacity-35 flex items-center justify-center text-[#1c1b18] dark:text-white transition-colors cursor-pointer touch-manipulation"
                          >
                            <ChevronFirst size={18} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectPly(activePly - 1)}
                            disabled={!canPrev}
                            title="Previous move (Left Arrow or J)"
                            aria-label="Previous move"
                            className="flex-1 h-10 px-3 rounded-lg bg-white dark:bg-[#302e2b] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#3a3733] disabled:opacity-35 text-xs sm:text-sm font-display font-semibold text-[#1c1b18] dark:text-white flex items-center justify-center gap-1 transition-colors cursor-pointer touch-manipulation whitespace-nowrap"
                          >
                            <ChevronLeft size={17} />
                            Previous
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectPly(activePly + 1)}
                            disabled={!canNext}
                            title="Next move (Right Arrow or L)"
                            aria-label="Next move"
                            className="btn-chess-primary flex-1 h-10 px-3 rounded-lg text-xs sm:text-sm font-display font-bold text-white flex items-center justify-center gap-1 cursor-pointer touch-manipulation whitespace-nowrap"
                          >
                            Next
                            <ChevronRight size={17} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectPly(totalPlies)}
                            disabled={!canNext}
                            title="Last move (End)"
                            aria-label="Go to end"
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
                    );
                  })()}
                </div>
              </div>

              {/* Right Column: Review / Coach / Engine / Move List Panel */}
              <div className="w-full lg:h-[calc(100vh-128px)] lg:min-h-[600px] lg:max-h-[760px] rounded-2xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] shadow-sm flex flex-col overflow-hidden">
                {/* Active Full-Game Review Progress View */}
                {reviewProgress ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#81b64c]/18 text-[#497222] dark:text-[#9bd365] flex items-center justify-center">
                      <Loader2 size={24} className="animate-spin" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="font-display font-bold text-lg text-[#14161a] dark:text-white">
                        Analyzing with Stockfish 19
                      </h2>
                      <p className="text-xs text-[#646b78] dark:text-[#94a0b4]">
                        {reviewProgress.statusText}
                      </p>
                    </div>
                    <div className="w-full max-w-xs space-y-1.5">
                      <div className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#81b64c] transition-all duration-200 rounded-full"
                          style={{ width: `${reviewProgress.percent}%` }}
                        />
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#646b78] dark:text-[#94a0b4]">
                        {reviewProgress.percent}% · Local WASM computation
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => reviewAbortRef.current?.abort()}
                      className="px-4 py-1.5 rounded-xl text-xs font-semibold text-[#5e6470] dark:text-[#94a0b4] hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                    >
                      Cancel Review
                    </button>
                  </div>
                ) : view === 'review' && activeGame ? (
                  /* GAME REVIEW PANEL */
                  <>
                      {/* Review Right-Panel Tabs */}
                      <div className="grid grid-cols-4 border-b border-black/[0.08] dark:border-white/[0.08] bg-[#f3f3ef] dark:bg-[#171a21]">
                        {(
                          [
                            { id: 'summary', label: 'Review', icon: Sparkles },
                            { id: 'coach', label: 'Coach', icon: GraduationCap },
                            { id: 'moves', label: 'Moves', icon: List },
                            { id: 'engine', label: 'Engine', icon: Cpu },
                          ] as const
                        ).map((t) => {
                          const Icon = t.icon;
                          const active = reviewSubTab === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setReviewSubTab(t.id)}
                              className={`py-2.5 px-2 text-xs font-display font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'border-[#81b64c] text-[#14161a] dark:text-white bg-white dark:bg-[#1e222b]'
                                  : 'border-transparent text-[#646b78] dark:text-[#94a0b4] hover:text-[#14161a] dark:hover:text-white'
                              }`}
                            >
                              <Icon size={13} />
                              {t.label}
                            </button>
                          );
                        })}
                      </div>

                      {reviewError && (
                        <div className="mx-3 mt-2 rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{reviewError}</span>
                        </div>
                      )}

                      {/* Tab Contents */}
                      <div className="flex-1 min-h-0 flex flex-col">
                        {reviewSubTab === 'summary' && (
                          <GameReviewSummary
                            game={activeGame}
                            classificationConfig={classificationConfig}
                            currentPly={reviewPly}
                            onStartWalkthrough={() => {
                              setSidelineFen(null);
                              setSidelineLastMove(null);
                              setReviewPly(1);
                              setReviewSubTab('coach');
                            }}
                            onSelectPly={(ply) => {
                              handleSelectPly(ply);
                              setReviewSubTab('coach');
                            }}
                            onOpenClassificationSettings={() => setSettingsOpen(true)}
                            onRequestGameReport={() => setReportModalOpen(true)}
                            onReanalyzeGame={() =>
                              void handleRunGameReview(
                                activeGame.pgn,
                                activeGame.depth,
                                activeGame.playerColor,
                                activeGame.id
                              )
                            }
                          />
                        )}

                        {reviewSubTab === 'coach' && (
                          <CoachPanel
                            mode="review"
                            currentFen={currentFen}
                            turn={currentTurn}
                            openingName={currentOpeningLabel}
                            reviewedGame={activeGame}
                            activeMove={activeReviewedMove}
                            liveEval={liveEval}
                            recentSans={recentSans}
                            classificationConfig={classificationConfig}
                            onSaveMoveExplanation={handleSaveMoveExplanation}
                            onPreviewBestMove={handlePreviewBestMove}
                            onPrevMove={() => handleSelectPly(reviewPly - 1)}
                            onNextMove={() => handleSelectPly(reviewPly + 1)}
                            onBackToSummary={() => setReviewSubTab('summary')}
                            canGoPrev={reviewPly > 0}
                            canGoNext={reviewPly < activeGame.moves.length}
                          />
                        )}

                        {reviewSubTab === 'moves' && (
                          <MoveList
                            moves={moveListItems}
                            currentPly={reviewPly}
                            classificationConfig={classificationConfig}
                            onSelectPly={handleSelectPly}
                            onFlipBoard={() => setFlipped((f) => !f)}
                            soundEnabled={soundEnabled}
                            onToggleSound={() => setSoundEnabled((s) => !s)}
                            onCopyPgn={() => void handleCopyText('pgn')}
                            copiedPgn={copiedFlag === 'pgn'}
                          />
                        )}

                        {reviewSubTab === 'engine' && (
                          <div className="flex-1 min-h-0 flex flex-col">
                            <div className="p-3 border-b border-black/8 dark:border-white/8">
                              <EnginePanel
                                enabled={engineEnabled}
                                onToggleEnabled={() => setEngineEnabled((e) => !e)}
                                depth={engineDepth}
                                onChangeDepth={setEngineDepth}
                                showArrows={showArrows}
                                onToggleArrows={() => setShowArrows((a) => !a)}
                                positionEval={liveEval}
                                isCalculating={engineBusy}
                                engineError={engineError}
                                openingLabel={currentOpeningLabel}
                                onPlayLineMove={(uci) => {
                                  if (uci.length >= 4) {
                                    handleBoardMove(
                                      uci.slice(0, 2),
                                      uci.slice(2, 4),
                                      uci.length > 4
                                        ? (uci[4] as 'q' | 'r' | 'b' | 'n')
                                        : undefined
                                    );
                                  }
                                }}
                              />
                            </div>
                            <div className="flex-1 min-h-0">
                              <MoveList
                                moves={moveListItems}
                                currentPly={reviewPly}
                                classificationConfig={classificationConfig}
                                onSelectPly={handleSelectPly}
                                onFlipBoard={() => setFlipped((f) => !f)}
                                soundEnabled={soundEnabled}
                                onToggleSound={() => setSoundEnabled((s) => !s)}
                                onCopyPgn={() => void handleCopyText('pgn')}
                                copiedPgn={copiedFlag === 'pgn'}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                ) : (
                  /* ANALYSIS BOARD RIGHT PANEL */
                  <>
                    <div className="grid grid-cols-2 border-b border-black/[0.08] dark:border-white/[0.08] bg-[#f3f3ef] dark:bg-[#171a21]">
                      <button
                        type="button"
                        onClick={() => setAnalysisRightTab('engine')}
                        className={`py-2.5 px-3 text-xs font-display font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                          analysisRightTab === 'engine'
                            ? 'border-[#81b64c] text-[#14161a] dark:text-white bg-white dark:bg-[#1e222b]'
                            : 'border-transparent text-[#646b78] dark:text-[#94a0b4]'
                        }`}
                      >
                        <BookOpen size={13} />
                        Engine &amp; Moves
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnalysisRightTab('coach')}
                        className={`py-2.5 px-3 text-xs font-display font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                          analysisRightTab === 'coach'
                            ? 'border-[#81b64c] text-[#14161a] dark:text-white bg-white dark:bg-[#1e222b]'
                            : 'border-transparent text-[#646b78] dark:text-[#94a0b4]'
                        }`}
                      >
                        <GraduationCap size={13} />
                        AI Coach
                      </button>
                    </div>

                    {analysisRightTab === 'engine' ? (
                      <div className="flex-1 min-h-0 flex flex-col">
                        <div className="p-3 border-b border-black/8 dark:border-white/8">
                          <EnginePanel
                            enabled={engineEnabled}
                            onToggleEnabled={() => setEngineEnabled((e) => !e)}
                            depth={engineDepth}
                            onChangeDepth={setEngineDepth}
                            showArrows={showArrows}
                            onToggleArrows={() => setShowArrows((a) => !a)}
                            positionEval={liveEval}
                            isCalculating={engineBusy}
                            engineError={engineError}
                            openingLabel={currentOpeningLabel}
                            vsEngineEnabled={vsEngine}
                            onToggleVsEngine={() => setVsEngine((v) => !v)}
                            onPlayLineMove={(uci) => {
                              if (uci.length >= 4) {
                                handleBoardMove(
                                  uci.slice(0, 2),
                                  uci.slice(2, 4),
                                  uci.length > 4 ? (uci[4] as 'q' | 'r' | 'b' | 'n') : undefined
                                );
                              }
                            }}
                          />
                        </div>
                        <div className="flex-1 min-h-0">
                          <MoveList
                            moves={moveListItems}
                            currentPly={analysisPly}
                            classificationConfig={classificationConfig}
                            onSelectPly={handleSelectPly}
                            onFlipBoard={() => setFlipped((f) => !f)}
                            soundEnabled={soundEnabled}
                            onToggleSound={() => setSoundEnabled((s) => !s)}
                            onUndo={() => handleSelectPly(analysisPly - 1)}
                            onRedo={() => handleSelectPly(analysisPly + 1)}
                            canUndo={analysisPly > 0}
                            canRedo={analysisPly < analysisMoves.length}
                            onCopyPgn={() => void handleCopyText('pgn')}
                            copiedPgn={copiedFlag === 'pgn'}
                          />
                        </div>
                      </div>
                    ) : (
                      <CoachPanel
                        mode="analysis"
                        currentFen={currentFen}
                        turn={currentTurn}
                        openingName={currentOpeningLabel}
                        reviewedGame={null}
                        activeMove={null}
                        liveEval={liveEval}
                        recentSans={recentSans}
                        classificationConfig={classificationConfig}
                      />
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {view === 'openings' && (
          <OpeningsView
            boardTheme={boardTheme}
            onRunFullGameReview={(pgn, playerColor) => void handleRunGameReview(pgn, 14, playerColor)}
          />
        )}

        {view === 'history' && (
          <HistoryView
            games={savedGames}
            activeGameId={activeGameId}
            onOpenGame={(game) => {
              setActiveGameId(game.id);
              setReviewPly(game.moves.length);
              setSidelineFen(null);
              setSidelineLastMove(null);
              setReviewSubTab('summary');
              setView('review');
            }}
            onDeleteGame={(id) => {
              setSavedGames((prev) => prev.filter((g) => g.id !== id));
              if (activeGameId === id) {
                setActiveGameId(null);
              }
            }}
            onOpenImport={() => setImportOpen(true)}
          />
        )}

        {view === 'stats' && (
          <StatsDashboard
            games={savedGames}
            classificationConfig={classificationConfig}
            onOpenImport={() => setImportOpen(true)}
          />
        )}
      </main>

      {/* Modals */}
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onStartGameReview={(pgn, depth, color) => void handleRunGameReview(pgn, depth, color)}
      />

      <ClassificationSettingsModal
        open={settingsOpen}
        config={classificationConfig}
        onSave={handleSaveClassificationConfig}
        onClose={() => setSettingsOpen(false)}
      />

      <GameReportModal
        open={reportModalOpen}
        game={activeGame}
        onClose={() => setReportModalOpen(false)}
        onSaveSummary={handleSaveGameSummary}
      />
    </div>
  );
}
