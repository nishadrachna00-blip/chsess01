import { Chess } from 'chess.js';
import type { PieceColor } from '../types/chess';

export type SpellPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface BoardCellPiece {
  type: SpellPieceType;
  color: PieceColor;
}

export type MatchRulesMode = 'classic' | 'spells';

export const MAX_SPELLS_PER_PLAYER = 3;
export const MAX_MANA = 8;
export const STARTING_MANA = 1;

export type SpellId =
  | 'queen_time'
  | 'parkour_mech'
  | 'slip'
  | 'house_recruit'
  | 'juke'
  | 'bis_hop'
  | 'shift'
  | 'shot_in_the_dark'
  | 'pounce_and_purr'
  | 'pengu_dive'
  | 'imposter'
  | 'power_infusion'
  | 'tactical_necessity'
  | 'plasma_beam'
  | 'chaos_summon'
  | 'pengu_blast'
  | 'transcendence';

export type SpellCategory = 'movement' | 'summon' | 'transform' | 'disruption' | 'ultimate';

export type SpellTargetingMode = 'piece-to-square' | 'single-square' | 'two-pieces';

export interface SpellDefinition {
  id: SpellId;
  name: string;
  manaCost: number;
  maxCasts: number;
  category: SpellCategory;
  targeting: SpellTargetingMode;
  shortEffect: string;
  description: string;
  step1Hint: string;
  step2Hint?: string;
}

export const ALL_SPELLS: SpellDefinition[] = [
  {
    id: 'slip',
    name: 'Slip',
    manaCost: 1,
    maxCasts: 6,
    category: 'movement',
    targeting: 'piece-to-square',
    shortEffect: 'Move 1 square diagonally + steal 1 Mana',
    description:
      'Move any friendly piece 1 square diagonally (to an empty square or to capture) and siphon 1 Mana from your opponent.',
    step1Hint: 'Select any friendly piece to slip diagonally',
    step2Hint: 'Select a highlighted diagonal square',
  },
  {
    id: 'tactical_necessity',
    name: 'Tactical Necessity',
    manaCost: 0,
    maxCasts: 4,
    category: 'movement',
    targeting: 'piece-to-square',
    shortEffect: '0 Mana: nudge a Pawn 1 square or swap with adjacent ally',
    description:
      'Costs 0 Mana. Nudge a friendly Pawn 1 square forward/sideways onto an empty square, or swap it with an orthogonally adjacent friendly non-King piece.',
    step1Hint: 'Select a friendly Pawn',
    step2Hint: 'Select an adjacent empty square or adjacent ally to swap',
  },
  {
    id: 'juke',
    name: 'Juke',
    manaCost: 2,
    maxCasts: 4,
    category: 'movement',
    targeting: 'piece-to-square',
    shortEffect: 'Leap up to 2 squares vertically + steal 1 Mana',
    description:
      'Leap any friendly piece 1 or 2 squares vertically along its file (jumping over blockers) and steal 1 Mana from your opponent.',
    step1Hint: 'Select a friendly piece to juke vertically',
    step2Hint: 'Select a highlighted square on the same file',
  },
  {
    id: 'shift',
    name: 'Shift',
    manaCost: 2,
    maxCasts: 6,
    category: 'movement',
    targeting: 'piece-to-square',
    shortEffect: 'Slide horizontally across the rank through pieces',
    description:
      'Shift any friendly piece horizontally to any empty or enemy square on the same rank, passing straight through blockers.',
    step1Hint: 'Select a friendly piece to shift horizontally',
    step2Hint: 'Select any highlighted square along the same rank',
  },
  {
    id: 'pengu_dive',
    name: 'Pengu Dive',
    manaCost: 2,
    maxCasts: 4,
    category: 'movement',
    targeting: 'piece-to-square',
    shortEffect: 'Leap a Pawn, Knight, or Bishop 2 squares in any direction',
    description:
      'Launch a friendly Pawn, Knight, or Bishop exactly 2 squares orthogonally or diagonally, leaping over blocking pieces (can capture).',
    step1Hint: 'Select a friendly Pawn, Knight, or Bishop',
    step2Hint: 'Select a highlighted landing square 2 steps away',
  },
  {
    id: 'bis_hop',
    name: 'Bis-Hop 2.0',
    manaCost: 3,
    maxCasts: 6,
    category: 'movement',
    targeting: 'piece-to-square',
    shortEffect: 'Bishop leaps over 1 blocking piece along a diagonal',
    description:
      'Empower a friendly Bishop to leap over a single blocking piece along any diagonal and land or capture beyond it.',
    step1Hint: 'Select a friendly Bishop',
    step2Hint: 'Select a highlighted diagonal destination',
  },
  {
    id: 'parkour_mech',
    name: 'Parkour Mech',
    manaCost: 3,
    maxCasts: 2,
    category: 'transform',
    targeting: 'single-square',
    shortEffect: 'Transform a friendly Pawn, Bishop, or Rook into a Knight',
    description:
      'Permanently convert one of your Pawns, Bishops, or Rooks into a Knight right on its current square.',
    step1Hint: 'Select a friendly Pawn, Bishop, or Rook to turn into a Knight',
  },
  {
    id: 'shot_in_the_dark',
    name: 'Shot in The Dark',
    manaCost: 3,
    maxCasts: 3,
    category: 'disruption',
    targeting: 'piece-to-square',
    shortEffect: 'Move a piece and cloak it from your opponent for 1 turn',
    description:
      'Move a friendly Pawn, Knight, Bishop, or Rook to a normal square and cloak it for 1 turn (hidden from opponent online and immune to enemy spells).',
    step1Hint: 'Select a friendly Pawn, Knight, Bishop, or Rook to move & cloak',
    step2Hint: 'Select its destination square',
  },
  {
    id: 'house_recruit',
    name: 'House Recruit',
    manaCost: 4,
    maxCasts: 2,
    category: 'summon',
    targeting: 'single-square',
    shortEffect: 'Summon a new friendly Pawn on ranks 3 to 6',
    description:
      'Deploy a brand-new friendly Pawn onto any empty square between ranks 3 and 6.',
    step1Hint: 'Select any empty square on ranks 3 through 6',
  },
  {
    id: 'pounce_and_purr',
    name: 'Pounce And Purr',
    manaCost: 4,
    maxCasts: 2,
    category: 'disruption',
    targeting: 'single-square',
    shortEffect: 'Stun an enemy piece (not King) for 1 turn',
    description:
      'Freeze any enemy non-King piece in place so it cannot move or capture on the opponent’s upcoming turn.',
    step1Hint: 'Select an enemy non-King piece to stun',
  },
  {
    id: 'imposter',
    name: 'Imposter',
    manaCost: 4,
    maxCasts: 3,
    category: 'disruption',
    targeting: 'two-pieces',
    shortEffect: 'Swap the positions of two friendly non-King pieces',
    description:
      'Instantly swap the squares of any two of your non-King pieces to spring surprise attacks or save a threatened piece.',
    step1Hint: 'Select the first friendly non-King piece',
    step2Hint: 'Select a second friendly non-King piece to swap with',
  },
  {
    id: 'pengu_blast',
    name: 'Pengu Blast',
    manaCost: 5,
    maxCasts: 2,
    category: 'disruption',
    targeting: 'single-square',
    shortEffect: '3x3 frost blast: clears enemy Pawns & stuns nearby foes',
    description:
      'Detonate a 3x3 icy shockwave on a target square: destroys enemy Pawns in the blast zone and stuns other enemy non-King pieces for 1 turn.',
    step1Hint: 'Select a blast center near enemy pieces',
  },
  {
    id: 'transcendence',
    name: 'Transcendence',
    manaCost: 5,
    maxCasts: 2,
    category: 'transform',
    targeting: 'single-square',
    shortEffect: 'Ascend an advanced Pawn, Knight, or Bishop into a Rook',
    description:
      'Permanently ascend a friendly Knight, Bishop, or advanced Pawn (ranks 4-7 for White, ranks 2-5 for Black) into a Rook.',
    step1Hint: 'Select an eligible friendly Pawn, Knight, or Bishop to ascend into a Rook',
  },
  {
    id: 'chaos_summon',
    name: 'Chaos Summon',
    manaCost: 6,
    maxCasts: 2,
    category: 'summon',
    targeting: 'single-square',
    shortEffect: 'Summon a Knight or Bishop on your half of the board',
    description:
      'Conjure a friendly minor piece (Knight or Bishop) onto any empty square on your half of the board (ranks 1-4 White, ranks 5-8 Black).',
    step1Hint: 'Select an empty square on your half of the board',
  },
  {
    id: 'queen_time',
    name: 'Queen Time',
    manaCost: 7,
    maxCasts: 1,
    category: 'ultimate',
    targeting: 'piece-to-square',
    shortEffect: 'Move a Knight, Bishop, or Rook like a Queen for 1 turn',
    description:
      'Temporarily grant Queen movement to any friendly Knight, Bishop, or Rook for a single devastating turn (can capture).',
    step1Hint: 'Select a friendly Knight, Bishop, or Rook',
    step2Hint: 'Select any Queen-line destination square',
  },
  {
    id: 'power_infusion',
    name: 'Power Infusion',
    manaCost: 8,
    maxCasts: 5,
    category: 'ultimate',
    targeting: 'piece-to-square',
    shortEffect: 'Move any non-King piece as Queen + Knight for 1 turn',
    description:
      'Infuse any friendly non-King piece with combined Queen and Knight movement for one turn, capable of capturing.',
    step1Hint: 'Select any friendly non-King piece',
    step2Hint: 'Select any Queen or Knight destination square',
  },
  {
    id: 'plasma_beam',
    name: 'Plasma Beam',
    manaCost: 8,
    maxCasts: 1,
    category: 'ultimate',
    targeting: 'piece-to-square',
    shortEffect: 'Fire a Rook beam up to 4 squares, destroying enemy pieces',
    description:
      'Select a friendly Rook and aim along its rank or file to unleash a 4-square plasma beam that vaporizes all enemy non-King pieces in its path.',
    step1Hint: 'Select a friendly Rook to fire the beam',
    step2Hint: 'Select a highlighted square to choose beam direction',
  },
];

export const SPELL_MAP: Record<SpellId, SpellDefinition> = Object.fromEntries(
  ALL_SPELLS.map((s) => [s.id, s])
) as Record<SpellId, SpellDefinition>;

export const DEFAULT_SPELL_LOADOUT: SpellId[] = ['slip', 'parkour_mech', 'queen_time'];

export interface MoveLogEntry {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  label: string;
  from?: string;
  to?: string;
  spellId?: SpellId;
  spellName?: string;
  detail?: string;
}

export interface SpellGameState {
  mode: MatchRulesMode;
  board: Record<string, BoardCellPiece>; // square (e.g. 'e4') -> piece
  turn: PieceColor;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassant: string | null;
  halfmoveClock: number;
  fullmoveNumber: number;
  mana: { w: number; b: number };
  loadout: { w: SpellId[]; b: SpellId[] };
  castsLeft: { w: Record<string, number>; b: Record<string, number> };
  /** Squares stunned during the *current* turn's player (cannot move this turn) */
  stunnedSquares: string[];
  /** Cloaked pieces: hidden from opponent until the cloaker's next turn starts */
  cloakedPieces: Array<{ square: string; owner: PieceColor }>;
  lastMove: { from: string; to: string } | null;
  moveLog: MoveLogEntry[];
  /** Standard PGN moves list (populated in classic mode for Game Review export) */
  classicSanHistory: string[];
  /** Classical FEN kept in sync in classic mode; display FEN in spell mode */
  fen: string;
  status: 'active' | 'checkmate' | 'kingslay' | 'stalemate' | 'draw' | 'resigned' | 'timeout';
  winner: PieceColor | null;
  winReason: string | null;
  chaosCounter: number;
}

export interface TimeControlConfig {
  /** Base time per player in milliseconds. 0 means unlimited (no clock). */
  baseMs: number;
  /** Increment added after each move/spell in milliseconds. */
  incrementMs: number;
}

export interface MatchClockState {
  wMs: number;
  bMs: number;
  activeTurn: PieceColor | null;
  lastUpdatedAt: number;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

export function sqToCoords(sq: string): { f: number; r: number } | null {
  if (sq.length !== 2) return null;
  const f = FILES.indexOf(sq[0]);
  const r = RANKS.indexOf(sq[1]);
  if (f < 0 || r < 0) return null;
  return { f, r };
}

export function coordsToSq(f: number, r: number): string | null {
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return `${FILES[f]}${RANKS[r]}`;
}

export function opponentOf(c: PieceColor): PieceColor {
  return c === 'w' ? 'b' : 'w';
}

export function boardFromChess(chess: Chess): Record<string, BoardCellPiece> {
  const out: Record<string, BoardCellPiece> = {};
  const grid = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = grid[r][c];
      if (cell) {
        out[cell.square] = { type: cell.type, color: cell.color };
      }
    }
  }
  return out;
}

export function boardToDisplayFen(
  board: Record<string, BoardCellPiece>,
  turn: PieceColor,
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean },
  enPassant: string | null,
  halfmoveClock: number,
  fullmoveNumber: number
): string {
  const rows: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let empty = 0;
    let rowStr = '';
    for (let f = 0; f < 8; f++) {
      const sq = `${FILES[f]}${RANKS[r]}`;
      const p = board[sq];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        rowStr += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }
  let castleStr = '';
  if (castling.wK) castleStr += 'K';
  if (castling.wQ) castleStr += 'Q';
  if (castling.bK) castleStr += 'k';
  if (castling.bQ) castleStr += 'q';
  if (!castleStr) castleStr = '-';
  return `${rows.join('/')} ${turn} ${castleStr} ${enPassant ?? '-'} ${halfmoveClock} ${fullmoveNumber}`;
}

export function sanitizeLoadout(ids: SpellId[]): SpellId[] {
  const unique: SpellId[] = [];
  for (const id of ids) {
    if (SPELL_MAP[id] && !unique.includes(id)) {
      unique.push(id);
    }
    if (unique.length >= MAX_SPELLS_PER_PLAYER) break;
  }
  return unique;
}

function buildCastsMap(ids: SpellId[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const id of ids) {
    const def = SPELL_MAP[id];
    if (def) map[id] = def.maxCasts;
  }
  return map;
}

export function createInitialGameState(
  mode: MatchRulesMode,
  whiteLoadout: SpellId[] = DEFAULT_SPELL_LOADOUT,
  blackLoadout: SpellId[] = DEFAULT_SPELL_LOADOUT
): SpellGameState {
  const chess = new Chess();
  const wLoad = mode === 'spells' ? sanitizeLoadout(whiteLoadout) : [];
  const bLoad = mode === 'spells' ? sanitizeLoadout(blackLoadout) : [];
  const board = boardFromChess(chess);
  return {
    mode,
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfmoveClock: 0,
    fullmoveNumber: 1,
    mana: {
      w: mode === 'spells' ? STARTING_MANA : 0,
      b: mode === 'spells' ? STARTING_MANA : 0,
    },
    loadout: { w: wLoad, b: bLoad },
    castsLeft: { w: buildCastsMap(wLoad), b: buildCastsMap(bLoad) },
    stunnedSquares: [],
    cloakedPieces: [],
    lastMove: null,
    moveLog: [],
    classicSanHistory: [],
    fen: chess.fen(),
    status: 'active',
    winner: null,
    winReason: null,
    chaosCounter: 0,
  };
}

export function isSquareAttacked(
  board: Record<string, BoardCellPiece>,
  targetSq: string,
  byColor: PieceColor
): boolean {
  const target = sqToCoords(targetSq);
  if (!target) return false;

  // Pawn attacks
  const pawnDir = byColor === 'w' ? -1 : 1; // square where attacking pawn would sit
  for (const df of [-1, 1]) {
    const sq = coordsToSq(target.f + df, target.r + pawnDir);
    if (sq && board[sq]?.color === byColor && board[sq]?.type === 'p') return true;
  }

  // Knight attacks
  const knightSteps = [
    [1, 2], [2, 1], [-1, 2], [-2, 1],
    [1, -2], [2, -1], [-1, -2], [-2, -1],
  ];
  for (const [df, dr] of knightSteps) {
    const sq = coordsToSq(target.f + df, target.r + dr);
    if (sq && board[sq]?.color === byColor && board[sq]?.type === 'n') return true;
  }

  // King attacks
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const sq = coordsToSq(target.f + df, target.r + dr);
      if (sq && board[sq]?.color === byColor && board[sq]?.type === 'k') return true;
    }
  }

  // Orthogonal rays (Rook / Queen)
  const ortho = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [df, dr] of ortho) {
    let f = target.f + df;
    let r = target.r + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const sq = `${FILES[f]}${RANKS[r]}`;
      const p = board[sq];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diag = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (const [df, dr] of diag) {
    let f = target.f + df;
    let r = target.r + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const sq = `${FILES[f]}${RANKS[r]}`;
      const p = board[sq];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }

  return false;
}

export function findKingSquare(board: Record<string, BoardCellPiece>, color: PieceColor): string | null {
  for (const [sq, piece] of Object.entries(board)) {
    if (piece.type === 'k' && piece.color === color) return sq;
  }
  return null;
}

export function isKingInCheck(board: Record<string, BoardCellPiece>, color: PieceColor): boolean {
  const kSq = findKingSquare(board, color);
  if (!kSq) return false;
  return isSquareAttacked(board, kSq, opponentOf(color));
}

function getPseudoMovesForPiece(
  board: Record<string, BoardCellPiece>,
  fromSq: string,
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean },
  enPassant: string | null
): Array<{ to: string; isCapture: boolean; isPromotion: boolean; isEnPassant?: boolean; isCastle?: 'k' | 'q' }> {
  const piece = board[fromSq];
  const origin = sqToCoords(fromSq);
  if (!piece || !origin) return [];
  const res: Array<{ to: string; isCapture: boolean; isPromotion: boolean; isEnPassant?: boolean; isCastle?: 'k' | 'q' }> = [];
  const { f, r } = origin;
  const enemy = opponentOf(piece.color);

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? 1 : -1;
    const startRank = piece.color === 'w' ? 1 : 6;
    const promoRank = piece.color === 'w' ? 7 : 0;

    const fwd1 = coordsToSq(f, r + dir);
    if (fwd1 && !board[fwd1]) {
      res.push({ to: fwd1, isCapture: false, isPromotion: r + dir === promoRank });
      if (r === startRank) {
        const fwd2 = coordsToSq(f, r + dir * 2);
        if (fwd2 && !board[fwd2]) {
          res.push({ to: fwd2, isCapture: false, isPromotion: false });
        }
      }
    }

    for (const df of [-1, 1]) {
      const capSq = coordsToSq(f + df, r + dir);
      if (!capSq) continue;
      if (board[capSq]?.color === enemy) {
        res.push({ to: capSq, isCapture: true, isPromotion: r + dir === promoRank });
      } else if (enPassant && capSq === enPassant) {
        res.push({ to: capSq, isCapture: true, isPromotion: false, isEnPassant: true });
      }
    }
    return res;
  }

  if (piece.type === 'n') {
    const steps = [
      [1, 2], [2, 1], [-1, 2], [-2, 1],
      [1, -2], [2, -1], [-1, -2], [-2, -1],
    ];
    for (const [df, dr] of steps) {
      const sq = coordsToSq(f + df, r + dr);
      if (!sq) continue;
      const occ = board[sq];
      if (!occ) res.push({ to: sq, isCapture: false, isPromotion: false });
      else if (occ.color === enemy) res.push({ to: sq, isCapture: true, isPromotion: false });
    }
    return res;
  }

  if (piece.type === 'k') {
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        const sq = coordsToSq(f + df, r + dr);
        if (!sq) continue;
        const occ = board[sq];
        if (!occ) res.push({ to: sq, isCapture: false, isPromotion: false });
        else if (occ.color === enemy) res.push({ to: sq, isCapture: true, isPromotion: false });
      }
    }
    // Castling
    if (piece.color === 'w' && fromSq === 'e1' && !isSquareAttacked(board, 'e1', 'b')) {
      if (
        castling.wK &&
        board['h1']?.type === 'r' &&
        board['h1']?.color === 'w' &&
        !board['f1'] &&
        !board['g1'] &&
        !isSquareAttacked(board, 'f1', 'b') &&
        !isSquareAttacked(board, 'g1', 'b')
      ) {
        res.push({ to: 'g1', isCapture: false, isPromotion: false, isCastle: 'k' });
      }
      if (
        castling.wQ &&
        board['a1']?.type === 'r' &&
        board['a1']?.color === 'w' &&
        !board['d1'] &&
        !board['c1'] &&
        !board['b1'] &&
        !isSquareAttacked(board, 'd1', 'b') &&
        !isSquareAttacked(board, 'c1', 'b')
      ) {
        res.push({ to: 'c1', isCapture: false, isPromotion: false, isCastle: 'q' });
      }
    }
    if (piece.color === 'b' && fromSq === 'e8' && !isSquareAttacked(board, 'e8', 'w')) {
      if (
        castling.bK &&
        board['h8']?.type === 'r' &&
        board['h8']?.color === 'b' &&
        !board['f8'] &&
        !board['g8'] &&
        !isSquareAttacked(board, 'f8', 'w') &&
        !isSquareAttacked(board, 'g8', 'w')
      ) {
        res.push({ to: 'g8', isCapture: false, isPromotion: false, isCastle: 'k' });
      }
      if (
        castling.bQ &&
        board['a8']?.type === 'r' &&
        board['a8']?.color === 'b' &&
        !board['d8'] &&
        !board['c8'] &&
        !board['b8'] &&
        !isSquareAttacked(board, 'd8', 'w') &&
        !isSquareAttacked(board, 'c8', 'w')
      ) {
        res.push({ to: 'c8', isCapture: false, isPromotion: false, isCastle: 'q' });
      }
    }
    return res;
  }

  const dirs: number[][] = [];
  if (piece.type === 'b' || piece.type === 'q') {
    dirs.push([1, 1], [-1, 1], [1, -1], [-1, -1]);
  }
  if (piece.type === 'r' || piece.type === 'q') {
    dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
  }

  for (const [df, dr] of dirs) {
    let nf = f + df;
    let nr = r + dr;
    while (nf >= 0 && nf <= 7 && nr >= 0 && nr <= 7) {
      const sq = `${FILES[nf]}${RANKS[nr]}`;
      const occ = board[sq];
      if (!occ) {
        res.push({ to: sq, isCapture: false, isPromotion: false });
      } else {
        if (occ.color === enemy) {
          res.push({ to: sq, isCapture: true, isPromotion: false });
        }
        break;
      }
      nf += df;
      nr += dr;
    }
  }
  return res;
}

function simulateBoardMove(
  board: Record<string, BoardCellPiece>,
  from: string,
  to: string,
  opts?: { isEnPassant?: boolean; isCastle?: 'k' | 'q'; promotion?: SpellPieceType }
): Record<string, BoardCellPiece> {
  const next = { ...board };
  const moving = next[from];
  if (!moving) return next;
  delete next[from];

  if (opts?.isEnPassant) {
    const capSq = `${to[0]}${from[1]}`;
    delete next[capSq];
  }
  if (opts?.isCastle === 'k') {
    const rank = moving.color === 'w' ? '1' : '8';
    const rook = next[`h${rank}`];
    if (rook) {
      delete next[`h${rank}`];
      next[`f${rank}`] = rook;
    }
  } else if (opts?.isCastle === 'q') {
    const rank = moving.color === 'w' ? '1' : '8';
    const rook = next[`a${rank}`];
    if (rook) {
      delete next[`a${rank}`];
      next[`d${rank}`] = rook;
    }
  }

  next[to] = opts?.promotion ? { type: opts.promotion, color: moving.color } : moving;
  return next;
}

export function getLegalStandardMoves(
  state: SpellGameState,
  fromSq: string
): Array<{ to: string; isCapture: boolean; isPromotion: boolean }> {
  if (state.status !== 'active') return [];

  if (state.mode === 'classic') {
    try {
      const chess = new Chess(state.fen);
      const moves = chess.moves({ square: fromSq as Parameters<Chess['moves']>[0]['square'], verbose: true });
      const seen = new Map<string, { to: string; isCapture: boolean; isPromotion: boolean }>();
      for (const m of moves) {
        const prev = seen.get(m.to);
        seen.set(m.to, {
          to: m.to,
          isCapture: Boolean(m.captured) || m.flags.includes('e') || Boolean(prev?.isCapture),
          isPromotion: Boolean(m.promotion) || Boolean(prev?.isPromotion),
        });
      }
      return Array.from(seen.values());
    } catch {
      return [];
    }
  }

  // Spell Mode legal standard moves
  const piece = state.board[fromSq];
  if (!piece || piece.color !== state.turn) return [];
  if (state.stunnedSquares.includes(fromSq)) return [];

  const pseudo = getPseudoMovesForPiece(state.board, fromSq, state.castling, state.enPassant);
  const legal: Array<{ to: string; isCapture: boolean; isPromotion: boolean }> = [];
  for (const m of pseudo) {
    // Always allow direct capture of enemy King (Kingslay)
    if (state.board[m.to]?.type === 'k' && state.board[m.to]?.color === opponentOf(state.turn)) {
      legal.push({ to: m.to, isCapture: true, isPromotion: m.isPromotion });
      continue;
    }
    const sim = simulateBoardMove(state.board, fromSq, m.to, {
      isEnPassant: m.isEnPassant,
      isCastle: m.isCastle,
      promotion: m.isPromotion ? 'q' : undefined,
    });
    if (!isKingInCheck(sim, state.turn)) {
      legal.push({ to: m.to, isCapture: m.isCapture, isPromotion: m.isPromotion });
    }
  }
  return legal;
}

function hasAnyStandardMove(state: SpellGameState): boolean {
  for (const [sq, p] of Object.entries(state.board)) {
    if (p.color === state.turn && getLegalStandardMoves(state, sq).length > 0) {
      return true;
    }
  }
  return false;
}

function hasAnyCastableSpell(state: SpellGameState, color: PieceColor): boolean {
  if (state.mode !== 'spells') return false;
  for (const id of state.loadout[color]) {
    if (canCastSpell(state, id, color)) return true;
  }
  return false;
}

function updateCastlingRights(
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean },
  board: Record<string, BoardCellPiece>,
  touchedSquares: string[]
) {
  const next = { ...castling };
  for (const sq of touchedSquares) {
    if (sq === 'e1') {
      next.wK = false;
      next.wQ = false;
    }
    if (sq === 'h1') next.wK = false;
    if (sq === 'a1') next.wQ = false;
    if (sq === 'e8') {
      next.bK = false;
      next.bQ = false;
    }
    if (sq === 'h8') next.bK = false;
    if (sq === 'a8') next.bQ = false;
  }
  if (board['e1']?.type !== 'k' || board['e1']?.color !== 'w') {
    next.wK = false;
    next.wQ = false;
  }
  if (board['e8']?.type !== 'k' || board['e8']?.color !== 'b') {
    next.bK = false;
    next.bQ = false;
  }
  if (board['h1']?.type !== 'r' || board['h1']?.color !== 'w') next.wK = false;
  if (board['a1']?.type !== 'r' || board['a1']?.color !== 'w') next.wQ = false;
  if (board['h8']?.type !== 'r' || board['h8']?.color !== 'b') next.bK = false;
  if (board['a8']?.type !== 'r' || board['a8']?.color !== 'b') next.bQ = false;
  return next;
}

function formatSimpleMoveLabel(
  piece: BoardCellPiece,
  from: string,
  to: string,
  isCapture: boolean,
  isCastle?: 'k' | 'q',
  promotion?: SpellPieceType,
  isCheck?: boolean
): string {
  if (isCastle === 'k') return isCheck ? 'O-O+' : 'O-O';
  if (isCastle === 'q') return isCheck ? 'O-O-O+' : 'O-O-O';
  const pieceLetter = piece.type === 'p' ? (isCapture ? from[0] : '') : piece.type.toUpperCase();
  const cap = isCapture ? 'x' : '';
  const promo = promotion ? `=${promotion.toUpperCase()}` : '';
  const chk = isCheck ? '+' : '';
  return `${pieceLetter}${cap}${to}${promo}${chk}`;
}

function finalizeSpellTurnOutcome(next: SpellGameState, actor: PieceColor): SpellGameState {
  const defender = opponentOf(actor);
  const defenderKing = findKingSquare(next.board, defender);
  if (!defenderKing) {
    return {
      ...next,
      status: 'kingslay',
      winner: actor,
      winReason: `${actor === 'w' ? 'White' : 'Black'} captured the King (Kingslay)!`,
    };
  }
  const actorKing = findKingSquare(next.board, actor);
  if (!actorKing) {
    return {
      ...next,
      status: 'kingslay',
      winner: defender,
      winReason: `${defender === 'w' ? 'White' : 'Black'} wins by Kingslay!`,
    };
  }

  const anyMove = hasAnyStandardMove(next);
  const anySpell = hasAnyCastableSpell(next, defender);
  if (!anyMove && !anySpell) {
    if (isKingInCheck(next.board, defender)) {
      return {
        ...next,
        status: 'checkmate',
        winner: actor,
        winReason: `Checkmate! ${actor === 'w' ? 'White' : 'Black'} wins.`,
      };
    }
    return {
      ...next,
      status: 'stalemate',
      winner: null,
      winReason: 'Stalemate — game drawn.',
    };
  }
  return next;
}

export function applyStandardMove(
  state: SpellGameState,
  from: string,
  to: string,
  promotion: 'q' | 'r' | 'b' | 'n' = 'q'
): { state: SpellGameState; isCapture: boolean; isCastle: boolean; isCheck: boolean } | null {
  if (state.status !== 'active') return null;

  if (state.mode === 'classic') {
    try {
      const chess = new Chess(state.fen);
      const move = chess.move({ from, to, promotion });
      if (!move) return null;

      const nextBoard = boardFromChess(chess);
      const isCapture = Boolean(move.captured);
      const isCastle = move.flags.includes('k') || move.flags.includes('q');
      const isCheck = chess.inCheck();

      let status: SpellGameState['status'] = 'active';
      let winner: PieceColor | null = null;
      let winReason: string | null = null;
      if (chess.isCheckmate()) {
        status = 'checkmate';
        winner = move.color;
        winReason = `Checkmate! ${move.color === 'w' ? 'White' : 'Black'} wins.`;
      } else if (chess.isStalemate()) {
        status = 'stalemate';
        winReason = 'Draw by stalemate.';
      } else if (chess.isDraw()) {
        status = 'draw';
        winReason = chess.isInsufficientMaterial()
          ? 'Draw by insufficient material.'
          : chess.isThreefoldRepetition()
            ? 'Draw by threefold repetition.'
            : 'Draw by 50-move rule.';
      }

      const ply = state.moveLog.length + 1;
      const nextState: SpellGameState = {
        ...state,
        board: nextBoard,
        turn: chess.turn(),
        fen: chess.fen(),
        lastMove: { from: move.from, to: move.to },
        moveLog: [
          ...state.moveLog,
          {
            ply,
            moveNumber: Math.floor((ply - 1) / 2) + 1,
            color: move.color,
            label: move.san,
            from: move.from,
            to: move.to,
          },
        ],
        classicSanHistory: [...state.classicSanHistory, move.san],
        status,
        winner,
        winReason,
      };
      return { state: nextState, isCapture, isCastle, isCheck };
    } catch {
      return null;
    }
  }

  // Spell Mode standard move
  const piece = state.board[from];
  if (!piece || piece.color !== state.turn) return null;
  if (state.stunnedSquares.includes(from)) return null;

  const pseudo = getPseudoMovesForPiece(state.board, from, state.castling, state.enPassant);
  const matched = pseudo.find((m) => m.to === to);
  if (!matched) return null;

  const isKingslay =
    state.board[to]?.type === 'k' && state.board[to]?.color === opponentOf(state.turn);

  const nextBoard = simulateBoardMove(state.board, from, to, {
    isEnPassant: matched.isEnPassant,
    isCastle: matched.isCastle,
    promotion: matched.isPromotion ? promotion : undefined,
  });

  if (!isKingslay && isKingInCheck(nextBoard, state.turn)) {
    return null;
  }

  const actor = state.turn;
  const nextTurn = opponentOf(actor);
  const nextCastling = updateCastlingRights(state.castling, nextBoard, [from, to]);

  let nextEp: string | null = null;
  if (piece.type === 'p') {
    const fCoord = sqToCoords(from)!;
    const tCoord = sqToCoords(to)!;
    if (Math.abs(tCoord.r - fCoord.r) === 2) {
      nextEp = coordsToSq(fCoord.f, (fCoord.r + tCoord.r) / 2);
    }
  }

  const isCheck = !isKingslay && isKingInCheck(nextBoard, nextTurn);
  const label = formatSimpleMoveLabel(
    piece,
    from,
    to,
    matched.isCapture,
    matched.isCastle,
    matched.isPromotion ? promotion : undefined,
    isCheck
  );

  const nextHalfmove = piece.type === 'p' || matched.isCapture ? 0 : state.halfmoveClock + 1;
  const nextFullmove = actor === 'b' ? state.fullmoveNumber + 1 : state.fullmoveNumber;

  // Normal move grants +1 Mana (up to MAX_MANA)
  const nextMana = {
    ...state.mana,
    [actor]: Math.min(MAX_MANA, state.mana[actor] + 1),
  };

  // Clear cloaks owned by the next player (their cloak lasted 1 full enemy turn) and any captured cloaked piece
  const nextCloaked = state.cloakedPieces.filter(
    (c) => c.owner !== nextTurn && c.square !== to && nextBoard[c.square]?.color === c.owner
  );

  const ply = state.moveLog.length + 1;
  const nextFen = boardToDisplayFen(
    nextBoard,
    nextTurn,
    nextCastling,
    nextEp,
    nextHalfmove,
    nextFullmove
  );

  const draft: SpellGameState = {
    ...state,
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEp,
    halfmoveClock: nextHalfmove,
    fullmoveNumber: nextFullmove,
    mana: nextMana,
    stunnedSquares: [], // Previous stuns expire after the stunned player's turn ends
    cloakedPieces: nextCloaked,
    lastMove: { from, to },
    moveLog: [
      ...state.moveLog,
      {
        ply,
        moveNumber: Math.floor((ply - 1) / 2) + 1,
        color: actor,
        label,
        from,
        to,
      },
    ],
    fen: nextFen,
  };

  return {
    state: finalizeSpellTurnOutcome(draft, actor),
    isCapture: matched.isCapture,
    isCastle: Boolean(matched.isCastle),
    isCheck,
  };
}

// =============================================================================
// SPELL TARGETING & EXECUTION FOR ALL 17 ANICHESS SPELLS
// =============================================================================

function getQueenRaySquares(
  board: Record<string, BoardCellPiece>,
  fromSq: string,
  color: PieceColor
): string[] {
  const origin = sqToCoords(fromSq);
  if (!origin) return [];
  const out: string[] = [];
  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [-1, 1], [1, -1], [-1, -1],
  ];
  for (const [df, dr] of dirs) {
    let f = origin.f + df;
    let r = origin.r + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const sq = `${FILES[f]}${RANKS[r]}`;
      const occ = board[sq];
      if (!occ) {
        out.push(sq);
      } else {
        if (occ.color !== color) out.push(sq);
        break;
      }
      f += df;
      r += dr;
    }
  }
  return out;
}

function getKnightSquares(
  board: Record<string, BoardCellPiece>,
  fromSq: string,
  color: PieceColor
): string[] {
  const origin = sqToCoords(fromSq);
  if (!origin) return [];
  const out: string[] = [];
  const steps = [
    [1, 2], [2, 1], [-1, 2], [-2, 1],
    [1, -2], [2, -1], [-1, -2], [-2, -1],
  ];
  for (const [df, dr] of steps) {
    const sq = coordsToSq(origin.f + df, origin.r + dr);
    if (!sq) continue;
    if (!board[sq] || board[sq].color !== color) out.push(sq);
  }
  return out;
}

function isCloakedFrom(state: SpellGameState, sq: string, viewer: PieceColor): boolean {
  return state.cloakedPieces.some((c) => c.square === sq && c.owner !== viewer);
}

export function getSpellStep2Targets(
  state: SpellGameState,
  spellId: SpellId,
  sourceSq: string,
  actor: PieceColor = state.turn
): string[] {
  const piece = state.board[sourceSq];
  const origin = sqToCoords(sourceSq);
  if (!piece || piece.color !== actor || !origin) return [];
  if (state.stunnedSquares.includes(sourceSq)) return [];
  const enemy = opponentOf(actor);

  switch (spellId) {
    case 'slip': {
      const out: string[] = [];
      for (const [df, dr] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const sq = coordsToSq(origin.f + df, origin.r + dr);
        if (!sq) continue;
        if (!state.board[sq] || state.board[sq].color === enemy) out.push(sq);
      }
      return out;
    }

    case 'tactical_necessity': {
      if (piece.type !== 'p') return [];
      const out: string[] = [];
      const fwd = actor === 'w' ? 1 : -1;
      // Move 1 square forward, left, or right onto empty square
      for (const [df, dr] of [[0, fwd], [-1, 0], [1, 0]]) {
        const sq = coordsToSq(origin.f + df, origin.r + dr);
        if (sq && !state.board[sq]) out.push(sq);
      }
      // Or swap with orthogonally adjacent friendly non-King piece
      for (const [df, dr] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
        const sq = coordsToSq(origin.f + df, origin.r + dr);
        if (sq && state.board[sq]?.color === actor && state.board[sq]?.type !== 'k') {
          out.push(sq);
        }
      }
      return out;
    }

    case 'juke': {
      const out: string[] = [];
      for (const dr of [-2, -1, 1, 2]) {
        const sq = coordsToSq(origin.f, origin.r + dr);
        if (!sq) continue;
        if (!state.board[sq] || state.board[sq].color === enemy) out.push(sq);
      }
      return out;
    }

    case 'shift': {
      const out: string[] = [];
      for (let f = 0; f < 8; f++) {
        if (f === origin.f) continue;
        const sq = coordsToSq(f, origin.r)!;
        if (!state.board[sq] || state.board[sq].color === enemy) out.push(sq);
      }
      return out;
    }

    case 'pengu_dive': {
      if (piece.type !== 'p' && piece.type !== 'n' && piece.type !== 'b') return [];
      const out: string[] = [];
      const offsets = [
        [0, 2], [0, -2], [2, 0], [-2, 0],
        [2, 2], [-2, 2], [2, -2], [-2, -2],
      ];
      for (const [df, dr] of offsets) {
        const sq = coordsToSq(origin.f + df, origin.r + dr);
        if (!sq) continue;
        if (!state.board[sq] || state.board[sq].color === enemy) out.push(sq);
      }
      return out;
    }

    case 'bis_hop': {
      if (piece.type !== 'b') return [];
      const out: string[] = [];
      for (const [df, dr] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        let f = origin.f + df;
        let r = origin.r + dr;
        let jumped = 0;
        while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
          const sq = `${FILES[f]}${RANKS[r]}`;
          const occ = state.board[sq];
          if (!occ) {
            out.push(sq);
          } else {
            if (occ.color === enemy) out.push(sq);
            jumped++;
            if (jumped > 1) break;
          }
          f += df;
          r += dr;
        }
      }
      return out;
    }

    case 'shot_in_the_dark': {
      if (piece.type === 'k' || piece.type === 'q') return [];
      return getPseudoMovesForPiece(state.board, sourceSq, state.castling, state.enPassant).map(
        (m) => m.to
      );
    }

    case 'imposter': {
      if (piece.type === 'k') return [];
      return Object.entries(state.board)
        .filter(([sq, p]) => sq !== sourceSq && p.color === actor && p.type !== 'k')
        .map(([sq]) => sq);
    }

    case 'queen_time': {
      if (piece.type !== 'n' && piece.type !== 'b' && piece.type !== 'r') return [];
      return getQueenRaySquares(state.board, sourceSq, actor);
    }

    case 'power_infusion': {
      if (piece.type === 'k') return [];
      const set = new Set<string>([
        ...getQueenRaySquares(state.board, sourceSq, actor),
        ...getKnightSquares(state.board, sourceSq, actor),
      ]);
      return Array.from(set);
    }

    case 'plasma_beam': {
      if (piece.type !== 'r') return [];
      const out: string[] = [];
      for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let hasEnemyTarget = false;
        const raySquares: string[] = [];
        for (let step = 1; step <= 4; step++) {
          const sq = coordsToSq(origin.f + df * step, origin.r + dr * step);
          if (!sq) break;
          raySquares.push(sq);
          const occ = state.board[sq];
          if (occ && occ.color === enemy && occ.type !== 'k' && !isCloakedFrom(state, sq, actor)) {
            hasEnemyTarget = true;
          }
        }
        if (hasEnemyTarget) {
          out.push(...raySquares);
        }
      }
      return out;
    }

    default:
      return [];
  }
}

export function getSpellStep1Targets(
  state: SpellGameState,
  spellId: SpellId,
  actor: PieceColor = state.turn
): string[] {
  const enemy = opponentOf(actor);

  switch (spellId) {
    case 'parkour_mech':
      return Object.entries(state.board)
        .filter(
          ([sq, p]) =>
            p.color === actor &&
            (p.type === 'p' || p.type === 'b' || p.type === 'r') &&
            !state.stunnedSquares.includes(sq)
        )
        .map(([sq]) => sq);

    case 'house_recruit': {
      const out: string[] = [];
      for (let r = 2; r <= 5; r++) {
        // ranks 3..6 (0-indexed 2..5)
        for (let f = 0; f < 8; f++) {
          const sq = `${FILES[f]}${RANKS[r]}`;
          if (!state.board[sq]) out.push(sq);
        }
      }
      return out;
    }

    case 'pounce_and_purr':
      return Object.entries(state.board)
        .filter(
          ([sq, p]) =>
            p.color === enemy && p.type !== 'k' && !isCloakedFrom(state, sq, actor)
        )
        .map(([sq]) => sq);

    case 'pengu_blast': {
      const out: string[] = [];
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          let hitsEnemy = false;
          for (let dr = -1; dr <= 1 && !hitsEnemy; dr++) {
            for (let df = -1; df <= 1; df++) {
              const adj = coordsToSq(f + df, r + dr);
              if (
                adj &&
                state.board[adj]?.color === enemy &&
                state.board[adj]?.type !== 'k' &&
                !isCloakedFrom(state, adj, actor)
              ) {
                hitsEnemy = true;
                break;
              }
            }
          }
          if (hitsEnemy) out.push(`${FILES[f]}${RANKS[r]}`);
        }
      }
      return out;
    }

    case 'transcendence':
      return Object.entries(state.board)
        .filter(([sq, p]) => {
          if (p.color !== actor || state.stunnedSquares.includes(sq)) return false;
          if (p.type === 'n' || p.type === 'b') return true;
          if (p.type === 'p') {
            const rankNum = Number(sq[1]);
            return actor === 'w' ? rankNum >= 4 && rankNum <= 7 : rankNum >= 2 && rankNum <= 5;
          }
          return false;
        })
        .map(([sq]) => sq);

    case 'chaos_summon': {
      const out: string[] = [];
      const minR = actor === 'w' ? 0 : 4;
      const maxR = actor === 'w' ? 3 : 7;
      for (let r = minR; r <= maxR; r++) {
        for (let f = 0; f < 8; f++) {
          const sq = `${FILES[f]}${RANKS[r]}`;
          if (!state.board[sq]) out.push(sq);
        }
      }
      return out;
    }

    default: {
      // Two-step spells: any friendly square that has >= 1 valid step-2 target
      const out: string[] = [];
      for (const [sq, p] of Object.entries(state.board)) {
        if (p.color === actor && getSpellStep2Targets(state, spellId, sq, actor).length > 0) {
          out.push(sq);
        }
      }
      return out;
    }
  }
}

export function canCastSpell(
  state: SpellGameState,
  spellId: SpellId,
  actor: PieceColor = state.turn
): boolean {
  if (state.mode !== 'spells' || state.status !== 'active') return false;
  if (state.turn !== actor) return false;
  const def = SPELL_MAP[spellId];
  if (!def) return false;
  if (!state.loadout[actor].includes(spellId)) return false;
  if ((state.castsLeft[actor][spellId] ?? 0) <= 0) return false;
  if (state.mana[actor] < def.manaCost) return false;
  return getSpellStep1Targets(state, spellId, actor).length > 0;
}

export function applySpellCast(
  state: SpellGameState,
  spellId: SpellId,
  sq1: string,
  sq2?: string
): { state: SpellGameState; isCapture: boolean; isCheck: boolean } | null {
  const actor = state.turn;
  const enemy = opponentOf(actor);
  if (!canCastSpell(state, spellId, actor)) return null;

  const def = SPELL_MAP[spellId];
  const validStep1 = getSpellStep1Targets(state, spellId, actor);
  if (!validStep1.includes(sq1)) return null;

  if (def.targeting !== 'single-square') {
    if (!sq2) return null;
    const validStep2 = getSpellStep2Targets(state, spellId, sq1, actor);
    if (!validStep2.includes(sq2)) return null;
  }

  const nextBoard = { ...state.board };
  const nextMana = {
    w: state.mana.w,
    b: state.mana.b,
  };
  nextMana[actor] = Math.max(0, nextMana[actor] - def.manaCost);

  let nextStunned: string[] = [];
  let nextCloaked = state.cloakedPieces.filter((c) => c.owner !== enemy);
  let nextChaosCounter = state.chaosCounter;
  let isCapture = false;
  let lastMove: { from: string; to: string } = { from: sq1, to: sq2 ?? sq1 };
  let detail = '';

  const maybePromotePawn = (p: BoardCellPiece, destSq: string): BoardCellPiece => {
    if (p.type === 'p') {
      if ((p.color === 'w' && destSq[1] === '8') || (p.color === 'b' && destSq[1] === '1')) {
        return { type: 'q', color: p.color };
      }
    }
    return p;
  };

  switch (spellId) {
    case 'slip':
    case 'juke': {
      const moving = nextBoard[sq1];
      if (!moving || !sq2) return null;
      isCapture = Boolean(nextBoard[sq2]);
      delete nextBoard[sq1];
      nextBoard[sq2] = maybePromotePawn(moving, sq2);
      // Steal 1 Mana from opponent
      if (nextMana[enemy] > 0) {
        nextMana[enemy] -= 1;
        nextMana[actor] = Math.min(MAX_MANA, nextMana[actor] + 1);
        detail = `${sq1}→${sq2} (+1 stolen Mana)`;
      } else {
        detail = `${sq1}→${sq2}`;
      }
      break;
    }

    case 'tactical_necessity': {
      const pawn = nextBoard[sq1];
      if (!pawn || !sq2) return null;
      const targetPiece = nextBoard[sq2];
      if (targetPiece && targetPiece.color === actor) {
        nextBoard[sq1] = targetPiece;
        nextBoard[sq2] = maybePromotePawn(pawn, sq2);
        detail = `Swapped ${sq1} ⇄ ${sq2}`;
      } else {
        delete nextBoard[sq1];
        nextBoard[sq2] = maybePromotePawn(pawn, sq2);
        detail = `Pawn nudged ${sq1}→${sq2}`;
      }
      break;
    }

    case 'shift':
    case 'pengu_dive':
    case 'bis_hop':
    case 'queen_time':
    case 'power_infusion': {
      const moving = nextBoard[sq1];
      if (!moving || !sq2) return null;
      isCapture = Boolean(nextBoard[sq2]);
      delete nextBoard[sq1];
      nextBoard[sq2] = maybePromotePawn(moving, sq2);
      detail = `${sq1}→${sq2}`;
      break;
    }

    case 'shot_in_the_dark': {
      const moving = nextBoard[sq1];
      if (!moving || !sq2) return null;
      isCapture = Boolean(nextBoard[sq2]);
      delete nextBoard[sq1];
      nextBoard[sq2] = maybePromotePawn(moving, sq2);
      nextCloaked = [...nextCloaked.filter((c) => c.square !== sq1 && c.square !== sq2), { square: sq2, owner: actor }];
      detail = `Cloaked move`;
      break;
    }

    case 'parkour_mech': {
      const target = nextBoard[sq1];
      if (!target) return null;
      nextBoard[sq1] = { type: 'n', color: actor };
      detail = `${sq1} transformed into Knight`;
      break;
    }

    case 'house_recruit': {
      nextBoard[sq1] = { type: 'p', color: actor };
      detail = `Recruited Pawn on ${sq1}`;
      break;
    }

    case 'pounce_and_purr': {
      nextStunned = [sq1];
      detail = `Stunned enemy on ${sq1}`;
      break;
    }

    case 'imposter': {
      if (!sq2 || !nextBoard[sq1] || !nextBoard[sq2]) return null;
      const a = nextBoard[sq1];
      const b = nextBoard[sq2];
      nextBoard[sq1] = maybePromotePawn(b, sq1);
      nextBoard[sq2] = maybePromotePawn(a, sq2);
      detail = `Swapped ${sq1} ⇄ ${sq2}`;
      break;
    }

    case 'pengu_blast': {
      const c = sqToCoords(sq1)!;
      let cleared = 0;
      let stunned = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let df = -1; df <= 1; df++) {
          const adj = coordsToSq(c.f + df, c.r + dr);
          if (!adj) continue;
          const occ = nextBoard[adj];
          if (occ && occ.color === enemy && occ.type !== 'k' && !isCloakedFrom(state, adj, actor)) {
            if (occ.type === 'p') {
              delete nextBoard[adj];
              cleared++;
              isCapture = true;
            } else {
              nextStunned.push(adj);
              stunned++;
            }
          }
        }
      }
      detail = `Blast @ ${sq1} (${cleared} pawn${cleared === 1 ? '' : 's'} cleared, ${stunned} stunned)`;
      break;
    }

    case 'transcendence': {
      if (!nextBoard[sq1]) return null;
      nextBoard[sq1] = { type: 'r', color: actor };
      detail = `${sq1} ascended to Rook`;
      break;
    }

    case 'chaos_summon': {
      const summonedType: SpellPieceType = nextChaosCounter % 2 === 0 ? 'n' : 'b';
      nextChaosCounter += 1;
      nextBoard[sq1] = { type: summonedType, color: actor };
      detail = `Summoned ${summonedType === 'n' ? 'Knight' : 'Bishop'} on ${sq1}`;
      break;
    }

    case 'plasma_beam': {
      if (!sq2) return null;
      const origin = sqToCoords(sq1)!;
      const aim = sqToCoords(sq2)!;
      const df = Math.sign(aim.f - origin.f);
      const dr = Math.sign(aim.r - origin.r);
      let destroyed = 0;
      let endSq = sq2;
      for (let step = 1; step <= 4; step++) {
        const sq = coordsToSq(origin.f + df * step, origin.r + dr * step);
        if (!sq) break;
        endSq = sq;
        const occ = nextBoard[sq];
        if (occ && occ.color === enemy && occ.type !== 'k' && !isCloakedFrom(state, sq, actor)) {
          delete nextBoard[sq];
          destroyed++;
          isCapture = true;
        }
      }
      lastMove = { from: sq1, to: endSq };
      detail = `Beam from ${sq1} vaporized ${destroyed} piece${destroyed === 1 ? '' : 's'}`;
      break;
    }
  }

  // Filter cloaked pieces that were captured/removed
  nextCloaked = nextCloaked.filter((c) => nextBoard[c.square]?.color === c.owner);

  const nextCastsLeft = {
    w: { ...state.castsLeft.w },
    b: { ...state.castsLeft.b },
  };
  nextCastsLeft[actor][spellId] = Math.max(0, (nextCastsLeft[actor][spellId] ?? 1) - 1);

  const nextCastling = updateCastlingRights(
    state.castling,
    nextBoard,
    sq2 ? [sq1, sq2] : [sq1]
  );

  const nextTurn = enemy;
  const nextFullmove = actor === 'b' ? state.fullmoveNumber + 1 : state.fullmoveNumber;
  const nextFen = boardToDisplayFen(nextBoard, nextTurn, nextCastling, null, 0, nextFullmove);
  const isCheck = isKingInCheck(nextBoard, nextTurn);

  const ply = state.moveLog.length + 1;
  const draft: SpellGameState = {
    ...state,
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: null,
    halfmoveClock: 0,
    fullmoveNumber: nextFullmove,
    mana: nextMana,
    castsLeft: nextCastsLeft,
    stunnedSquares: nextStunned,
    cloakedPieces: nextCloaked,
    lastMove,
    moveLog: [
      ...state.moveLog,
      {
        ply,
        moveNumber: Math.floor((ply - 1) / 2) + 1,
        color: actor,
        label: def.name,
        from: lastMove.from,
        to: lastMove.to,
        spellId,
        spellName: def.name,
        detail,
      },
    ],
    fen: nextFen,
    chaosCounter: nextChaosCounter,
  };

  return {
    state: finalizeSpellTurnOutcome(draft, actor),
    isCapture,
    isCheck,
  };
}

/**
 * Masks opponent's cloaked pieces for online clients so "Shot in The Dark" is genuinely invisible!
 */
export function maskStateForViewer(
  state: SpellGameState,
  viewer: PieceColor | 'spectator'
): SpellGameState {
  if (state.cloakedPieces.length === 0) return state;
  const hiddenEnemyCloaks = state.cloakedPieces.filter((c) => c.owner !== viewer);
  if (hiddenEnemyCloaks.length === 0) return state;

  const maskedBoard = { ...state.board };
  for (const c of hiddenEnemyCloaks) {
    delete maskedBoard[c.square];
  }

  const maskedLastMove =
    state.lastMove && hiddenEnemyCloaks.some((c) => c.square === state.lastMove?.to)
      ? null
      : state.lastMove;

  return {
    ...state,
    board: maskedBoard,
    lastMove: maskedLastMove,
    fen: boardToDisplayFen(
      maskedBoard,
      state.turn,
      state.castling,
      state.enPassant,
      state.halfmoveClock,
      state.fullmoveNumber
    ),
  };
}

export function buildClassicPgn(state: SpellGameState): string {
  if (state.mode !== 'classic' || state.classicSanHistory.length === 0) return '';
  const chess = new Chess();
  for (const san of state.classicSanHistory) {
    try {
      chess.move(san);
    } catch {
      break;
    }
  }
  chess.setHeader('Event', 'Monarch Pass & Play');
  chess.setHeader('White', 'White');
  chess.setHeader('Black', 'Black');
  return chess.pgn();
}
