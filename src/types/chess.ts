export type PieceColor = 'w' | 'b';

export type MoveClassificationKey =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export interface ClassificationConfigItem {
  key: MoveClassificationKey;
  label: string;
  symbol: string;
  color: string;
  textColor: string;
  description: string;
  /** Maximum centipawn loss / sensitivity reference (used for tiered classifications) */
  maxCpLoss?: number;
  enabled: boolean;
}

export type ClassificationConfigMap = Record<MoveClassificationKey, ClassificationConfigItem>;

export interface EngineLine {
  multipv: number;
  depth: number;
  /** Centipawns from White's perspective (null when mateIn is present) */
  scoreCp: number | null;
  /**
   * Mate distance from White's perspective:
   *  > 0: White mates in N moves
   *  < 0: Black mates in |N| moves
   *  null: No forced mate detected
   */
  mateIn: number | null;
  pvUci: string[];
  pvSan: string[];
}

export interface PositionEval {
  fen: string;
  depth: number;
  lines: EngineLine[];
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  /** Primary eval in centipawns from White's perspective (+/-10000 for mate) */
  scoreCp: number;
  /** Forced mate distance from White's perspective (+N = White mates, -N = Black mates, null = none) */
  mateIn: number | null;
  /** Explicit terminal position flags so checkmate/draw are never confused with mate-in-1 or 0cp */
  isTerminal?: boolean;
  checkmateWinner?: PieceColor | null;
}

export interface ReviewedMove {
  ply: number; // 1-based ply index
  moveNumber: number; // 1, 2, 3...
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
  evalBeforeCp: number;
  mateBefore: number | null;
  evalAfterCp: number;
  mateAfter: number | null;
  /** Terminal checkmate winner after the played move, if checkmate occurred */
  checkmateWinnerAfter?: PieceColor | null;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  bestLineSan: string[];
  secondBestEvalCp: number | null;
  secondBestMateIn?: number | null;
  /** Engine depth actually used for this move (may exceed base depth on critical positions) */
  analysisDepth?: number;
  cpLoss: number;
  winPercentBefore: number;
  winPercentAfter: number;
  winPercentDrop: number;
  classification: MoveClassificationKey;
  shortNote: string;
  openingName?: string;
  isCheck: boolean;
  isCheckmate: boolean;
  isCapture: boolean;
  isCastle: boolean;
  aiExplanation?: string;
}

export interface GameHeaders {
  white: string;
  black: string;
  whiteElo?: string;
  blackElo?: string;
  result: '1-0' | '0-1' | '1/2-1/2' | '*';
  date?: string;
  event?: string;
  eco?: string;
  opening?: string;
}

export interface AnalyzedGame {
  id: string;
  createdAt: number;
  /** Schema/algorithm version so older games are cleanly migrated and flagged for reanalysis */
  analysisVersion?: number;
  pgn: string;
  initialFen: string;
  headers: GameHeaders;
  playerColor: PieceColor | 'both';
  openingName: string;
  ecoCode: string;
  depth: number;
  moves: ReviewedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteCounts: Record<MoveClassificationKey, number>;
  blackCounts: Record<MoveClassificationKey, number>;
  aiGameSummary?: string;
}

export type BoardThemeId = 'sky' | 'green' | 'walnut' | 'slate';

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  light: string;
  dark: string;
  coordLight: string;
  coordDark: string;
  lastMoveLight: string;
  lastMoveDark: string;
  selected: string;
}

export type AppView = 'home' | 'play' | 'review' | 'analysis' | 'openings' | 'history' | 'stats';

export interface CoachMessage {
  id: string;
  role: 'coach' | 'user';
  content: string;
  timestamp: number;
}
