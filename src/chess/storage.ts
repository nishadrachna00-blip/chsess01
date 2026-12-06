import type { AnalyzedGame, BoardThemeId, ClassificationConfigMap, PieceColor } from '../types/chess';
import type {
  MatchClockState,
  MatchRulesMode,
  SpellGameState,
  TimeControlConfig,
} from './spellChess';
import { CLASSIFICATION_ORDER, DEFAULT_CLASSIFICATIONS } from './classifications';
import { reclassifyAnalyzedGame } from './gameReviewer';

const STORAGE_KEYS = {
  GAMES: 'knightsight_analyzed_games_v1',
  CLASSIFICATIONS: 'knightsight_classification_config_v1',
  BOARD_THEME: 'knightsight_board_theme_v1',
  UI_THEME: 'knightsight_ui_theme_v1',
  SOUND: 'knightsight_sound_enabled_v1',
  USERNAME: 'monarch_username_v1',
  RECENT_USERNAMES: 'monarch_recent_usernames_v1',
  PAUSED_OFFLINE: 'monarch_paused_offline_match_v1',
  PAUSED_ONLINE: 'monarch_paused_online_match_v1',
} as const;

export interface PausedOfflineMatch {
  savedAt: number;
  whiteName: string;
  blackName: string;
  rulesMode: MatchRulesMode;
  timeControl: TimeControlConfig | null;
  game: SpellGameState;
  clock: MatchClockState | null;
  history: Array<{ game: SpellGameState; clock: MatchClockState | null }>;
  autoFlipOffline: boolean;
}

export interface PausedOnlineMatch {
  code: string;
  playerToken: string;
  yourColor: PieceColor;
  mode: MatchRulesMode;
  whiteName: string;
  blackName: string;
  turn: PieceColor;
  moveCount: number;
  savedAt: number;
}

export function loadClassificationConfig(): ClassificationConfigMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CLASSIFICATIONS);
    if (!raw) return DEFAULT_CLASSIFICATIONS;
    const parsed = JSON.parse(raw) as Record<string, Partial<ClassificationConfigMap[keyof ClassificationConfigMap]>>;
    const merged: ClassificationConfigMap = { ...DEFAULT_CLASSIFICATIONS };
    for (const key of CLASSIFICATION_ORDER) {
      if (parsed[key]) {
        merged[key] = { ...DEFAULT_CLASSIFICATIONS[key], ...parsed[key], key };
      }
    }
    return merged;
  } catch {
    return DEFAULT_CLASSIFICATIONS;
  }
}

export function saveClassificationConfig(config: ClassificationConfigMap): void {
  try {
    // Only persist valid current keys (drops any removed legacy keys like 'forced')
    const clean = {} as ClassificationConfigMap;
    for (const key of CLASSIFICATION_ORDER) {
      clean[key] = config[key] ?? DEFAULT_CLASSIFICATIONS[key];
    }
    localStorage.setItem(STORAGE_KEYS.CLASSIFICATIONS, JSON.stringify(clean));
  } catch {
    // Ignore
  }
}

export function loadAnalyzedGames(): AnalyzedGame[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GAMES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const config = loadClassificationConfig();
    let needsSave = false;

    const migrated = (parsed as AnalyzedGame[]).map((game) => {
      const hasLegacyForced =
        'forced' in (game.whiteCounts as Record<string, unknown>) ||
        'forced' in (game.blackCounts as Record<string, unknown>) ||
        game.moves.some((m) => (m.classification as string) === 'forced') ||
        (game.analysisVersion ?? 1) < 2;

      if (hasLegacyForced) {
        needsSave = true;
        return reclassifyAnalyzedGame(game, config);
      }
      return game;
    });

    if (needsSave) {
      saveAnalyzedGames(migrated);
    }
    return migrated;
  } catch {
    return [];
  }
}

export function saveAnalyzedGames(games: AnalyzedGame[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.GAMES, JSON.stringify(games));
  } catch {
    try {
      const compact = games.slice(0, 40);
      localStorage.setItem(STORAGE_KEYS.GAMES, JSON.stringify(compact));
    } catch {
      // Ignore unrecoverable quota error
    }
  }
}

export function loadBoardTheme(): BoardThemeId {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BOARD_THEME);
    if (raw === 'sky' || raw === 'green' || raw === 'walnut' || raw === 'slate') {
      return raw;
    }
    return 'sky';
  } catch {
    return 'sky';
  }
}

export function saveBoardTheme(theme: BoardThemeId): void {
  try {
    localStorage.setItem(STORAGE_KEYS.BOARD_THEME, theme);
  } catch {
    // Ignore
  }
}

export function loadUiTheme(): 'dark' | 'light' {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.UI_THEME);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveUiTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(STORAGE_KEYS.UI_THEME, theme);
  } catch {
    // Ignore
  }
}

export function loadSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SOUND);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SOUND, String(enabled));
  } catch {
    // Ignore
  }
}

export function loadUsername(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERNAME);
    const trimmed = raw?.trim() ?? '';
    return trimmed.length >= 2 ? trimmed.slice(0, 24) : null;
  } catch {
    return null;
  }
}

export function loadRecentUsernames(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RECENT_USERNAMES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length >= 2)
      .map((item) => item.trim().slice(0, 24))
      .slice(0, 4);
  } catch {
    return [];
  }
}

export function saveUsername(name: string): string {
  const clean = name.trim().slice(0, 24);
  try {
    localStorage.setItem(STORAGE_KEYS.USERNAME, clean);
    const existing = loadRecentUsernames().filter(
      (u) => u.toLowerCase() !== clean.toLowerCase()
    );
    localStorage.setItem(
      STORAGE_KEYS.RECENT_USERNAMES,
      JSON.stringify([clean, ...existing].slice(0, 4))
    );
  } catch {
    // Ignore
  }
  return clean;
}

export function clearUsername(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.USERNAME);
  } catch {
    // Ignore
  }
}

export function loadPausedOfflineMatch(): PausedOfflineMatch | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PAUSED_OFFLINE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PausedOfflineMatch;
    if (!parsed?.game || parsed.game.status !== 'active') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePausedOfflineMatch(match: PausedOfflineMatch): void {
  try {
    // Cap stored undo snapshots so localStorage never overflows on long games
    const compact: PausedOfflineMatch = {
      ...match,
      history: match.history.slice(-25),
    };
    localStorage.setItem(STORAGE_KEYS.PAUSED_OFFLINE, JSON.stringify(compact));
  } catch {
    try {
      const minimal: PausedOfflineMatch = { ...match, history: match.history.slice(-5) };
      localStorage.setItem(STORAGE_KEYS.PAUSED_OFFLINE, JSON.stringify(minimal));
    } catch {
      // Ignore storage quota error
    }
  }
}

export function clearPausedOfflineMatch(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.PAUSED_OFFLINE);
  } catch {
    // Ignore
  }
}

export function loadPausedOnlineMatch(): PausedOnlineMatch | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PAUSED_ONLINE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PausedOnlineMatch;
    if (!parsed?.code || !parsed?.playerToken) return null;
    // Expire local resume pointer after 24 hours (matches server retention)
    if (Date.now() - (parsed.savedAt ?? 0) > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(STORAGE_KEYS.PAUSED_ONLINE);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePausedOnlineMatch(match: PausedOnlineMatch): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PAUSED_ONLINE, JSON.stringify(match));
  } catch {
    // Ignore
  }
}

export function clearPausedOnlineMatch(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.PAUSED_ONLINE);
  } catch {
    // Ignore
  }
}
