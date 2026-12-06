import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Flag,
  FlipVertical2,
  Globe,
  Handshake,
  Link2,
  List,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
  User,
  Users,
  X,
} from 'lucide-react';
import type { BoardTheme, PieceColor } from '../types/chess';
import {
  ALL_SPELLS,
  applySpellCast,
  applyStandardMove,
  buildClassicPgn,
  canCastSpell,
  createInitialGameState,
  DEFAULT_SPELL_LOADOUT,
  findKingSquare,
  getLegalStandardMoves,
  getSpellStep1Targets,
  getSpellStep2Targets,
  isKingInCheck,
  MAX_MANA,
  MAX_SPELLS_PER_PLAYER,
  SPELL_MAP,
  type MatchClockState,
  type MatchRulesMode,
  type SpellCategory,
  type SpellGameState,
  type SpellId,
  type TimeControlConfig,
} from '../chess/spellChess';
import { soundManager } from '../chess/sound';
import {
  clearPausedOfflineMatch,
  clearPausedOnlineMatch,
  loadPausedOfflineMatch,
  loadPausedOnlineMatch,
  savePausedOfflineMatch,
  savePausedOnlineMatch,
  type PausedOfflineMatch,
  type PausedOnlineMatch,
} from '../chess/storage';
import { ChessBoard, type SpellBoardTargeting } from './ChessBoard';
import { ChessPieceSvg } from './ChessPieces';
import {
  ManaCrystalBar,
  ManaCrystalIcon,
  SpellEmblem,
  SpellPowerMeter,
} from './SpellArtwork';

export interface PlayLaunchPreset {
  connection: 'offline' | 'online';
  rules: MatchRulesMode;
  joinCode?: string;
  /** When true, locks the setup screen to the chosen Offline or Online flow so the opposite option isn't shown */
  lockedConnection?: boolean;
  /** Automatically resume a saved unfinished offline match */
  resumeOffline?: boolean;
  /** Automatically rejoin a saved unfinished online match */
  resumeOnline?: boolean;
}

interface OnlineRoomPlayerSummary {
  name: string;
  connected: boolean;
  ready: boolean;
  loadoutCount: number;
  isHost?: boolean;
}

interface SerializedOnlineRoom {
  code: string;
  isHost?: boolean;
  mode: MatchRulesMode;
  timeControl: TimeControlConfig | null;
  clock: MatchClockState | null;
  clockPaused?: boolean;
  serverNow?: number;
  phase: 'lobby' | 'playing' | 'finished';
  yourColor: PieceColor;
  players: {
    w: OnlineRoomPlayerSummary | null;
    b: OnlineRoomPlayerSummary | null;
  };
  yourLoadout: SpellId[];
  rematchRequested: { w: boolean; b: boolean };
  drawOfferBy: PieceColor | null;
  game: SpellGameState | null;
  previousGame: SpellGameState | null;
  lastActionSound?: 'move' | 'capture' | 'castle' | 'check' | 'spell' | 'end';
}

interface PlayFriendViewProps {
  username: string;
  boardTheme: BoardTheme;
  initialPreset?: PlayLaunchPreset | null;
  onRunFullGameReview: (pgn: string, playerColor: PieceColor | 'both') => void;
  onBackHome: () => void;
  onActiveMatchChange?: (inMatch: boolean) => void;
  onPausedMatchesChange?: () => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | SpellCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'movement', label: 'Movement' },
  { id: 'summon', label: 'Summon' },
  { id: 'transform', label: 'Transform' },
  { id: 'disruption', label: 'Disruption' },
  { id: 'ultimate', label: 'Ultimate' },
];

const PRESET_LOADOUTS: Array<{ name: string; spells: SpellId[] }> = [
  { name: 'Balanced', spells: ['slip', 'parkour_mech', 'queen_time'] },
  { name: 'Agile', spells: ['tactical_necessity', 'juke', 'shift'] },
  { name: 'Summon', spells: ['house_recruit', 'pounce_and_purr', 'chaos_summon'] },
  { name: 'Power', spells: ['pengu_blast', 'queen_time', 'plasma_beam'] },
];

interface TimePresetItem {
  id: string;
  label: string;
  sub: string;
  config: TimeControlConfig | null;
}

const TIME_CONTROL_PRESETS: TimePresetItem[] = [
  { id: 'none', label: 'No Timer', sub: 'Unlimited', config: null },
  { id: '1+0', label: '1 min', sub: 'Bullet', config: { baseMs: 60_000, incrementMs: 0 } },
  { id: '3+0', label: '3 min', sub: 'Blitz', config: { baseMs: 180_000, incrementMs: 0 } },
  { id: '3+2', label: '3 + 2', sub: 'Blitz', config: { baseMs: 180_000, incrementMs: 2_000 } },
  { id: '5+0', label: '5 min', sub: 'Blitz', config: { baseMs: 300_000, incrementMs: 0 } },
  { id: '10+0', label: '10 min', sub: 'Rapid', config: { baseMs: 600_000, incrementMs: 0 } },
  { id: '15+10', label: '15 + 10', sub: 'Rapid', config: { baseMs: 900_000, incrementMs: 10_000 } },
];

function isSameTimeControl(a: TimeControlConfig | null, b: TimeControlConfig | null): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.baseMs === b.baseMs && a.incrementMs === b.incrementMs;
}

function formatTimeControlLabel(tc: TimeControlConfig | null): string {
  if (!tc || tc.baseMs <= 0) return 'No Timer';
  const mins = Math.round(tc.baseMs / 60_000);
  const incSec = Math.round(tc.incrementMs / 1_000);
  return incSec > 0 ? `${mins} + ${incSec}` : `${mins} min`;
}

function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) {
    const secs = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `0:0${secs}.${tenths}`;
  }
  const totalSec = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function playSoundType(kind?: 'move' | 'capture' | 'castle' | 'check' | 'spell' | 'end') {
  if (!kind) return;
  if (kind === 'end') soundManager.playGameEnd();
  else if (kind === 'check') soundManager.playCheck();
  else if (kind === 'castle') soundManager.playCastle();
  else if (kind === 'capture' || kind === 'spell') soundManager.playCapture();
  else soundManager.playMove();
}

export const PlayFriendView: React.FC<PlayFriendViewProps> = ({
  username,
  boardTheme,
  initialPreset,
  onRunFullGameReview,
  onBackHome,
  onActiveMatchChange,
  onPausedMatchesChange,
}) => {
  // Setup state
  const [connectionMode, setConnectionMode] = useState<'offline' | 'online'>(
    initialPreset?.connection ?? 'offline'
  );
  const [rulesMode, setRulesMode] = useState<MatchRulesMode>(initialPreset?.rules ?? 'classic');
  const [spellCategory, setSpellCategory] = useState<'all' | SpellCategory>('all');
  const [editingColor, setEditingColor] = useState<PieceColor>('w');

  // Saved unfinished matches (so players can pause & continue later)
  const [pausedOffline, setPausedOffline] = useState<PausedOfflineMatch | null>(() =>
    loadPausedOfflineMatch()
  );
  const [pausedOnline, setPausedOnline] = useState<PausedOnlineMatch | null>(() =>
    loadPausedOnlineMatch()
  );

  // Offline loadouts, optional clock & game state
  const [timeControl, setTimeControl] = useState<TimeControlConfig | null>(null);
  const [customClockOpen, setCustomClockOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState(5);
  const [customIncrement, setCustomIncrement] = useState(3);
  const [whiteLoadout, setWhiteLoadout] = useState<SpellId[]>(DEFAULT_SPELL_LOADOUT);
  const [blackLoadout, setBlackLoadout] = useState<SpellId[]>(DEFAULT_SPELL_LOADOUT);
  const [whiteName, setWhiteName] = useState('White');
  const [blackName, setBlackName] = useState('Black');
  const [offlineGame, setOfflineGame] = useState<SpellGameState | null>(null);
  const [offlineClock, setOfflineClock] = useState<MatchClockState | null>(null);
  const [offlineHistory, setOfflineHistory] = useState<
    Array<{ game: SpellGameState; clock: MatchClockState | null }>
  >([]);
  const [autoFlipOffline, setAutoFlipOffline] = useState(false);

  // Online room state (automatically uses signed-in username)
  const [joinCodeInput, setJoinCodeInput] = useState(initialPreset?.joinCode ?? '');
  const [onlineRoom, setOnlineRoom] = useState<SerializedOnlineRoom | null>(null);
  const [onlineStatus, setOnlineStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const seatTokenRef = useRef<{ code: string; token: string } | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const intentionalLeaveRef = useRef(false);
  const serverOffsetRef = useRef<number>(0);
  const lastHandledPresetRef = useRef<PlayLaunchPreset | null>(null);

  // Shared live board UI state
  const [flipped, setFlipped] = useState(false);
  const [armedSpellId, setArmedSpellId] = useState<SpellId | null>(null);
  const [armedSourceSq, setArmedSourceSq] = useState<string | null>(null);
  const [resultOverlayDismissed, setResultOverlayDismissed] = useState(false);
  const [matchOptionsOpen, setMatchOptionsOpen] = useState(false);
  const [peekingPrevious, setPeekingPrevious] = useState(false);
  const [offlineDrawOfferBy, setOfflineDrawOfferBy] = useState<PieceColor | null>(null);
  const [clockNow, setClockNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!initialPreset) return;
    setConnectionMode(initialPreset.connection);
    setRulesMode(initialPreset.rules);
    if (initialPreset.joinCode) {
      setJoinCodeInput(initialPreset.joinCode);
    }
  }, [initialPreset]);

  const activeGame: SpellGameState | null =
    connectionMode === 'online' ? onlineRoom?.game ?? null : offlineGame;
  const hasActiveGame = Boolean(activeGame);
  const onlinePhase = onlineRoom?.phase ?? null;
  const onlineCode = onlineRoom?.code ?? null;
  const onlineYourColor = onlineRoom?.yourColor ?? null;

  // Notify parent App to hide global header while inside an active match
  useEffect(() => {
    onActiveMatchChange?.(hasActiveGame);
    return () => {
      onActiveMatchChange?.(false);
    };
  }, [hasActiveGame, onActiveMatchChange]);

  // Always orient online board so your color is at the bottom and opponent is at the top
  useEffect(() => {
    if (connectionMode === 'online' && onlineYourColor) {
      setFlipped(onlineYourColor === 'b');
    }
  }, [connectionMode, onlineCode, onlineYourColor, onlinePhase]);

  // Auto-scroll cleanly to top whenever a match begins or enters the lobby
  useEffect(() => {
    if (hasActiveGame || onlinePhase === 'lobby') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [hasActiveGame, onlinePhase]);

  const activeClock: MatchClockState | null =
    connectionMode === 'online' ? onlineRoom?.clock ?? null : offlineClock;

  // Smooth 100ms UI countdown ticker + offline timeout enforcement
  useEffect(() => {
    if (!activeGame || activeGame.status !== 'active' || !activeClock?.activeTurn) return;
    if (connectionMode === 'online' && onlineRoom?.clockPaused) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setClockNow(now);

      if (connectionMode === 'offline' && offlineClock?.activeTurn) {
        const elapsed = Math.max(0, now - offlineClock.lastUpdatedAt);
        const turn = offlineClock.activeTurn;
        const remaining = (turn === 'w' ? offlineClock.wMs : offlineClock.bMs) - elapsed;
        if (remaining <= 0) {
          const winner: PieceColor = turn === 'w' ? 'b' : 'w';
          const loserName = turn === 'w' ? whiteName || 'White' : blackName || 'Black';
          setOfflineClock({
            wMs: turn === 'w' ? 0 : offlineClock.wMs,
            bMs: turn === 'b' ? 0 : offlineClock.bMs,
            activeTurn: null,
            lastUpdatedAt: now,
          });
          setOfflineDrawOfferBy(null);
          setOfflineGame((prev) =>
            prev && prev.status === 'active'
              ? {
                  ...prev,
                  status: 'timeout',
                  winner,
                  winReason: `${loserName} ran out of time.`,
                }
              : prev
          );
          soundManager.playGameEnd();
        }
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [activeGame, activeClock, connectionMode, onlineRoom?.clockPaused, offlineClock, whiteName, blackName]);

  const freezeOfflineClock = useCallback(
    (clock: MatchClockState | null, game: SpellGameState | null): MatchClockState | null => {
      if (!clock || !game) return null;
      if (game.status !== 'active' || !clock.activeTurn) return clock;
      const now = Date.now();
      const elapsed = Math.max(0, now - clock.lastUpdatedAt);
      return {
        wMs: clock.activeTurn === 'w' ? Math.max(0, clock.wMs - elapsed) : clock.wMs,
        bMs: clock.activeTurn === 'b' ? Math.max(0, clock.bMs - elapsed) : clock.bMs,
        activeTurn: clock.activeTurn,
        lastUpdatedAt: now,
      };
    },
    []
  );

  // Keep latest offline snapshot in a ref so sudden unmount / tab close freezes remaining time cleanly
  const offlineSnapshotRef = useRef({
    offlineGame,
    offlineClock,
    offlineHistory,
    whiteName,
    blackName,
    rulesMode,
    timeControl,
    autoFlipOffline,
  });
  offlineSnapshotRef.current = {
    offlineGame,
    offlineClock,
    offlineHistory,
    whiteName,
    blackName,
    rulesMode,
    timeControl,
    autoFlipOffline,
  };

  const persistActiveOfflineSnapshot = useCallback(
    (notifyState = true) => {
      const snap = offlineSnapshotRef.current;
      if (!snap.offlineGame || snap.offlineGame.status !== 'active') return;
      const frozenClock = freezeOfflineClock(snap.offlineClock, snap.offlineGame);
      const record: PausedOfflineMatch = {
        savedAt: Date.now(),
        whiteName: snap.whiteName.trim() || 'White',
        blackName: snap.blackName.trim() || 'Black',
        rulesMode: snap.rulesMode,
        timeControl: snap.timeControl,
        game: snap.offlineGame,
        clock: frozenClock,
        history: snap.offlineHistory,
        autoFlipOffline: snap.autoFlipOffline,
      };
      savePausedOfflineMatch(record);
      if (notifyState) {
        setPausedOffline(record);
        onPausedMatchesChange?.();
      }
    },
    [freezeOfflineClock, onPausedMatchesChange]
  );

  // Auto-save unfinished offline matches on every turn & clear once match finishes
  useEffect(() => {
    if (!offlineGame) return;
    if (offlineGame.status === 'active') {
      persistActiveOfflineSnapshot(true);
    } else {
      clearPausedOfflineMatch();
      setPausedOffline(null);
      onPausedMatchesChange?.();
    }
  }, [offlineGame, offlineClock, offlineHistory, autoFlipOffline, persistActiveOfflineSnapshot, onPausedMatchesChange]);

  // Freeze remaining offline clock on page hide / tab close / unmount
  useEffect(() => {
    const onBeforeUnload = () => {
      persistActiveOfflineSnapshot(false);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      persistActiveOfflineSnapshot(false);
    };
  }, [persistActiveOfflineSnapshot]);

  useEffect(() => {
    setArmedSpellId(null);
    setArmedSourceSq(null);
    setPeekingPrevious(false);
    if (activeGame?.status === 'active') {
      setResultOverlayDismissed(false);
    }
  }, [activeGame?.fen, activeGame?.turn, activeGame?.status]);

  useEffect(() => {
    return () => {
      intentionalLeaveRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!armedSpellId && !matchOptionsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setArmedSpellId(null);
        setArmedSourceSq(null);
        setMatchOptionsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [armedSpellId, matchOptionsOpen]);

  // =========================================================================
  // WEBSOCKET CONNECTION MANAGEMENT
  // =========================================================================
  const sendWs = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const connectAndSend = useCallback((initialMessage: Record<string, unknown>) => {
    intentionalLeaveRef.current = false;
    setOnlineError(null);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(initialMessage));
      return;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setOnlineStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/play`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setOnlineStatus('connected');
      setOnlineError(null);
      ws.send(JSON.stringify(initialMessage));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string);
        if (msg.type === 'room:joined') {
          seatTokenRef.current = { code: msg.code, token: msg.playerToken };
          setFlipped(msg.color === 'b');
        } else if (msg.type === 'room:state') {
          const nextRoom = msg.room as SerializedOnlineRoom;
          if (typeof nextRoom.serverNow === 'number') {
            serverOffsetRef.current = nextRoom.serverNow - Date.now();
          }
          setClockNow(Date.now());
          setOnlineRoom(nextRoom);
          if (
            nextRoom.phase === 'playing' &&
            nextRoom.game?.status === 'active' &&
            seatTokenRef.current?.code === nextRoom.code
          ) {
            const savedOnline: PausedOnlineMatch = {
              code: nextRoom.code,
              playerToken: seatTokenRef.current.token,
              yourColor: nextRoom.yourColor,
              mode: nextRoom.mode,
              whiteName: nextRoom.players.w?.name ?? 'White',
              blackName: nextRoom.players.b?.name ?? 'Black',
              turn: nextRoom.game.turn,
              moveCount: nextRoom.game.moveLog.length,
              savedAt: Date.now(),
            };
            savePausedOnlineMatch(savedOnline);
            setPausedOnline(savedOnline);
            onPausedMatchesChange?.();
          } else if (nextRoom.phase === 'finished') {
            clearPausedOnlineMatch();
            setPausedOnline(null);
            onPausedMatchesChange?.();
          }
          if (nextRoom.lastActionSound) {
            playSoundType(nextRoom.lastActionSound);
          }
        } else if (msg.type === 'room:error') {
          const errMsg = msg.message || 'Room action failed.';
          setOnlineError(errMsg);
          const lower = errMsg.toLowerCase();
          if (
            lower.includes('expired') ||
            lower.includes('not found') ||
            lower.includes('restore')
          ) {
            clearPausedOnlineMatch();
            setPausedOnline(null);
            onPausedMatchesChange?.();
          }
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = () => {
      setOnlineStatus('idle');
      if (intentionalLeaveRef.current) return;
      const saved = seatTokenRef.current;
      if (saved) {
        reconnectTimerRef.current = window.setTimeout(() => {
          connectAndSend({
            type: 'room:rejoin',
            code: saved.code,
            playerToken: saved.token,
          });
        }, 1200);
      }
    };

    ws.onerror = () => {
      setOnlineError('Could not connect to multiplayer server. Please retry.');
    };
  }, [onPausedMatchesChange]);

  const handleLeaveOnlineRoom = () => {
    intentionalLeaveRef.current = true;
    seatTokenRef.current = null;
    if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setOnlineRoom(null);
    setOnlineStatus('idle');
    setOnlineError(null);
    if (window.location.search.includes('room=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  };

  // =========================================================================
  // SPELL LOADOUT SELECTION (MAX 3 SPELLS)
  // =========================================================================
  const toggleSpellInList = (list: SpellId[], id: SpellId): SpellId[] => {
    if (list.includes(id)) {
      return list.filter((s) => s !== id);
    }
    if (list.length >= MAX_SPELLS_PER_PLAYER) {
      return list;
    }
    return [...list, id];
  };

  const activeSetupLoadout: SpellId[] =
    connectionMode === 'online'
      ? onlineRoom
        ? onlineRoom.yourLoadout
        : whiteLoadout
      : editingColor === 'w'
        ? whiteLoadout
        : blackLoadout;

  const handleToggleSetupSpell = (id: SpellId) => {
    if (connectionMode === 'online' && onlineRoom) {
      const next = toggleSpellInList(onlineRoom.yourLoadout, id);
      sendWs({ type: 'room:update_loadout', loadout: next });
      return;
    }
    if (connectionMode === 'online' || editingColor === 'w') {
      setWhiteLoadout((prev) => toggleSpellInList(prev, id));
    } else {
      setBlackLoadout((prev) => toggleSpellInList(prev, id));
    }
  };

  const handleApplyPresetLoadout = (spells: SpellId[]) => {
    if (connectionMode === 'online' && onlineRoom) {
      sendWs({ type: 'room:update_loadout', loadout: spells });
      return;
    }
    if (connectionMode === 'online' || editingColor === 'w') {
      setWhiteLoadout(spells);
    } else {
      setBlackLoadout(spells);
    }
  };

  const filteredSpells = useMemo(
    () =>
      spellCategory === 'all'
        ? ALL_SPELLS
        : ALL_SPELLS.filter((s) => s.category === spellCategory),
    [spellCategory]
  );

  // =========================================================================
  // OFFLINE GAME HANDLERS
  // =========================================================================
  const advanceOfflineClock = useCallback(
    (mover: PieceColor, nextStatus: SpellGameState['status'], nextTurn: PieceColor) => {
      if (!offlineClock || !timeControl) return;
      const now = Date.now();
      const elapsed = offlineClock.activeTurn === mover ? Math.max(0, now - offlineClock.lastUpdatedAt) : 0;
      const nextW =
        mover === 'w'
          ? Math.max(0, offlineClock.wMs - elapsed) + timeControl.incrementMs
          : offlineClock.wMs;
      const nextB =
        mover === 'b'
          ? Math.max(0, offlineClock.bMs - elapsed) + timeControl.incrementMs
          : offlineClock.bMs;
      setOfflineClock({
        wMs: nextW,
        bMs: nextB,
        activeTurn: nextStatus === 'active' ? nextTurn : null,
        lastUpdatedAt: now,
      });
      setClockNow(now);
    },
    [offlineClock, timeControl]
  );

  const handleStartOfflineMatch = () => {
    clearPausedOfflineMatch();
    setPausedOffline(null);
    onPausedMatchesChange?.();
    const initial = createInitialGameState(rulesMode, whiteLoadout, blackLoadout);
    const now = Date.now();
    setOfflineGame(initial);
    setOfflineClock(
      timeControl && timeControl.baseMs > 0
        ? {
            wMs: timeControl.baseMs,
            bMs: timeControl.baseMs,
            activeTurn: 'w',
            lastUpdatedAt: now,
          }
        : null
    );
    setClockNow(now);
    setOfflineHistory([]);
    setOfflineDrawOfferBy(null);
    setFlipped(false);
    setArmedSpellId(null);
    setArmedSourceSq(null);
    setResultOverlayDismissed(false);
    soundManager.playMove();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleResumeOfflineMatch = useCallback((saved: PausedOfflineMatch) => {
    const now = Date.now();
    setConnectionMode('offline');
    setWhiteName(saved.whiteName);
    setBlackName(saved.blackName);
    setRulesMode(saved.rulesMode);
    setTimeControl(saved.timeControl);
    setWhiteLoadout(saved.game.loadout.w);
    setBlackLoadout(saved.game.loadout.b);
    setAutoFlipOffline(saved.autoFlipOffline);
    setOfflineGame(saved.game);
    setOfflineHistory(saved.history ?? []);
    setOfflineClock(
      saved.clock
        ? {
            ...saved.clock,
            activeTurn: saved.game.status === 'active' ? saved.game.turn : null,
            lastUpdatedAt: now,
          }
        : null
    );
    setClockNow(now);
    setOfflineDrawOfferBy(null);
    setFlipped(saved.autoFlipOffline ? saved.game.turn === 'b' : false);
    setArmedSpellId(null);
    setArmedSourceSq(null);
    setResultOverlayDismissed(false);
    soundManager.playMove();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleResumeOnlineMatch = useCallback(
    (saved: PausedOnlineMatch) => {
      setConnectionMode('online');
      setOnlineError(null);
      seatTokenRef.current = { code: saved.code, token: saved.playerToken };
      connectAndSend({
        type: 'room:rejoin',
        code: saved.code,
        playerToken: saved.playerToken,
      });
    },
    [connectAndSend]
  );

  const handleDiscardPausedOffline = () => {
    clearPausedOfflineMatch();
    setPausedOffline(null);
    onPausedMatchesChange?.();
  };

  const handleDiscardPausedOnline = () => {
    clearPausedOnlineMatch();
    setPausedOnline(null);
    onPausedMatchesChange?.();
  };

  // Auto-resume when launched via HomeHub's "Continue Match" card
  useEffect(() => {
    if (!initialPreset || lastHandledPresetRef.current === initialPreset) return;
    lastHandledPresetRef.current = initialPreset;
    if (initialPreset.resumeOffline) {
      const saved = loadPausedOfflineMatch();
      if (saved) handleResumeOfflineMatch(saved);
    } else if (initialPreset.resumeOnline) {
      const saved = loadPausedOnlineMatch();
      if (saved) handleResumeOnlineMatch(saved);
    }
  }, [initialPreset, handleResumeOfflineMatch, handleResumeOnlineMatch]);

  const handleOfflineUndo = () => {
    if (offlineHistory.length === 0) return;
    const prev = offlineHistory[offlineHistory.length - 1];
    const now = Date.now();
    setOfflineHistory((h) => h.slice(0, -1));
    setOfflineGame(prev.game);
    setOfflineClock(
      prev.clock
        ? {
            ...prev.clock,
            activeTurn: prev.game.status === 'active' ? prev.game.turn : null,
            lastUpdatedAt: now,
          }
        : null
    );
    setClockNow(now);
    setOfflineDrawOfferBy(null);
    if (autoFlipOffline) {
      setFlipped(prev.game.turn === 'b');
    }
    setArmedSpellId(null);
    setArmedSourceSq(null);
  };

  const handleOfflineResign = () => {
    if (!offlineGame || offlineGame.status !== 'active') return;
    const loser = offlineGame.turn;
    const winner = loser === 'w' ? 'b' : 'w';
    setOfflineDrawOfferBy(null);
    setOfflineClock((c) => (c ? { ...c, activeTurn: null } : null));
    setOfflineGame({
      ...offlineGame,
      status: 'resigned',
      winner,
      winReason: `${loser === 'w' ? whiteName : blackName} resigned.`,
    });
    soundManager.playGameEnd();
  };

  const handleOfflineOfferDraw = () => {
    if (!offlineGame || offlineGame.status !== 'active') return;
    setOfflineDrawOfferBy(offlineGame.turn);
  };

  const handleOfflineRespondDraw = (accept: boolean) => {
    if (!offlineGame || offlineGame.status !== 'active' || !offlineDrawOfferBy) return;
    setOfflineDrawOfferBy(null);
    if (accept) {
      setOfflineClock((c) => (c ? { ...c, activeTurn: null } : null));
      setOfflineGame({
        ...offlineGame,
        status: 'draw',
        winner: null,
        winReason: 'Draw by mutual agreement.',
      });
      soundManager.playGameEnd();
    }
  };

  // =========================================================================
  // UNIFIED MOVE & SPELL DISPATCH
  // =========================================================================
  const isMyTurn: boolean = useMemo(() => {
    if (!activeGame || activeGame.status !== 'active') return false;
    if (connectionMode === 'offline') return true;
    return onlineRoom?.yourColor === activeGame.turn;
  }, [activeGame, connectionMode, onlineRoom]);

  const handleStandardMove = useCallback(
    (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n'): boolean => {
      if (!activeGame || activeGame.status !== 'active' || !isMyTurn) return false;

      if (connectionMode === 'online') {
        if (!onlineRoom || activeGame.turn !== onlineRoom.yourColor) return false;
        const movingPiece = activeGame.board[from];
        if (!movingPiece || movingPiece.color !== onlineRoom.yourColor) return false;
        const check = applyStandardMove(activeGame, from, to, promotion ?? 'q');
        if (!check) return false;
        sendWs({ type: 'game:move', from, to, promotion: promotion ?? 'q' });
        return true;
      }

      const mover = activeGame.turn;
      const result = applyStandardMove(activeGame, from, to, promotion ?? 'q');
      if (!result) return false;
      setOfflineHistory((h) => [...h, { game: activeGame, clock: offlineClock }]);
      setOfflineGame(result.state);
      advanceOfflineClock(mover, result.state.status, result.state.turn);
      setOfflineDrawOfferBy(null);
      if (autoFlipOffline && result.state.status === 'active') {
        setFlipped(result.state.turn === 'b');
      }

      if (result.state.status !== 'active') {
        soundManager.playGameEnd();
      } else if (result.isCheck) {
        soundManager.playCheck();
      } else if (result.isCastle) {
        soundManager.playCastle();
      } else if (result.isCapture) {
        soundManager.playCapture();
      } else {
        soundManager.playMove();
      }
      return true;
    },
    [
      activeGame,
      isMyTurn,
      connectionMode,
      onlineRoom,
      sendWs,
      autoFlipOffline,
      offlineClock,
      advanceOfflineClock,
    ]
  );

  const executeSpellCast = useCallback(
    (spellId: SpellId, sq1: string, sq2?: string) => {
      if (!activeGame || activeGame.status !== 'active' || !isMyTurn) return;

      if (connectionMode === 'online') {
        if (!onlineRoom || activeGame.turn !== onlineRoom.yourColor) return;
        if (!activeGame.loadout[onlineRoom.yourColor].includes(spellId)) return;
        const check = applySpellCast(activeGame, spellId, sq1, sq2);
        if (!check) return;
        sendWs({ type: 'game:spell', spellId, sq1, sq2 });
        setArmedSpellId(null);
        setArmedSourceSq(null);
        return;
      }

      const mover = activeGame.turn;
      const result = applySpellCast(activeGame, spellId, sq1, sq2);
      if (!result) return;
      setOfflineHistory((h) => [...h, { game: activeGame, clock: offlineClock }]);
      setOfflineGame(result.state);
      advanceOfflineClock(mover, result.state.status, result.state.turn);
      setOfflineDrawOfferBy(null);
      setArmedSpellId(null);
      setArmedSourceSq(null);
      if (autoFlipOffline && result.state.status === 'active') {
        setFlipped(result.state.turn === 'b');
      }

      if (result.state.status !== 'active') {
        soundManager.playGameEnd();
      } else if (result.isCheck) {
        soundManager.playCheck();
      } else {
        soundManager.playCapture();
      }
    },
    [
      activeGame,
      isMyTurn,
      connectionMode,
      onlineRoom,
      sendWs,
      autoFlipOffline,
      offlineClock,
      advanceOfflineClock,
    ]
  );

  const spellTargeting: SpellBoardTargeting | null = useMemo(() => {
    if (!activeGame || !armedSpellId || !isMyTurn) return null;
    const def = SPELL_MAP[armedSpellId];
    if (!def) return null;

    if (def.targeting === 'single-square' || !armedSourceSq) {
      return {
        active: true,
        highlightedSquares: getSpellStep1Targets(activeGame, armedSpellId, activeGame.turn),
        selectedSourceSquare: null,
      };
    }

    return {
      active: true,
      highlightedSquares: getSpellStep2Targets(
        activeGame,
        armedSpellId,
        armedSourceSq,
        activeGame.turn
      ),
      selectedSourceSquare: armedSourceSq,
    };
  }, [activeGame, armedSpellId, armedSourceSq, isMyTurn]);

  const handleSpellSquareClick = useCallback(
    (sq: string) => {
      if (!activeGame || !armedSpellId || !isMyTurn) return;
      const def = SPELL_MAP[armedSpellId];
      if (!def) return;

      if (def.targeting === 'single-square') {
        const valid = getSpellStep1Targets(activeGame, armedSpellId, activeGame.turn);
        if (valid.includes(sq)) {
          executeSpellCast(armedSpellId, sq);
        }
        return;
      }

      if (!armedSourceSq) {
        const valid1 = getSpellStep1Targets(activeGame, armedSpellId, activeGame.turn);
        if (valid1.includes(sq)) {
          setArmedSourceSq(sq);
        }
        return;
      }

      if (sq === armedSourceSq) {
        setArmedSourceSq(null);
        return;
      }

      const valid2 = getSpellStep2Targets(activeGame, armedSpellId, armedSourceSq, activeGame.turn);
      if (valid2.includes(sq)) {
        executeSpellCast(armedSpellId, armedSourceSq, sq);
        return;
      }

      const valid1 = getSpellStep1Targets(activeGame, armedSpellId, activeGame.turn);
      if (valid1.includes(sq)) {
        setArmedSourceSq(sq);
      }
    },
    [activeGame, armedSpellId, armedSourceSq, isMyTurn, executeSpellCast]
  );

  const handleCopyInvite = async (kind: 'code' | 'link') => {
    if (!onlineRoom) return;
    const text =
      kind === 'code'
        ? onlineRoom.code
        : `${window.location.origin}${window.location.pathname}?room=${onlineRoom.code}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  // =========================================================================
  // RENDER HELPER: SLEEK TIME CONTROL SELECTOR (OFFLINE & ONLINE)
  // =========================================================================
  const renderTimeControlSelector = (
    current: TimeControlConfig | null,
    onChange: (next: TimeControlConfig | null) => void,
    compact = false
  ) => {
    const matchesPreset = TIME_CONTROL_PRESETS.some((p) => isSameTimeControl(p.config, current));
    const isCustomActive = Boolean(current) && !matchesPreset;

    return (
      <div className={compact ? 'space-y-2.5' : 'rounded-3xl bg-white dark:bg-[#232730] border border-black/10 dark:border-white/10 p-4 sm:p-5 space-y-3 shadow-xs'}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock size={15} className="text-[#5d8734] dark:text-[#9bd365]" />
            <span className="font-display font-bold text-xs sm:text-sm text-[#1c1b18] dark:text-white">
              Time Control
            </span>
          </div>
          <span className="font-mono tabular-nums text-xs font-semibold text-[#5d8734] dark:text-[#9bd365]">
            {formatTimeControlLabel(current)}
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {TIME_CONTROL_PRESETS.map((preset) => {
            const active = isSameTimeControl(current, preset.config);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setCustomClockOpen(false);
                  onChange(preset.config);
                }}
                className={`py-2 px-1.5 rounded-xl border text-center transition-all cursor-pointer touch-manipulation ${
                  active
                    ? 'border-[#81b64c] bg-[#81b64c]/14 text-[#1c1b18] dark:text-white shadow-xs'
                    : 'border-black/10 dark:border-white/10 bg-[#f4f3ef] dark:bg-[#1a1e26] text-[#5c5955] dark:text-[#b8beca] hover:border-black/20 dark:hover:border-white/20'
                }`}
              >
                <div className="font-display font-bold text-xs leading-tight whitespace-nowrap">
                  {preset.label}
                </div>
                <div className="text-[10px] text-[#75716b] dark:text-[#8c95a6] mt-0.5 leading-none">
                  {preset.sub}
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              const nextOpen = !customClockOpen;
              setCustomClockOpen(nextOpen);
              if (nextOpen) {
                onChange({
                  baseMs: Math.max(1, customMinutes) * 60_000,
                  incrementMs: Math.max(0, customIncrement) * 1_000,
                });
              }
            }}
            className={`py-2 px-1.5 rounded-xl border text-center transition-all cursor-pointer touch-manipulation ${
              customClockOpen || isCustomActive
                ? 'border-[#81b64c] bg-[#81b64c]/14 text-[#1c1b18] dark:text-white shadow-xs'
                : 'border-black/10 dark:border-white/10 bg-[#f4f3ef] dark:bg-[#1a1e26] text-[#5c5955] dark:text-[#b8beca] hover:border-black/20 dark:hover:border-white/20'
            }`}
          >
            <div className="font-display font-bold text-xs leading-tight">Custom</div>
            <div className="text-[10px] text-[#75716b] dark:text-[#8c95a6] mt-0.5 leading-none">
              Min + Inc
            </div>
          </button>
        </div>

        {(customClockOpen || isCustomActive) && (
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-black/8 dark:border-white/10">
            <label className="space-y-1">
              <span className="flex items-center justify-between text-[11px] font-semibold text-[#5c5955] dark:text-[#9ea6b5]">
                <span>Minutes per side</span>
                <span className="font-mono tabular-nums text-[#1c1b18] dark:text-white">
                  {customMinutes} min
                </span>
              </span>
              <input
                type="range"
                min={1}
                max={60}
                value={customMinutes}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setCustomMinutes(m);
                  onChange({ baseMs: m * 60_000, incrementMs: customIncrement * 1_000 });
                }}
                className="w-full accent-[#81b64c] cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="flex items-center justify-between text-[11px] font-semibold text-[#5c5955] dark:text-[#9ea6b5]">
                <span>Increment / move</span>
                <span className="font-mono tabular-nums text-[#1c1b18] dark:text-white">
                  +{customIncrement}s
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={30}
                value={customIncrement}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  setCustomIncrement(s);
                  onChange({ baseMs: customMinutes * 60_000, incrementMs: s * 1_000 });
                }}
                className="w-full accent-[#81b64c] cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // RENDER HELPER: CLASSY MODERN 17-SPELL ARMORY (OFFLINE & ONLINE)
  // =========================================================================
  const renderSpellArmory = (title: string, showSideSwitcher: boolean) => (
    <div className="rounded-3xl bg-white dark:bg-[#232730] border border-black/10 dark:border-white/10 shadow-xs overflow-hidden">
      {/* Top Deck Bar */}
      <div className="p-4 sm:p-5 bg-[#f9f8f5] dark:bg-[#1c2028] border-b border-black/8 dark:border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/14 ring-1 ring-sky-500/25 flex items-center justify-center shrink-0">
              <ManaCrystalIcon size="sm" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-base sm:text-lg text-[#1c1b18] dark:text-white leading-tight truncate">
                {title}
              </h3>
              <p className="text-[11px] sm:text-xs text-[#69655f] dark:text-[#9ea6b5] mt-0.5 font-medium">
                {activeSetupLoadout.length}/{MAX_SPELLS_PER_PLAYER} equipped · +1 Mana / turn · Max {MAX_MANA}
              </p>
            </div>
          </div>

          {showSideSwitcher && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex rounded-xl bg-[#ebe9e4] dark:bg-[#141820] p-1">
                <button
                  type="button"
                  onClick={() => setEditingColor('w')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    editingColor === 'w'
                      ? 'bg-white dark:bg-[#2b313d] text-[#1c1b18] dark:text-white shadow-xs'
                      : 'text-[#69655f] dark:text-[#9ea6b5] hover:text-[#1c1b18] dark:hover:text-white'
                  }`}
                >
                  <span className="w-4 h-4">
                    <ChessPieceSvg type="k" color="w" />
                  </span>
                  White ({whiteLoadout.length}/3)
                </button>
                <button
                  type="button"
                  onClick={() => setEditingColor('b')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    editingColor === 'b'
                      ? 'bg-white dark:bg-[#2b313d] text-[#1c1b18] dark:text-white shadow-xs'
                      : 'text-[#69655f] dark:text-[#9ea6b5] hover:text-[#1c1b18] dark:hover:text-white'
                  }`}
                >
                  <span className="w-4 h-4">
                    <ChessPieceSvg type="k" color="b" />
                  </span>
                  Black ({blackLoadout.length}/3)
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  editingColor === 'w'
                    ? setBlackLoadout([...whiteLoadout])
                    : setWhiteLoadout([...blackLoadout])
                }
                className="px-3 py-2 rounded-xl bg-white dark:bg-[#232730] hover:bg-[#ebe9e4] dark:hover:bg-[#2c313d] border border-black/10 dark:border-white/10 text-[11px] font-display font-bold text-[#5c5955] dark:text-[#b8beca] cursor-pointer whitespace-nowrap transition-colors"
              >
                {editingColor === 'w' ? 'Mirror to Black' : 'Mirror to White'}
              </button>
            </div>
          )}
        </div>

        {/* 3 Sleek Equipped Deck Slots */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[0, 1, 2].map((slotIdx) => {
            const spellId = activeSetupLoadout[slotIdx];
            const def = spellId ? SPELL_MAP[spellId] : null;
            return def ? (
              <div
                key={def.id}
                className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white dark:bg-[#232730] border border-sky-500/45 shadow-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <SpellEmblem spellId={def.id} size="sm" />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-xs sm:text-sm text-[#1c1b18] dark:text-white truncate">
                      {def.name}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[#69655f] dark:text-[#9ea6b5]">
                      <span className="inline-flex items-center gap-0.5 font-mono tabular-nums font-bold text-sky-700 dark:text-sky-300">
                        <ManaCrystalIcon size="xs" />
                        {def.manaCost}
                      </span>
                      <span aria-hidden="true">·</span>
                      <SpellPowerMeter spellId={def.id} showLabel={false} />
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleSetupSpell(def.id)}
                  aria-label={`Remove ${def.name}`}
                  className="w-8 h-8 rounded-xl hover:bg-red-500/10 flex items-center justify-center text-[#75716b] dark:text-[#8c95a6] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <div
                key={slotIdx}
                className="flex items-center justify-center h-[64px] rounded-2xl border border-dashed border-black/15 dark:border-white/15 bg-white/40 dark:bg-[#232730]/40 text-xs font-medium text-[#75716b] dark:text-[#8c95a6]"
              >
                Slot {slotIdx + 1} · Pick below
              </div>
            );
          })}
        </div>

        {/* Quick Presets Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[11px] font-semibold text-[#75716b] dark:text-[#8c95a6] mr-1 shrink-0">
            Presets
          </span>
          {PRESET_LOADOUTS.map((preset) => {
            const isExact =
              preset.spells.length === activeSetupLoadout.length &&
              preset.spells.every((id) => activeSetupLoadout.includes(id));
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => handleApplyPresetLoadout(preset.spells)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-display font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isExact
                    ? 'border-sky-500/50 bg-sky-500/12 text-sky-800 dark:text-sky-300'
                    : 'border-black/10 dark:border-white/10 bg-white dark:bg-[#232730] hover:border-black/20 dark:hover:border-white/20 text-[#4a4742] dark:text-[#c7ccd6]'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter + Modern Spell Gallery */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe9e4] dark:bg-[#1a1e26] overflow-x-auto">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSpellCategory(cat.id)}
              className={`flex-1 min-w-fit px-3 py-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                spellCategory === cat.id
                  ? 'bg-white dark:bg-[#2d333f] text-[#1c1b18] dark:text-white shadow-xs'
                  : 'text-[#69655f] dark:text-[#9ea6b5] hover:text-[#1c1b18] dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-0.5">
          {filteredSpells.map((spell) => {
            const isSelected = activeSetupLoadout.includes(spell.id);
            const isLockedOut = !isSelected && activeSetupLoadout.length >= MAX_SPELLS_PER_PLAYER;
            return (
              <button
                key={spell.id}
                type="button"
                disabled={isLockedOut}
                onClick={() => handleToggleSetupSpell(spell.id)}
                className={`group relative text-left p-3 rounded-2xl border transition-all duration-150 flex items-start gap-3 touch-manipulation ${
                  isSelected
                    ? 'border-sky-500 bg-sky-500/[0.08] dark:bg-sky-500/[0.14] ring-1 ring-sky-500/35 cursor-pointer'
                    : isLockedOut
                      ? 'border-black/6 dark:border-white/6 bg-[#f4f3ef]/45 dark:bg-[#1a1e26]/40 opacity-45 cursor-not-allowed'
                      : 'border-black/10 dark:border-white/10 bg-[#f9f8f5] dark:bg-[#1a1e26] hover:border-sky-500/50 hover:bg-white dark:hover:bg-[#262b36] cursor-pointer'
                }`}
              >
                <SpellEmblem
                  spellId={spell.id}
                  size="md"
                  className="mt-0.5 group-hover:scale-[1.04] transition-transform duration-150"
                />

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-[#1c1b18] dark:text-white leading-tight truncate">
                      {spell.name}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-xs font-extrabold text-sky-700 dark:text-sky-300 shrink-0">
                      <ManaCrystalIcon size="xs" />
                      {spell.manaCost}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-[#69655f] dark:text-[#9ea6b5]">
                    <SpellPowerMeter spellId={spell.id} />
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{spell.maxCasts}×</span>
                    {isSelected && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-700 dark:text-sky-300 font-display font-bold inline-flex items-center gap-0.5">
                          <Check size={11} />
                          Equipped
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-xs text-[#5c5955] dark:text-[#c7ccd6] leading-snug line-clamp-2">
                    {spell.shortEffect}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  // =========================================================================
  // VIEW 1: ACTIVE GAME BOARD (CLEAN SINGLE-COLUMN FOCUSED ARENA)
  // =========================================================================
  if (activeGame) {
    const isOnline = connectionMode === 'online' && Boolean(onlineRoom);
    const yourColor: PieceColor = isOnline ? onlineRoom!.yourColor : activeGame.turn;
    const topColor: PieceColor = flipped ? 'w' : 'b';
    const bottomColor: PieceColor = flipped ? 'b' : 'w';

    const getNameForColor = (c: PieceColor) => {
      if (isOnline) {
        return onlineRoom!.players[c]?.name ?? (c === 'w' ? 'White' : 'Black');
      }
      return c === 'w' ? whiteName || 'White' : blackName || 'Black';
    };

    const isPeekingPrevious =
      isOnline && peekingPrevious && Boolean(onlineRoom!.previousGame);
    const displayGame: SpellGameState = isPeekingPrevious
      ? onlineRoom!.previousGame!
      : activeGame;

    const checkedKingSq =
      displayGame.status === 'active' && isKingInCheck(displayGame.board, displayGame.turn)
        ? findKingSquare(displayGame.board, displayGame.turn)
        : null;

    const visibleCloakedSquares = displayGame.cloakedPieces
      .filter((c) => !isOnline || c.owner === onlineRoom!.yourColor)
      .map((c) => c.square);

    const armedSpellDef = armedSpellId ? SPELL_MAP[armedSpellId] : null;
    const isSpellMode = activeGame.mode === 'spells';
    // In offline face-to-face Pass & Play (when Auto-Flip is off), rotate top player's UI 180deg
    // so the friend sitting across the opposite side of the phone reads their spells & mana upright.
    const rotateTopForOppositePlayer = !isOnline && !autoFlipOffline;
    const showTopSpells = isSpellMode && (!isOnline || topColor === onlineRoom!.yourColor);
    const showBottomSpells = isSpellMode && (!isOnline || bottomColor === onlineRoom!.yourColor);

    const pendingDrawOfferBy: PieceColor | null =
      activeGame.status === 'active'
        ? isOnline
          ? onlineRoom!.drawOfferBy
          : offlineDrawOfferBy
        : null;
    const drawResponderColor: PieceColor | null = pendingDrawOfferBy
      ? pendingDrawOfferBy === 'w'
        ? 'b'
        : 'w'
      : null;

    const winnerColor = activeGame.winner;
    const loserColor: PieceColor | null =
      winnerColor === 'w' ? 'b' : winnerColor === 'b' ? 'w' : null;
    const shortEndMethod =
      activeGame.status === 'checkmate'
        ? 'By Checkmate'
        : activeGame.status === 'kingslay'
          ? 'By Kingslay'
          : activeGame.status === 'timeout'
            ? 'On Time'
            : activeGame.status === 'resigned'
              ? 'By Resignation'
              : activeGame.status === 'stalemate'
                ? 'Stalemate'
                : 'By Agreement';

    const getDisplayClockMs = (color: PieceColor): number | null => {
      if (!activeClock) return null;
      const base = color === 'w' ? activeClock.wMs : activeClock.bMs;
      if (
        activeGame.status !== 'active' ||
        activeClock.activeTurn !== color ||
        (isOnline && onlineRoom?.clockPaused)
      ) {
        return Math.max(0, base);
      }
      const syncedNow = isOnline ? clockNow + serverOffsetRef.current : clockNow;
      const elapsed = Math.max(0, syncedNow - activeClock.lastUpdatedAt);
      return Math.max(0, base - elapsed);
    };

    const exitMatch = () => {
      setMatchOptionsOpen(false);
      setPeekingPrevious(false);
      setOfflineDrawOfferBy(null);
      if (isOnline) {
        // Unfinished active online match remains saved in storage & server pauses clock so both players can resume
        handleLeaveOnlineRoom();
      } else {
        if (offlineGame?.status === 'active') {
          persistActiveOfflineSnapshot(true);
        }
        setOfflineGame(null);
        setOfflineClock(null);
        setOfflineHistory([]);
      }
    };

    const renderPlayerRow = (color: PieceColor, rotated = false) => {
      const isTurn = activeGame.status === 'active' && activeGame.turn === color;
      const isMeOnline = isOnline && onlineRoom!.yourColor === color;
      const isDisconnected =
        isOnline && Boolean(onlineRoom!.players[color]) && !onlineRoom!.players[color]!.connected;
      const clockMs = getDisplayClockMs(color);
      const isLowTime = clockMs !== null && clockMs <= 20_000;

      return (
        <div
          className={`flex items-center justify-between gap-2 px-1 py-0.5 min-h-[38px] ${
            rotated ? 'rotate-180' : ''
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`relative w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                color === 'w'
                  ? 'bg-white text-[#1c1b18] border border-black/15 shadow-xs'
                  : 'bg-[#2a303b] text-[#e6e9ef] border border-white/15 shadow-xs'
              } ${isTurn ? 'ring-2 ring-[#81b64c] ring-offset-1 ring-offset-[#f4f3ef] dark:ring-offset-[#191d24]' : ''}`}
            >
              <User size={16} />
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display font-bold text-sm text-[#1c1b18] dark:text-white truncate">
                {getNameForColor(color)}
              </span>
              {isMeOnline && (
                <span className="text-[11px] font-display font-semibold text-[#5c8a2f] dark:text-[#9bd365] whitespace-nowrap">
                  (You)
                </span>
              )}
              {isDisconnected && (
                <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                  Reconnecting
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isSpellMode && <ManaCrystalBar mana={activeGame.mana[color]} compact />}
            {clockMs !== null && (
              <div
                className={`px-2.5 py-1 rounded-lg font-mono tabular-nums font-extrabold text-sm tracking-tight min-w-[66px] text-center transition-colors ${
                  isTurn
                    ? isLowTime
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'bg-[#1c1b18] dark:bg-white text-white dark:text-[#1c1b18] shadow-sm'
                    : isLowTime
                      ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                      : 'bg-black/[0.06] dark:bg-white/[0.08] text-[#5c5955] dark:text-[#a8b0bf]'
                }`}
              >
                {formatClockMs(clockMs)}
              </div>
            )}
          </div>
        </div>
      );
    };

    const renderSpellDock = (color: PieceColor, rotated = false, compactDual = false) => {
      const spells = activeGame.loadout[color];
      const isColorTurn =
        !isPeekingPrevious &&
        activeGame.status === 'active' &&
        activeGame.turn === color &&
        (!isOnline || onlineRoom!.yourColor === color);

      return (
        <div className={rotated ? 'rotate-180' : ''}>
          {spells.length === 0 ? (
            <p className="text-center text-[11px] text-[#75716b] dark:text-[#8c95a6] py-1">
              No spells equipped for {getNameForColor(color)}.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {spells.map((spellId) => {
                const def = SPELL_MAP[spellId];
                if (!def) return null;
                const castsLeft = activeGame.castsLeft[color][spellId] ?? 0;
                const currentMana = activeGame.mana[color];
                const manaShortage = Math.max(0, def.manaCost - currentMana);
                const castable = isColorTurn && canCastSpell(activeGame, spellId, color);
                const isArmed = isColorTurn && armedSpellId === spellId;

                return (
                  <button
                    key={`${color}-${spellId}`}
                    type="button"
                    disabled={!castable && !isArmed}
                    title={`${def.name} (${def.manaCost} Mana): ${def.shortEffect}`}
                    onClick={() => {
                      if (!isColorTurn) return;
                      if (isArmed) {
                        setArmedSpellId(null);
                        setArmedSourceSq(null);
                      } else {
                        setArmedSpellId(spellId);
                        setArmedSourceSq(null);
                      }
                    }}
                    className={`group text-left ${
                      compactDual ? 'p-1.5' : 'p-2'
                    } rounded-xl border transition-all duration-150 flex flex-col gap-1 touch-manipulation ${
                      isArmed
                        ? 'bg-sky-600 border-sky-400 text-white shadow-md cursor-pointer'
                        : castable
                          ? 'bg-white/95 dark:bg-[#232934] border-black/10 dark:border-white/12 hover:border-sky-500 text-[#1c1b18] dark:text-white cursor-pointer'
                          : 'bg-white/55 dark:bg-[#1e232c]/70 border-black/8 dark:border-white/8 opacity-60 cursor-not-allowed text-[#5c5955] dark:text-[#98a1b2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <SpellEmblem
                        spellId={spellId}
                        size="xs"
                        className={`${
                          compactDual ? 'w-7 h-7' : 'w-8 h-8'
                        } rounded-lg ${castable ? 'group-hover:scale-105 transition-transform' : ''}`}
                      />
                      <span
                        className={`inline-flex items-center gap-0.5 font-mono tabular-nums text-xs font-extrabold ${
                          isArmed ? 'text-white' : 'text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        <ManaCrystalIcon size="xs" />
                        {def.manaCost}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="font-display font-bold text-[11px] sm:text-xs leading-tight truncate">
                        {def.name}
                      </div>
                      <div
                        className={`flex items-center justify-between gap-1 mt-0.5 text-[10px] font-medium ${
                          isArmed ? 'text-white/90' : 'text-[#75716b] dark:text-[#8c95a6]'
                        }`}
                      >
                        <span className="tabular-nums">{castsLeft}×</span>
                        <span
                          className={`truncate font-display font-bold ${
                            isArmed
                              ? 'text-white'
                              : castable
                                ? 'text-sky-700 dark:text-sky-300'
                                : ''
                          }`}
                        >
                          {isArmed
                            ? 'Target'
                            : castsLeft === 0
                              ? 'Used'
                              : manaShortage > 0
                                ? `+${manaShortage}M`
                                : !isColorTurn
                                  ? 'Wait'
                                  : castable
                                    ? 'Cast'
                                    : 'Blocked'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    };

    const renderArmedSpellPrompt = (rotated = false) => {
      if (!armedSpellDef || !armedSpellId) return null;
      return (
        <div
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-sky-600 text-white text-xs shadow-sm ${
            rotated ? 'rotate-180' : ''
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <SpellEmblem spellId={armedSpellId} size="xs" />
            <span className="font-semibold truncate">
              {armedSpellDef.name}:{' '}
              {armedSourceSq && armedSpellDef.step2Hint
                ? armedSpellDef.step2Hint
                : armedSpellDef.step1Hint}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setArmedSpellId(null);
              setArmedSourceSq(null);
            }}
            className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 font-display font-bold text-xs cursor-pointer shrink-0"
          >
            Cancel
          </button>
        </div>
      );
    };

    return (
      <div className="relative flex-1 w-full flex flex-col bg-[#f4f3ef] dark:bg-[#191d24] overflow-x-hidden">
        {/* Subtle Atmospheric Geometric Backdrop (Dark Mode) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden dark:block opacity-70"
          style={{
            backgroundImage:
              'linear-gradient(135deg, rgba(48,60,78,0.52) 0%, rgba(25,29,36,0.92) 48%, rgba(16,19,24,1) 100%)',
          }}
        />

        <div className="relative z-10 w-full max-w-[540px] mx-auto px-3 sm:px-4 py-2 flex-1 flex flex-col justify-between gap-2">
          {/* Clean Top Arena Bar: ← Back · Center Title · ⚙ Settings */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={exitMatch}
              aria-label={isOnline ? 'Leave room' : 'Back to match setup'}
              title={isOnline ? 'Leave room' : 'Match setup'}
              className="w-10 h-10 -ml-1 rounded-xl hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center text-[#3a3733] dark:text-[#c7ccd6] transition-colors cursor-pointer touch-manipulation"
            >
              <ArrowLeft size={20} />
            </button>

            <div className="flex flex-col items-center min-w-0">
              {isOnline ? (
                <button
                  type="button"
                  onClick={() => void handleCopyInvite('code')}
                  title="Tap to copy room code"
                  className="inline-flex items-center gap-1.5 font-display font-extrabold text-sm sm:text-base tracking-tight text-[#1c1b18] dark:text-white hover:opacity-80 cursor-pointer whitespace-nowrap"
                >
                  <span>Room {onlineRoom!.code}</span>
                  {copiedKey === 'code' ? (
                    <Check size={14} className="text-[#81b64c]" />
                  ) : (
                    <Copy size={13} className="text-[#75716b] dark:text-[#8c95a6]" />
                  )}
                </button>
              ) : (
                <span className="font-display font-extrabold text-sm sm:text-base tracking-tight text-[#1c1b18] dark:text-white whitespace-nowrap">
                  {isSpellMode ? 'Spell Chess' : 'Pass & Play'}
                </span>
              )}
              {isOnline && (
                <span className="text-[11px] font-medium text-[#69655f] dark:text-[#8c95a6] leading-none mt-0.5">
                  Playing as {onlineRoom!.yourColor === 'w' ? 'White' : 'Black'} ·{' '}
                  {isSpellMode ? 'Spell Chess' : 'Classic'}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMatchOptionsOpen((o) => !o)}
              aria-label="Match options"
              aria-expanded={matchOptionsOpen}
              className="w-10 h-10 -mr-1 rounded-xl hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center text-[#3a3733] dark:text-[#c7ccd6] transition-colors cursor-pointer touch-manipulation"
            >
              <Settings size={19} />
            </button>
          </div>

          {onlineError && (
            <div className="px-3 py-2 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{onlineError}</span>
            </div>
          )}

          {/* Core Focused Play Stack: Top Spells (Offline) · Top Player · Board · Bottom Player · Bottom Spells */}
          <div
            className={`w-full mx-auto flex flex-col gap-1.5 ${
              isSpellMode
                ? !isOnline
                  ? 'max-w-[min(500px,max(280px,calc(100vh-300px)))]'
                  : 'max-w-[min(530px,max(300px,calc(100vh-225px)))]'
                : 'max-w-[min(550px,max(320px,calc(100vh-150px)))]'
            }`}
          >
            {/* Top Side's Own 3-Spell Dock (Offline: Black's side rotated 180deg so opposite player reads it upright!) */}
            {showTopSpells && renderSpellDock(topColor, rotateTopForOppositePlayer, !isOnline)}

            {/* Top Player Row */}
            {renderPlayerRow(topColor, rotateTopForOppositePlayer)}

            {/* Online Match Paused Banner (when opponent stepped away; clock stays frozen) */}
            {isOnline && activeGame.status === 'active' && onlineRoom?.clockPaused && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/14 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium truncate">
                  <Pause size={13} className="shrink-0" />
                  Match paused · Waiting for opponent to resume
                </span>
                <span className="font-mono text-[11px] font-bold shrink-0">
                  {onlineRoom.code}
                </span>
              </div>
            )}

            {/* Read-Only Last Move Peek Banner (Online Anti-Cheat Preview) */}
            {isPeekingPrevious && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/18 border border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs">
                <span className="font-semibold truncate">
                  Viewing previous move (read-only)
                </span>
                <button
                  type="button"
                  onClick={() => setPeekingPrevious(false)}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-display font-bold text-xs cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Back to Live
                </button>
              </div>
            )}

            {/* Incoming / Sent Draw Offer Banner (Mutual Consent Required) */}
            {pendingDrawOfferBy && (
              isOnline ? (
                pendingDrawOfferBy !== onlineRoom!.yourColor ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#232831] border border-black/15 dark:border-white/15 shadow-sm text-xs">
                    <span className="font-display font-bold text-[#1c1b18] dark:text-white truncate">
                      {getNameForColor(pendingDrawOfferBy)} offered a Draw
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => sendWs({ type: 'game:respond_draw', accept: true })}
                        className="px-2.5 py-1 rounded-lg bg-[#81b64c] hover:bg-[#72a441] text-white font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={13} />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => sendWs({ type: 'game:respond_draw', accept: false })}
                        className="px-2.5 py-1 rounded-lg bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X size={13} />
                        Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-[#232831]/90 border border-black/10 dark:border-white/10 text-center text-xs font-medium text-[#5c5955] dark:text-[#b8beca]">
                    Draw offer sent — waiting for {getNameForColor(drawResponderColor!)} to accept or reject
                  </div>
                )
              ) : (
                drawResponderColor === topColor && (
                  <div
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#232831] border border-black/15 dark:border-white/15 shadow-sm text-xs ${
                      rotateTopForOppositePlayer ? 'rotate-180' : ''
                    }`}
                  >
                    <span className="font-display font-bold text-[#1c1b18] dark:text-white truncate">
                      {getNameForColor(pendingDrawOfferBy)} offers Draw
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOfflineRespondDraw(true)}
                        className="px-2.5 py-1 rounded-lg bg-[#81b64c] hover:bg-[#72a441] text-white font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={13} />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOfflineRespondDraw(false)}
                        className="px-2.5 py-1 rounded-lg bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X size={13} />
                        Reject
                      </button>
                    </div>
                  </div>
                )
              )
            )}

            {/* Armed Spell Target Prompt on Top Side when Top Player is Casting */}
            {!isPeekingPrevious && armedSpellId && activeGame.turn === topColor &&
              renderArmedSpellPrompt(rotateTopForOppositePlayer)}

            {/* Full-Focus Square Chessboard + Centered Win / Lose Overlay */}
            <div className="relative w-full">
              <ChessBoard
                fen={displayGame.fen}
                theme={boardTheme}
                flipped={flipped}
                interactive={isMyTurn && !isPeekingPrevious}
                allowedColor={isOnline ? onlineRoom!.yourColor : undefined}
                lastMove={displayGame.lastMove}
                onMove={handleStandardMove}
                customBoard={isSpellMode ? displayGame.board : undefined}
                customTurn={isSpellMode ? displayGame.turn : undefined}
                customCheckedKingSquare={isSpellMode ? checkedKingSq : undefined}
                getCustomLegalMoves={
                  isSpellMode && !isPeekingPrevious
                    ? (fromSq) => getLegalStandardMoves(activeGame, fromSq)
                    : undefined
                }
                spellTargeting={isPeekingPrevious ? null : spellTargeting}
                stunnedSquares={displayGame.stunnedSquares}
                cloakedSquares={visibleCloakedSquares}
                onSpellSquareClick={handleSpellSquareClick}
              />

              {/* Centered Match Result Overlay right in the middle of the chessboard */}
              {activeGame.status !== 'active' && !resultOverlayDismissed && (
                <div
                  className="absolute inset-0 z-40 bg-black/55 backdrop-blur-[2px] rounded-[5px] flex items-center justify-center p-4"
                  role="dialog"
                  aria-label="Match result"
                >
                  <div className="relative w-full max-w-[320px] rounded-2xl bg-white dark:bg-[#232831] border border-black/15 dark:border-white/15 shadow-2xl overflow-hidden text-center">
                    <button
                      type="button"
                      onClick={() => setResultOverlayDismissed(true)}
                      aria-label="View board"
                      title="Hide overlay to view board"
                      className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg hover:bg-black/8 dark:hover:bg-white/10 flex items-center justify-center text-[#69655f] dark:text-[#a6adbb] cursor-pointer"
                    >
                      <X size={16} />
                    </button>

                    {/* Case A: Online Match -> Winner sees "You Win!", Loser sees "You Lose" */}
                    {isOnline ? (
                      winnerColor === null ? (
                        <div className="px-5 pt-6 pb-4 space-y-2">
                          <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-500/15 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                            <Shield size={26} />
                          </div>
                          <h2 className="font-display font-extrabold text-2xl text-[#1c1b18] dark:text-white tracking-tight">
                            Draw
                          </h2>
                          <p className="text-xs font-medium text-[#69655f] dark:text-[#a6adbb]">
                            {activeGame.winReason || shortEndMethod}
                          </p>
                        </div>
                      ) : winnerColor === onlineRoom!.yourColor ? (
                        <div className="px-5 pt-6 pb-4 space-y-2 bg-gradient-to-b from-[#81b64c]/22 to-transparent">
                          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#81b64c]/20 text-[#4c7525] dark:text-[#9bd365] ring-2 ring-[#81b64c]/40 flex items-center justify-center">
                            <Trophy size={28} />
                          </div>
                          <h2 className="font-display font-extrabold text-3xl text-[#3f641b] dark:text-[#a3dd6b] tracking-tight">
                            You Win!
                          </h2>
                          <p className="text-xs font-semibold text-[#5c5955] dark:text-[#c7ccd6]">
                            {shortEndMethod} · Victory over {getNameForColor(loserColor!)}
                          </p>
                        </div>
                      ) : (
                        <div className="px-5 pt-6 pb-4 space-y-2 bg-gradient-to-b from-red-500/15 to-transparent">
                          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 ring-2 ring-red-500/30 flex items-center justify-center">
                            <Flag size={26} />
                          </div>
                          <h2 className="font-display font-extrabold text-3xl text-red-600 dark:text-red-400 tracking-tight">
                            You Lose
                          </h2>
                          <p className="text-xs font-semibold text-[#5c5955] dark:text-[#c7ccd6]">
                            {shortEndMethod} · {getNameForColor(winnerColor)} won
                          </p>
                        </div>
                      )
                    ) : winnerColor === null ? (
                      /* Case B1: Offline Draw */
                      <div className="px-5 pt-6 pb-4 space-y-2">
                        <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-500/15 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                          <Shield size={26} />
                        </div>
                        <h2 className="font-display font-extrabold text-2xl text-[#1c1b18] dark:text-white">
                          Match Drawn
                        </h2>
                        <p className="text-xs text-[#69655f] dark:text-[#a6adbb]">
                          {activeGame.winReason || shortEndMethod}
                        </p>
                      </div>
                    ) : (
                      /* Case B2: Offline Pass & Play -> Top = Winner, Bottom = Loser right in center */
                      <div className="divide-y divide-black/10 dark:divide-white/10">
                        <div className="px-5 pt-5 pb-4 bg-gradient-to-b from-[#81b64c]/22 to-[#81b64c]/6 space-y-1.5">
                          <div className="inline-flex items-center justify-center gap-1.5 text-xs font-display font-extrabold text-[#41651e] dark:text-[#a3dd6b]">
                            <Trophy size={15} />
                            WINNER
                          </div>
                          <div className="font-display font-extrabold text-2xl text-[#1c1b18] dark:text-white leading-tight truncate">
                            {getNameForColor(winnerColor)}
                          </div>
                          <div className="text-xs font-semibold text-[#4c7525] dark:text-[#9bd365]">
                            Won · {shortEndMethod}
                          </div>
                        </div>

                        <div className="px-5 py-3.5 bg-[#f4f3ef]/70 dark:bg-[#191d24]/80 space-y-0.5">
                          <div className="text-[11px] font-display font-bold text-red-600 dark:text-red-400">
                            LOST
                          </div>
                          <div className="font-display font-bold text-base text-[#5c5955] dark:text-[#b8beca] truncate">
                            {getNameForColor(loserColor!)}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="p-4 pt-3 flex flex-col gap-2 bg-white dark:bg-[#232831] border-t border-black/8 dark:border-white/8">
                      {isOnline ? (
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'game:rematch' })}
                          disabled={onlineRoom!.rematchRequested[onlineRoom!.yourColor]}
                          className="btn-chess-primary w-full py-2.5 px-4 rounded-xl text-sm font-display font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          <RotateCcw size={15} />
                          {onlineRoom!.rematchRequested[onlineRoom!.yourColor]
                            ? 'Waiting for Friend...'
                            : 'Rematch'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleStartOfflineMatch}
                          className="btn-chess-primary w-full py-2.5 px-4 rounded-xl text-sm font-display font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <RotateCcw size={15} />
                          Play Again
                        </button>
                      )}

                      {activeGame.mode === 'classic' && activeGame.classicSanHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const pgn = buildClassicPgn(activeGame);
                            if (pgn) onRunFullGameReview(pgn, yourColor);
                          }}
                          className="w-full py-2 px-4 rounded-xl bg-[#f4f3ef] dark:bg-[#2d333f] hover:bg-[#e8e6df] dark:hover:bg-[#373f4e] border border-black/10 dark:border-white/10 text-xs font-display font-bold text-[#1c1b18] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles size={14} className="text-[#81b64c]" />
                          Review Game
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Offline Draw Offer Banner on Bottom Side when Bottom Player Must Respond */}
            {!isOnline && pendingDrawOfferBy && drawResponderColor === bottomColor && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#232831] border border-black/15 dark:border-white/15 shadow-sm text-xs">
                <span className="font-display font-bold text-[#1c1b18] dark:text-white truncate">
                  {getNameForColor(pendingDrawOfferBy)} offers Draw
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOfflineRespondDraw(true)}
                    className="px-2.5 py-1 rounded-lg bg-[#81b64c] hover:bg-[#72a441] text-white font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check size={13} />
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOfflineRespondDraw(false)}
                    className="px-2.5 py-1 rounded-lg bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X size={13} />
                    Reject
                  </button>
                </div>
              </div>
            )}

            {/* Armed Spell Target Prompt on Bottom Side when Bottom Player is Casting */}
            {!isPeekingPrevious && armedSpellId && activeGame.turn === bottomColor &&
              renderArmedSpellPrompt(false)}

            {/* Bottom Player Row */}
            {renderPlayerRow(bottomColor, false)}

            {/* Bottom Side's Own 3-Spell Dock (Offline: White's side; Online: Your own 3 spells) */}
            {showBottomSpells && renderSpellDock(bottomColor, false, !isOnline)}
          </div>

          {/* Clean Bottom Action Bar: Options | Draw | Resign/Again | Undo (Offline) or Last Move Peek (Online) */}
          <div className="w-full pt-0.5">
            <div
              className={`grid ${
                activeGame.status === 'active' ? 'grid-cols-4' : 'grid-cols-3'
              } gap-1 border-t border-black/8 dark:border-white/10 pt-1.5`}
            >
              <button
                type="button"
                onClick={() => setMatchOptionsOpen((o) => !o)}
                className="min-h-[50px] rounded-xl hover:bg-black/6 dark:hover:bg-white/8 flex flex-col items-center justify-center gap-1 text-[#4c4945] dark:text-[#a8b0bf] hover:text-[#1c1b18] dark:hover:text-white transition-colors cursor-pointer touch-manipulation"
              >
                <List size={18} />
                <span className="text-[11px] font-display font-semibold whitespace-nowrap">
                  Options
                </span>
              </button>

              {activeGame.status === 'active' && (
                <button
                  type="button"
                  onClick={() => {
                    if (isOnline) sendWs({ type: 'game:offer_draw' });
                    else handleOfflineOfferDraw();
                  }}
                  disabled={Boolean(pendingDrawOfferBy)}
                  className="min-h-[50px] rounded-xl hover:bg-black/6 dark:hover:bg-white/8 disabled:opacity-45 flex flex-col items-center justify-center gap-1 text-[#4c4945] dark:text-[#a8b0bf] hover:text-[#1c1b18] dark:hover:text-white transition-colors cursor-pointer touch-manipulation"
                >
                  <Handshake size={18} />
                  <span className="text-[11px] font-display font-semibold whitespace-nowrap">
                    {pendingDrawOfferBy ? 'Offered' : 'Draw'}
                  </span>
                </button>
              )}

              {activeGame.status === 'active' ? (
                <button
                  type="button"
                  onClick={() => {
                    if (isOnline) sendWs({ type: 'game:resign' });
                    else handleOfflineResign();
                  }}
                  className="min-h-[50px] rounded-xl hover:bg-red-500/10 flex flex-col items-center justify-center gap-1 text-[#4c4945] dark:text-[#a8b0bf] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer touch-manipulation"
                >
                  <Flag size={18} />
                  <span className="text-[11px] font-display font-semibold whitespace-nowrap">
                    Resign
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (isOnline) sendWs({ type: 'game:rematch' });
                    else handleStartOfflineMatch();
                  }}
                  disabled={isOnline && onlineRoom!.rematchRequested[onlineRoom!.yourColor]}
                  className="min-h-[50px] rounded-xl hover:bg-[#81b64c]/15 flex flex-col items-center justify-center gap-1 text-[#4c7525] dark:text-[#9bd365] disabled:opacity-50 transition-colors cursor-pointer touch-manipulation"
                >
                  <RotateCcw size={18} />
                  <span className="text-[11px] font-display font-semibold whitespace-nowrap">
                    {isOnline
                      ? onlineRoom!.rematchRequested[onlineRoom!.yourColor]
                        ? 'Waiting'
                        : 'Rematch'
                      : 'Again'}
                  </span>
                </button>
              )}

              {!isOnline ? (
                <button
                  type="button"
                  onClick={handleOfflineUndo}
                  disabled={offlineHistory.length === 0}
                  className="min-h-[50px] rounded-xl hover:bg-black/6 dark:hover:bg-white/8 disabled:opacity-35 flex flex-col items-center justify-center gap-1 text-[#4c4945] dark:text-[#a8b0bf] hover:text-[#1c1b18] dark:hover:text-white transition-colors cursor-pointer touch-manipulation"
                >
                  <Undo2 size={18} />
                  <span className="text-[11px] font-display font-semibold whitespace-nowrap">
                    Undo
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setArmedSpellId(null);
                    setArmedSourceSq(null);
                    setPeekingPrevious((p) => !p);
                  }}
                  disabled={!onlineRoom!.previousGame}
                  title="View previous move (read-only, cannot change moves)"
                  className={`min-h-[50px] rounded-xl disabled:opacity-35 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer touch-manipulation ${
                    isPeekingPrevious
                      ? 'bg-amber-500/18 text-amber-700 dark:text-amber-300'
                      : 'hover:bg-black/6 dark:hover:bg-white/8 text-[#4c4945] dark:text-[#a8b0bf] hover:text-[#1c1b18] dark:hover:text-white'
                  }`}
                >
                  <Undo2 size={18} />
                  <span className="text-[11px] font-display font-semibold whitespace-nowrap">
                    {isPeekingPrevious ? 'Live' : 'Last Move'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Compact Match Options Sheet (Opened via ⚙ or Options button) */}
        {matchOptionsOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 bg-black/45 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-label="Match options"
            onClick={() => setMatchOptionsOpen(false)}
          >
            <div
              className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#232831] border border-black/10 dark:border-white/12 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between">
                <span className="font-display font-bold text-sm text-[#1c1b18] dark:text-white">
                  Match Options
                </span>
                <button
                  type="button"
                  onClick={() => setMatchOptionsOpen(false)}
                  aria-label="Close options"
                  className="w-8 h-8 rounded-lg hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center text-[#69655f] dark:text-[#a6adbb] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-2 space-y-1">
                {!isOnline && (
                  <button
                    type="button"
                    onClick={() => setAutoFlipOffline((v) => !v)}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-[#f4f3ef] dark:hover:bg-white/8 flex items-center justify-between text-xs font-display font-semibold text-[#1c1b18] dark:text-white cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <FlipVertical2 size={15} className="text-[#69655f] dark:text-[#9aa3b2]" />
                      Auto-Flip After Move
                    </span>
                    <span
                      className={`font-bold ${
                        autoFlipOffline
                          ? 'text-[#4c7525] dark:text-[#9bd365]'
                          : 'text-[#75716b] dark:text-[#8c95a6]'
                      }`}
                    >
                      {autoFlipOffline ? 'On' : 'Off'}
                    </span>
                  </button>
                )}

                {isOnline && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('code')}
                      className="w-full px-3 py-2.5 rounded-xl hover:bg-[#f4f3ef] dark:hover:bg-white/8 flex items-center justify-between text-xs font-display font-semibold text-[#1c1b18] dark:text-white cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {copiedKey === 'code' ? (
                          <Check size={15} className="text-[#81b64c]" />
                        ) : (
                          <Copy size={15} className="text-[#69655f] dark:text-[#9aa3b2]" />
                        )}
                        {copiedKey === 'code' ? 'Room Code Copied' : 'Copy Room Code'}
                      </span>
                      <span className="font-mono text-[11px] text-[#75716b] dark:text-[#8c95a6]">
                        {onlineRoom!.code}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('link')}
                      className="w-full px-3 py-2.5 rounded-xl hover:bg-[#f4f3ef] dark:hover:bg-white/8 flex items-center gap-2.5 text-xs font-display font-semibold text-[#1c1b18] dark:text-white cursor-pointer"
                    >
                      {copiedKey === 'link' ? (
                        <Check size={15} className="text-[#81b64c]" />
                      ) : (
                        <Link2 size={15} className="text-[#69655f] dark:text-[#9aa3b2]" />
                      )}
                      {copiedKey === 'link' ? 'Invite Link Copied' : 'Copy Invite Link'}
                    </button>
                  </>
                )}

                {activeGame.status !== 'active' && resultOverlayDismissed && (
                  <button
                    type="button"
                    onClick={() => {
                      setMatchOptionsOpen(false);
                      setResultOverlayDismissed(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-[#f4f3ef] dark:hover:bg-white/8 flex items-center gap-2.5 text-xs font-display font-semibold text-[#4c7525] dark:text-[#9bd365] cursor-pointer"
                  >
                    <Trophy size={15} />
                    Show Match Result
                  </button>
                )}

                {activeGame.mode === 'classic' && activeGame.classicSanHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMatchOptionsOpen(false);
                      const pgn = buildClassicPgn(activeGame);
                      if (pgn) onRunFullGameReview(pgn, yourColor);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-[#f4f3ef] dark:hover:bg-white/8 flex items-center gap-2.5 text-xs font-display font-semibold text-[#1c1b18] dark:text-white cursor-pointer"
                  >
                    <Sparkles size={15} className="text-[#81b64c]" />
                    Review Game
                  </button>
                )}

                <div className="my-1 border-t border-black/8 dark:border-white/10" />

                <button
                  type="button"
                  onClick={exitMatch}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-xs font-display font-semibold cursor-pointer ${
                    activeGame.status === 'active'
                      ? 'hover:bg-[#f4f3ef] dark:hover:bg-white/8 text-[#1c1b18] dark:text-white'
                      : 'hover:bg-red-500/10 text-red-600 dark:text-red-400'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <ArrowLeft size={15} />
                    {activeGame.status === 'active'
                      ? 'Save & Exit Match'
                      : isOnline
                        ? 'Leave Online Room'
                        : 'Back to Match Setup'}
                  </span>
                  {activeGame.status === 'active' && (
                    <span className="text-[11px] font-medium text-[#5c8a2f] dark:text-[#9bd365]">
                      Resumable
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: CLASSY MODERN ONLINE ROOM LOBBY
  // =========================================================================
  if (connectionMode === 'online' && onlineRoom && onlineRoom.phase === 'lobby') {
    const isHost = Boolean(onlineRoom.isHost);
    const me = onlineRoom.players[onlineRoom.yourColor];
    const friend = onlineRoom.players[onlineRoom.yourColor === 'w' ? 'b' : 'w'];
    const bothJoined = Boolean(onlineRoom.players.w && onlineRoom.players.b);

    // Order lobby slots by Host first, then Guest (colors are randomized fairly when match starts)
    const hostPlayer =
      onlineRoom.players.w?.isHost
        ? onlineRoom.players.w
        : onlineRoom.players.b?.isHost
          ? onlineRoom.players.b
          : onlineRoom.players.w ?? onlineRoom.players.b;
    const guestPlayer =
      onlineRoom.players.w && onlineRoom.players.w !== hostPlayer
        ? onlineRoom.players.w
        : onlineRoom.players.b && onlineRoom.players.b !== hostPlayer
          ? onlineRoom.players.b
          : null;

    return (
      <div className="w-full max-w-[980px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-4 sm:space-y-5">
        {/* Clean Lobby Header + Room Invite Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleLeaveOnlineRoom}
              className="w-10 h-10 rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.09] hover:bg-[#efefea] dark:hover:bg-[#252b37] flex items-center justify-center text-[#14161a] dark:text-white transition-colors cursor-pointer touch-manipulation"
              aria-label="Leave room"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#14161a] dark:text-white leading-tight">
                Private Room
              </h1>
              <p className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-0.5">
                {onlineRoom.mode === 'spells' ? 'Spell Chess' : 'Classic Chess'} ·{' '}
                {formatTimeControlLabel(onlineRoom.timeControl)} · Random sides
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-4 py-2 rounded-xl bg-[#14161a] dark:bg-white text-white dark:text-[#14161a] font-mono font-extrabold text-sm tracking-[0.2em]">
              {onlineRoom.code}
            </div>
            <button
              type="button"
              onClick={() => void handleCopyInvite('code')}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.09] hover:bg-[#efefea] dark:hover:bg-[#252b37] text-xs font-display font-bold text-[#14161a] dark:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedKey === 'code' ? <Check size={14} className="text-[#81b64c]" /> : <Copy size={14} />}
              {copiedKey === 'code' ? 'Copied' : 'Code'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyInvite('link')}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.09] hover:bg-[#efefea] dark:hover:bg-[#252b37] text-xs font-display font-bold text-[#14161a] dark:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedKey === 'link' ? <Check size={14} className="text-[#81b64c]" /> : <Link2 size={14} />}
              {copiedKey === 'link' ? 'Copied' : 'Invite Link'}
            </button>
          </div>
        </div>

        {/* Sleek 2-Player Versus Card (Sides assigned randomly at match start) */}
        <div className="rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] shadow-xs overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-black/[0.07] dark:divide-white/[0.08]">
            <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center font-display font-extrabold text-sm text-[#14161a] dark:text-[#f5f6f8] shrink-0">
                  {hostPlayer ? hostPlayer.name.charAt(0).toUpperCase() : '?'}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#646b78] dark:text-[#94a0b4]">
                    Host · Random side
                  </div>
                  <div className="font-display font-bold text-base text-[#14161a] dark:text-white truncate">
                    {hostPlayer?.name ?? 'Waiting...'}
                    {isHost ? ' (You)' : ''}
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-display font-bold shrink-0 ${
                  hostPlayer?.ready
                    ? 'text-[#497222] dark:text-[#9bd365]'
                    : 'text-[#646b78] dark:text-[#94a0b4]'
                }`}
              >
                {hostPlayer?.ready ? 'Ready' : 'Preparing'}
              </span>
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center font-display font-extrabold text-sm text-[#14161a] dark:text-[#f5f6f8] shrink-0">
                  {guestPlayer ? guestPlayer.name.charAt(0).toUpperCase() : '?'}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#646b78] dark:text-[#94a0b4]">
                    Challenger · Random side
                  </div>
                  <div className="font-display font-bold text-base text-[#14161a] dark:text-white truncate">
                    {guestPlayer ? (
                      <>
                        {guestPlayer.name}
                        {!isHost ? ' (You)' : ''}
                      </>
                    ) : (
                      <span className="text-[#646b78] dark:text-[#94a0b4] font-medium">
                        Waiting for friend...
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-display font-bold shrink-0 ${
                  guestPlayer?.ready
                    ? 'text-[#497222] dark:text-[#9bd365]'
                    : 'text-[#646b78] dark:text-[#94a0b4]'
                }`}
              >
                {guestPlayer ? (guestPlayer.ready ? 'Ready' : 'Preparing') : 'Open'}
              </span>
            </div>
          </div>

          {/* Host Match Settings (Rules + Time Control) */}
          {isHost && (
            <div className="p-4 sm:p-5 bg-[#f9f8f5] dark:bg-[#1c2028] border-t border-black/8 dark:border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-display font-bold text-xs sm:text-sm text-[#1c1b18] dark:text-white">
                  Mode
                </span>
                <div className="inline-flex rounded-xl bg-[#ebe9e4] dark:bg-[#141820] p-1">
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'room:set_mode', mode: 'classic' })}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
                      onlineRoom.mode === 'classic'
                        ? 'bg-white dark:bg-[#2b313d] text-[#1c1b18] dark:text-white shadow-xs'
                        : 'text-[#69655f] dark:text-[#9ea6b5]'
                    }`}
                  >
                    Classic
                  </button>
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'room:set_mode', mode: 'spells' })}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
                      onlineRoom.mode === 'spells'
                        ? 'bg-white dark:bg-[#2b313d] text-sky-700 dark:text-sky-300 shadow-xs'
                        : 'text-[#69655f] dark:text-[#9ea6b5]'
                    }`}
                  >
                    Spell Chess
                  </button>
                </div>
              </div>

              {renderTimeControlSelector(
                onlineRoom.timeControl,
                (next) => sendWs({ type: 'room:set_time_control', timeControl: next }),
                true
              )}
            </div>
          )}
        </div>

        {/* Modern Spell Selection Armory for Online Lobby */}
        {onlineRoom.mode === 'spells' && renderSpellArmory('Your Spell Loadout', false)}

        {/* Clean Ready Launch Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5 rounded-2xl bg-white dark:bg-[#232730] border border-black/10 dark:border-white/10 shadow-xs">
          <div className="text-xs sm:text-sm font-medium text-[#5c5955] dark:text-[#b8beca]">
            {!bothJoined
              ? `Share code ${onlineRoom.code} or the invite link to begin.`
              : friend?.ready && !me?.ready
                ? `${friend.name} is ready — tap Ready to start.`
                : me?.ready
                  ? `Waiting for ${friend?.name ?? 'friend'}...`
                  : 'Both players connected. Ready when you are.'}
          </div>
          <button
            type="button"
            disabled={!bothJoined}
            onClick={() => sendWs({ type: 'room:ready', ready: !me?.ready })}
            className="btn-chess-primary px-6 py-3 rounded-xl text-sm font-display font-extrabold text-white disabled:opacity-45 inline-flex items-center gap-2 cursor-pointer touch-manipulation"
          >
            <Play size={15} fill="currentColor" />
            {me?.ready ? 'Cancel Ready' : 'Ready to Play'}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: CLASSY, MODERN PRE-MATCH SETUP SCREEN (OFFLINE & ONLINE)
  // =========================================================================
  const isConnectionLocked = Boolean(initialPreset?.lockedConnection);

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-4 sm:space-y-5">
      {/* Clean Minimal Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            aria-label="Back to Home"
            className="w-10 h-10 rounded-xl bg-white dark:bg-[#232730] border border-black/10 dark:border-white/10 hover:bg-[#ebe9e4] dark:hover:bg-[#2b313d] flex items-center justify-center text-[#1c1b18] dark:text-white transition-colors cursor-pointer touch-manipulation shrink-0"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#1c1b18] dark:text-white leading-tight truncate">
              {isConnectionLocked
                ? connectionMode === 'offline'
                  ? 'Pass & Play'
                  : 'Play Online'
                : 'Play with a Friend'}
            </h1>
            <p className="text-xs text-[#69655f] dark:text-[#9ea6b5] mt-0.5 truncate">
              {connectionMode === 'offline' ? 'Same device' : 'Private room code'} ·{' '}
              {rulesMode === 'spells' ? 'Spell Chess' : 'Classic'} ·{' '}
              {formatTimeControlLabel(timeControl)}
            </p>
          </div>
        </div>

        {connectionMode === 'offline' && rulesMode === 'spells' && (
          <button
            type="button"
            onClick={handleStartOfflineMatch}
            className="btn-chess-primary px-5 py-2.5 rounded-xl text-sm font-display font-extrabold text-white inline-flex items-center gap-2 cursor-pointer whitespace-nowrap touch-manipulation shrink-0"
          >
            <Play size={15} fill="currentColor" />
            Start
          </button>
        )}
      </div>

      {/* Saved Unfinished Match Resume Banner (Offline or Online) */}
      {connectionMode === 'offline' && pausedOffline && (
        <div className="rounded-2xl bg-white dark:bg-[#1e222b] border border-[#81b64c]/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="min-w-0">
            <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[#497222] dark:text-[#9bd365]">
              Unfinished Pass &amp; Play Match
            </div>
            <div className="font-display font-extrabold text-sm sm:text-base text-[#14161a] dark:text-[#f5f6f8] truncate mt-0.5">
              {pausedOffline.whiteName} vs {pausedOffline.blackName}
            </div>
            <div className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-0.5">
              {pausedOffline.rulesMode === 'spells' ? 'Spell Chess' : 'Classic'} ·{' '}
              {pausedOffline.game.moveLog.length} moves ·{' '}
              {pausedOffline.game.turn === 'w' ? `${pausedOffline.whiteName}'s turn` : `${pausedOffline.blackName}'s turn`}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleResumeOfflineMatch(pausedOffline)}
              className="btn-chess-primary px-4 py-2.5 rounded-xl text-xs sm:text-sm font-display font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation"
            >
              <Play size={14} fill="currentColor" />
              Continue Match
            </button>
            <button
              type="button"
              onClick={handleDiscardPausedOffline}
              title="Discard saved match"
              aria-label="Discard saved offline match"
              className="w-10 h-10 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] hover:bg-red-500/12 text-[#646b78] hover:text-red-600 dark:text-[#94a0b4] dark:hover:text-red-400 border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      )}

      {connectionMode === 'online' && pausedOnline && (
        <div className="rounded-2xl bg-white dark:bg-[#1e222b] border border-[#81b64c]/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="min-w-0">
            <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[#497222] dark:text-[#9bd365]">
              Unfinished Online Match · Room {pausedOnline.code}
            </div>
            <div className="font-display font-extrabold text-sm sm:text-base text-[#14161a] dark:text-[#f5f6f8] truncate mt-0.5">
              {pausedOnline.whiteName} vs {pausedOnline.blackName}
            </div>
            <div className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-0.5">
              {pausedOnline.mode === 'spells' ? 'Spell Chess' : 'Classic'} ·{' '}
              {pausedOnline.moveCount} moves · Clock paused while away
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={onlineStatus === 'connecting'}
              onClick={() => handleResumeOnlineMatch(pausedOnline)}
              className="btn-chess-primary px-4 py-2.5 rounded-xl text-xs sm:text-sm font-display font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation"
            >
              <Play size={14} fill="currentColor" />
              {onlineStatus === 'connecting' ? 'Rejoining...' : 'Continue Match'}
            </button>
            <button
              type="button"
              onClick={handleDiscardPausedOnline}
              title="Dismiss saved online match"
              aria-label="Dismiss saved online match"
              className="w-10 h-10 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] hover:bg-red-500/12 text-[#646b78] hover:text-red-600 dark:text-[#94a0b4] dark:hover:text-red-400 border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Optional Connection Switcher (only shown if user didn't pick Pass & Play or Play Online first) */}
      {!isConnectionLocked && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setConnectionMode('offline')}
            className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer touch-manipulation ${
              connectionMode === 'offline'
                ? 'border-[#81b64c] bg-white dark:bg-[#232730] ring-2 ring-[#81b64c]/25 text-[#1c1b18] dark:text-white shadow-xs'
                : 'border-black/10 dark:border-white/10 bg-white/70 dark:bg-[#232730]/60 text-[#5c5955] dark:text-[#b8beca]'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#81b64c]/15 text-[#4c7525] dark:text-[#9bd365] flex items-center justify-center shrink-0">
              <Users size={20} />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm truncate">Pass &amp; Play</div>
              <div className="text-[11px] text-[#69655f] dark:text-[#9ea6b5] truncate">Same device</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setConnectionMode('online')}
            className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer touch-manipulation ${
              connectionMode === 'online'
                ? 'border-[#81b64c] bg-white dark:bg-[#232730] ring-2 ring-[#81b64c]/25 text-[#1c1b18] dark:text-white shadow-xs'
                : 'border-black/10 dark:border-white/10 bg-white/70 dark:bg-[#232730]/60 text-[#5c5955] dark:text-[#b8beca]'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#81b64c]/15 text-[#4c7525] dark:text-[#9bd365] flex items-center justify-center shrink-0">
              <Globe size={20} />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm truncate">Play Online</div>
              <div className="text-[11px] text-[#69655f] dark:text-[#9ea6b5] truncate">Private room</div>
            </div>
          </button>
        </div>
      )}

      {/* Classy Ruleset Selector: Classic Chess vs Spell Chess */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setRulesMode('classic')}
          className={`group p-4 sm:p-5 rounded-3xl border text-left transition-all cursor-pointer touch-manipulation flex items-center gap-3.5 ${
            rulesMode === 'classic'
              ? 'border-[#81b64c] bg-white dark:bg-[#232730] ring-2 ring-[#81b64c]/25 text-[#1c1b18] dark:text-white shadow-sm'
              : 'border-black/10 dark:border-white/10 bg-white/70 dark:bg-[#232730]/60 text-[#5c5955] dark:text-[#b8beca] hover:bg-white dark:hover:bg-[#232730]'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-[#81b64c]/15 ring-1 ring-[#81b64c]/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <span className="w-8 h-8">
              <ChessPieceSvg type="n" color="w" />
            </span>
          </div>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-sm sm:text-base leading-tight">
              Classic Chess
            </div>
            <div className="text-[11px] sm:text-xs text-[#69655f] dark:text-[#9ea6b5] mt-0.5 truncate">
              Pure standard rules
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRulesMode('spells')}
          className={`group p-4 sm:p-5 rounded-3xl border text-left transition-all cursor-pointer touch-manipulation flex items-center gap-3.5 ${
            rulesMode === 'spells'
              ? 'border-sky-500 bg-white dark:bg-[#232730] ring-2 ring-sky-500/25 text-[#1c1b18] dark:text-white shadow-sm'
              : 'border-black/10 dark:border-white/10 bg-white/70 dark:bg-[#232730]/60 text-[#5c5955] dark:text-[#b8beca] hover:bg-white dark:hover:bg-[#232730]'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-sky-500/15 ring-1 ring-sky-500/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <SpellEmblem spellId="queen_time" size="sm" className="w-9 h-9 rounded-xl" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-sm sm:text-base leading-tight">
              Spell Chess
            </div>
            <div className="text-[11px] sm:text-xs text-[#69655f] dark:text-[#9ea6b5] mt-0.5 truncate">
              3 spells · 17 abilities
            </div>
          </div>
        </button>
      </div>

      {/* Optional Time Control (Clock) Selector */}
      {renderTimeControlSelector(timeControl, setTimeControl)}

      {/* Classy Modern 17-Spell Armory (when Spell Chess is selected) */}
      {rulesMode === 'spells' &&
        renderSpellArmory(
          connectionMode === 'offline' ? 'Spell Loadout' : 'Your Starting Spells',
          connectionMode === 'offline'
        )}

      {/* Launch Section: Offline Players OR Online Create/Join */}
      {connectionMode === 'offline' ? (
        <div className="rounded-3xl bg-white dark:bg-[#232730] border border-black/10 dark:border-white/10 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-4">
          <div className="grid grid-cols-2 gap-3 flex-1">
            <div>
              <label className="block text-[11px] font-display font-bold text-[#69655f] dark:text-[#9ea6b5] mb-1.5">
                White
              </label>
              <input
                type="text"
                value={whiteName}
                onChange={(e) => setWhiteName(e.target.value)}
                maxLength={24}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4f3ef] dark:bg-[#1a1e26] border border-black/10 dark:border-white/10 text-sm font-medium text-[#1c1b18] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#81b64c]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-display font-bold text-[#69655f] dark:text-[#9ea6b5] mb-1.5">
                Black
              </label>
              <input
                type="text"
                value={blackName}
                onChange={(e) => setBlackName(e.target.value)}
                maxLength={24}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4f3ef] dark:bg-[#1a1e26] border border-black/10 dark:border-white/10 text-sm font-medium text-[#1c1b18] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#81b64c]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartOfflineMatch}
            className="btn-chess-primary px-7 py-3 rounded-2xl text-sm sm:text-base font-display font-extrabold text-white inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap touch-manipulation"
          >
            <Play size={16} fill="currentColor" />
            Start Match
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-4 sm:p-6 shadow-xs space-y-4">
          {onlineError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{onlineError}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-xs text-[#646b78] dark:text-[#94a0b4]">
            <span>
              Playing as <strong className="font-display font-bold text-[#14161a] dark:text-[#f5f6f8]">{username}</strong>
            </span>
            <span>White &amp; Black assigned randomly</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="p-4 sm:p-5 rounded-2xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between gap-4">
              <div>
                <h4 className="font-display font-bold text-sm sm:text-base text-[#14161a] dark:text-white">
                  Create Private Room
                </h4>
                <p className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-0.5">
                  Share a code or invite link · Fair random sides
                </p>
              </div>
              <button
                type="button"
                disabled={onlineStatus === 'connecting'}
                onClick={() =>
                  connectAndSend({
                    type: 'room:create',
                    playerName: username,
                    mode: rulesMode,
                    timeControl,
                    loadout: whiteLoadout,
                  })
                }
                className="btn-chess-primary py-3 px-4 rounded-xl text-sm font-display font-extrabold text-white inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
              >
                <Globe size={15} />
                {onlineStatus === 'connecting' ? 'Connecting...' : 'Create Room'}
              </button>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between gap-4">
              <div>
                <h4 className="font-display font-bold text-sm sm:text-base text-[#14161a] dark:text-white">
                  Join with Code
                </h4>
                <p className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-0.5">
                  Enter your friend&apos;s 6-character room code
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().slice(0, 6))}
                  placeholder="K7M4P2"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.1] dark:border-white/[0.12] font-mono font-extrabold text-sm uppercase tracking-[0.2em] text-[#14161a] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#81b64c]"
                />
                <button
                  type="button"
                  disabled={joinCodeInput.trim().length < 4 || onlineStatus === 'connecting'}
                  onClick={() =>
                    connectAndSend({
                      type: 'room:join',
                      code: joinCodeInput.trim().toUpperCase(),
                      playerName: username,
                      loadout: whiteLoadout,
                    })
                  }
                  className="px-5 py-2.5 rounded-xl bg-[#14161a] dark:bg-white text-white dark:text-[#14161a] disabled:opacity-40 text-sm font-display font-extrabold cursor-pointer whitespace-nowrap touch-manipulation"
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
