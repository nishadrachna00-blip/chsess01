import { Chess } from 'chess.js';
import type { PieceColor } from '../types/chess';

export interface OpeningCandidate {
  san: string;
  name: string;
  style: string;
  idea: string;
}

export interface OpeningBookNode {
  /** Exact move sequence in SAN leading up to this position (empty array = starting position) */
  moves: string[];
  /** Recommended move for the side to move when this opening's trainer is playing this turn */
  trainerMove: string;
  /** Why this move is played (clear, human explanation) */
  whyPlayed: string;
  /** Concrete advantage / threat / benefit this move creates */
  advantageGained: string;
  /** Overall strategic plan or turning point note */
  strategyNote: string;
  /** 2-3 strategic candidate moves available from THIS position (where strategy can branch) */
  candidates: OpeningCandidate[];
}

export interface OpeningVariationPreset {
  id: string;
  name: string;
  tagline: string;
  /** Preferred move overrides at specific ply paths when trainer plays this sub-variation */
  preferredMoves: Record<string, string>;
}

export interface OpeningLesson {
  id: string;
  name: string;
  eco: string;
  /** Which side defines the opening (e.g. Italian = 'w', Sicilian = 'b', Reti = 'w') */
  primarySide: PieceColor;
  signatureMoves: string;
  summary: string;
  keyGoals: string[];
  variations: OpeningVariationPreset[];
  /** Keyed by normalized SAN history joined with spaces, e.g. "" or "e4 e5 Nf3 Nc6 Bc4" */
  nodes: Record<string, OpeningBookNode>;
}

function buildNodeMap(list: OpeningBookNode[]): Record<string, OpeningBookNode> {
  const map: Record<string, OpeningBookNode> = {};
  for (const node of list) {
    map[node.moves.join(' ')] = node;
  }
  return map;
}

export const OPENING_LESSONS: OpeningLesson[] = [
  {
    id: 'italian',
    name: 'Italian Game',
    eco: 'C50–C55',
    primarySide: 'w',
    signatureMoves: '1. e4 e5 2. Nf3 Nc6 3. Bc4',
    summary:
      'Classical, principled chess that fights for the center, develops rapidly, and puts immediate pressure on the weak f7 square. Can be played quietly (Giuoco Pianissimo), classically (c3 + d4), or fiercely (Evans Gambit & Fried Liver).',
    keyGoals: [
      'Control the d4 and e4 central squares with pawns and pieces',
      'Aim the light-squared bishop at Black’s weakest square (f7)',
      'Castle quickly and choose between a central d4 break or slow kingside buildup',
    ],
    variations: [
      {
        id: 'main',
        name: 'Giuoco Piano (c3 + d4)',
        tagline: 'Classical central pawn buildup',
        preferredMoves: {
          'e4 e5 Nf3 Nc6 Bc4 Bc5': 'c3',
          'e4 e5 Nf3 Nc6 Bc4 Nf6': 'd3',
        },
      },
      {
        id: 'evans',
        name: 'Evans Gambit (4. b4)',
        tagline: 'Sacrifice a pawn for explosive attack',
        preferredMoves: {
          'e4 e5 Nf3 Nc6 Bc4 Bc5': 'b4',
          'e4 e5 Nf3 Nc6 Bc4 Nf6': 'Ng5',
        },
      },
      {
        id: 'pianissimo',
        name: 'Giuoco Pianissimo (4. d3)',
        tagline: 'Slow positional squeeze & kingside play',
        preferredMoves: {
          'e4 e5 Nf3 Nc6 Bc4 Bc5': 'd3',
          'e4 e5 Nf3 Nc6 Bc4 Nf6': 'd3',
        },
      },
    ],
    nodes: buildNodeMap([
      {
        moves: [],
        trainerMove: 'e4',
        whyPlayed: 'Claims the center immediately and opens diagonals for both the queen and light-squared bishop.',
        advantageGained: 'Controls d5 and f5 while preparing rapid kingside development and early castling.',
        strategyNote: 'The Italian Game starts with classical central control. Black can reply symmetrically or steer into asymmetric defenses.',
        candidates: [
          {
            san: 'e4',
            name: 'King’s Pawn',
            style: 'Classical & Open',
            idea: 'Leads into the Italian Game, Ruy Lopez, or open tactical battles.',
          },
          {
            san: 'd4',
            name: 'Queen’s Pawn',
            style: 'Solid & Strategic',
            idea: 'Builds a protected central pawn structure for long-term space.',
          },
          {
            san: 'Nf3',
            name: 'Réti Opening',
            style: 'Flexible & Hypermodern',
            idea: 'Develops first without committing central pawns yet.',
          },
        ],
      },
      {
        moves: ['e4'],
        trainerMove: 'e5',
        whyPlayed: 'Fights back for an equal share of the center and stops White from freely playing d4.',
        advantageGained: 'Controls the crucial d4 square and opens diagonals for Black’s queen and dark-squared bishop.',
        strategyNote: 'After 1. e4, Black’s reply decides the entire character of the game: symmetrical battle (e5) vs sharp counterattack (c5).',
        candidates: [
          {
            san: 'e5',
            name: 'Open Game',
            style: 'Classical Italian path',
            idea: 'Matches White in the center and heads directly into Italian or Ruy Lopez positions.',
          },
          {
            san: 'c5',
            name: 'Sicilian Defense',
            style: 'Asymmetric & Fighting',
            idea: 'Fights for d4 from the flank and creates unbalanced winning chances for both sides.',
          },
          {
            san: 'e6',
            name: 'French Defense',
            style: 'Solid Counterattack',
            idea: 'Prepares ...d5 next move to challenge White’s e4 pawn safely.',
          },
        ],
      },
      {
        moves: ['e4', 'e5'],
        trainerMove: 'Nf3',
        whyPlayed: 'Develops a knight toward the center while immediately attacking Black’s undefended e5 pawn.',
        advantageGained: 'Gains a tempo by forcing Black to defend e5 and clears the kingside for castling.',
        strategyNote: 'Developing with a threat is a golden opening principle—White improves pieces without losing time.',
        candidates: [
          {
            san: 'Nf3',
            name: 'King’s Knight',
            style: 'Principled & Active',
            idea: 'Attacks e5 immediately and leads straight into the Italian Game.',
          },
          {
            san: 'Bc4',
            name: 'Bishop’s Opening',
            style: 'Flexible',
            idea: 'Eyes f7 early while keeping the f-pawn free to push f4.',
          },
          {
            san: 'Nc3',
            name: 'Vienna Game',
            style: 'Aggressive',
            idea: 'Defends e4 first and prepares a dangerous f2-f4 kingside strike.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3'],
        trainerMove: 'Nc6',
        whyPlayed: 'Defends the e5 pawn cleanly while developing the queenside knight to its most active square.',
        advantageGained: 'Controls both d4 and e5 without blocking either bishop.',
        strategyNote: 'This is Black’s most natural response—defending with a developing move.',
        candidates: [
          {
            san: 'Nc6',
            name: 'Classical Defense',
            style: 'Principled',
            idea: 'Defends e5 naturally and invites the Italian (Bc4) or Ruy Lopez (Bb5).',
          },
          {
            san: 'Nf6',
            name: 'Petrov’s Defense',
            style: 'Counterattacking & Solid',
            idea: 'Ignores e5 and counterattacks White’s e4 pawn immediately.',
          },
          {
            san: 'd6',
            name: 'Philidor Defense',
            style: 'Compact & Solid',
            idea: 'Protects e5 with a pawn, though it slightly hems in the dark-squared bishop.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6'],
        trainerMove: 'Bc4',
        whyPlayed: 'Completes the signature Italian Game setup! The bishop targets Black’s weakest square (f7), which is defended only by the king.',
        advantageGained: 'Prepares O-O next move, controls the crucial d5 square, and keeps both c3+d4 and sharp tactical attacks ready.',
        strategyNote: 'White now has a major strategic fork on move 3: Italian (Bc4) aims directly at f7, Ruy Lopez (Bb5) pressures the e5 defender, and Scotch (d4) blasts open the center.',
        candidates: [
          {
            san: 'Bc4',
            name: 'Italian Game',
            style: 'Direct & Flexible',
            idea: 'Targets f7 immediately and sets up either classical c3+d4 play or sharp attacks.',
          },
          {
            san: 'Bb5',
            name: 'Ruy Lopez',
            style: 'Deep Positional Pressure',
            idea: 'Pressures the knight defending e5 for long-term strategic squeezes.',
          },
          {
            san: 'd4',
            name: 'Scotch Game',
            style: 'Immediate Central Clash',
            idea: 'Opens the center right away to grab space and active piece lines.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
        trainerMove: 'Bc5',
        whyPlayed: 'Mirrors White’s active bishop placement, targeting White’s f2 square and controlling the center before castling.',
        advantageGained: 'Secures active piece play and fights directly for the d4 square.',
        strategyNote: 'Key turning point for Black! Your 3rd move chooses the entire style of this Italian game:',
        candidates: [
          {
            san: 'Bc5',
            name: 'Giuoco Piano',
            style: 'Classical & Balanced',
            idea: 'Develops actively and prepares ...Nf6 and ...O-O; leads to rich central strategy.',
          },
          {
            san: 'Nf6',
            name: 'Two Knights Defense',
            style: 'Sharp & Counterattacking',
            idea: 'Attacks e4 right away and invites tactical fireworks if White plays 4. Ng5.',
          },
          {
            san: 'Be7',
            name: 'Hungarian Defense',
            style: 'Solid & Calm',
            idea: 'Avoids all tactical sacrifices and prepares a sturdy defensive fortress.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
        trainerMove: 'c3',
        whyPlayed: 'Prepares to push d2-d4 with pawn support so White can recapture with a pawn and build a massive two-pawn center.',
        advantageGained: 'Also creates a safe retreat square on b3/c2 for the Italian bishop if Black ever attacks it with ...Na5.',
        strategyNote: 'Major White branching point! From here White chooses between classical center conquest, slow positional play, or a daring gambit:',
        candidates: [
          {
            san: 'c3',
            name: 'Giuoco Piano Mainline',
            style: 'Classical Center Attack',
            idea: 'Prepares d4 to seize the center and open lines against Black’s king.',
          },
          {
            san: 'd3',
            name: 'Giuoco Pianissimo',
            style: 'Positional Maneuvering',
            idea: 'Avoids early trades; plans c3, Nbd2, Re1, Nf1-g3 for a slow kingside buildup.',
          },
          {
            san: 'b4',
            name: 'Evans Gambit',
            style: 'Aggressive Gambit',
            idea: 'Sacrifices the b-pawn to gain huge tempo with c3 and d4 and attack f7.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3'],
        trainerMove: 'Nf6',
        whyPlayed: 'Develops the kingside knight with tempo by attacking White’s e4 pawn right before White can play d4 comfortably.',
        advantageGained: 'Prepares castling immediately and forces White to decide between sharp central tension (d4) or solid protection (d3).',
        strategyNote: 'Black’s most active reply—counterattacking the center instead of waiting passively.',
        candidates: [
          {
            san: 'Nf6',
            name: 'Mainline Counterattack',
            style: 'Active & Principled',
            idea: 'Attacks e4 and readies ...O-O; the gold-standard response to c3.',
          },
          {
            san: 'Qe7',
            name: 'Solid Fortress',
            style: 'Defensive',
            idea: 'Overprotects e5 so Black can keep a pawn in the center even after d4.',
          },
          {
            san: 'Bb6',
            name: 'Early Retreat',
            style: 'Flexible',
            idea: 'Tucks the bishop away from d4 tempo attacks while keeping pressure on f2.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6'],
        trainerMove: 'd4',
        whyPlayed: 'Strikes the center immediately while attacking Black’s c5 bishop with tempo!',
        advantageGained: 'Seizes central space and opens diagonals and files for White’s rook and bishops.',
        strategyNote: 'White decides whether to explode the center immediately (d4) or play a slower Grandmaster squeeze (d3).',
        candidates: [
          {
            san: 'd4',
            name: 'Central Strike',
            style: 'Tactical & Dynamic',
            idea: 'Forces ...exd4 cxd4 Bb4+ and creates a strong central pawn duo.',
          },
          {
            san: 'd3',
            name: 'Modern Italian',
            style: 'Strategic & Flexible',
            idea: 'Defends e4 quietly, keeps pieces on the board, and prepares O-O and b4/a4.',
          },
          {
            san: 'O-O',
            name: 'Castle First',
            style: 'Safe & Practical',
            idea: 'Gets the king safe; if Black takes e4, Re1 and d4 regain strong initiative.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'],
        trainerMove: 'exd4',
        whyPlayed: 'Captures in the center to break up White’s pawn duo and keep lines open for Black’s pieces.',
        advantageGained: 'Prepares ...Bb4+ to disrupt White’s coordination and immediately challenge e4.',
        strategyNote: 'Retreating the bishop lets White keep both e4 and d4 unchallenged—capturing exd4 is essential.',
        candidates: [
          {
            san: 'exd4',
            name: 'Capture Center',
            style: 'Principled & Active',
            idea: 'Follows up with ...Bb4+ and ...d5 to liquidate White’s center.',
          },
          {
            san: 'Bb6',
            name: 'Keep Tension',
            style: 'Passive',
            idea: 'Concedes central space and lets White play dxe5 comfortably.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4'],
        trainerMove: 'cxd4',
        whyPlayed: 'Recaptures with the c-pawn to form the dream central pawn duo on d4 and e4 while attacking Black’s c5 bishop.',
        advantageGained: 'Gains massive central space and clears c3 for White’s queenside knight.',
        strategyNote: 'White’s whole c3 idea pays off here—now watch out for Black’s ...Bb4+ counter-check!',
        candidates: [
          {
            san: 'cxd4',
            name: 'Classical Center',
            style: 'Ambitious',
            idea: 'Claims a full pawn center and forces ...Bb4+.',
          },
          {
            san: 'e5',
            name: 'Immediate Push',
            style: 'Sharp & Complicated',
            idea: 'Attacks the f6 knight right away, leading to wild tactics after ...d5.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'],
        trainerMove: 'Bxb4',
        whyPlayed: 'Accepts the Evans Gambit pawn to test White’s compensation while keeping the bishop active.',
        advantageGained: 'Wins a clean pawn; Black will next tuck the bishop back to a5 or e7 and castle quickly.',
        strategyNote: 'Against the Evans Gambit, you can either accept the pawn and defend accurately, or decline with ...Bb6 to keep a calm game.',
        candidates: [
          {
            san: 'Bxb4',
            name: 'Accept Evans Gambit',
            style: 'Sharp & Principled',
            idea: 'Takes the extra pawn; requires careful defense against c3 and d4.',
          },
          {
            san: 'Bb6',
            name: 'Decline Gambit',
            style: 'Safe & Practical',
            idea: 'Refuses to give White free tempos and steers back to a calmer structure.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4'],
        trainerMove: 'c3',
        whyPlayed: 'Attacks the bishop immediately to gain a free tempo and prepare the crushing d2-d4 central push.',
        advantageGained: 'Accelerates White’s development and clears the way for Qb3, O-O, and a fierce attack on f7.',
        strategyNote: 'This is the heart of the Evans Gambit: speed and open lines outweigh one wing pawn.',
        candidates: [
          {
            san: 'c3',
            name: 'Main Gambit Follow-Up',
            style: 'Explosive Tempo',
            idea: 'Kicks the bishop and builds the d4+e4 steamroller.',
          },
          {
            san: 'O-O',
            name: 'Fast Castle',
            style: 'Flexible',
            idea: 'Castles first before pushing c3 and d4.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3'],
        trainerMove: 'Nf6',
        whyPlayed: 'Develops smoothly toward the center and readies kingside castling in this slower Italian structure.',
        advantageGained: 'Controls d5 and e4 and keeps ...d6, ...O-O, and ...a6/...Ba7 ready.',
        strategyNote: 'In the Giuoco Pianissimo, both sides focus on piece placement, castling, and well-timed central pawn breaks.',
        candidates: [
          {
            san: 'Nf6',
            name: 'Classical Development',
            style: 'Balanced & Flexible',
            idea: 'Develops naturally and prepares ...O-O and ...d6.',
          },
          {
            san: 'd6',
            name: 'Solid Structure',
            style: 'Calm',
            idea: 'Locks in e5 and opens the c8-bishop diagonal early.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
        trainerMove: 'd3',
        whyPlayed: 'Solidly protects the attacked e4 pawn while opening the diagonal for White’s dark-squared bishop.',
        advantageGained: 'Keeps a safe, harmonious setup without walking into chaotic Two Knights gambits.',
        strategyNote: 'Against Black’s Two Knights Defense (3...Nf6), White has 3 very different strategic paths:',
        candidates: [
          {
            san: 'd3',
            name: 'Quiet Italian',
            style: 'Solid & Positional',
            idea: 'Protects e4 calmly, prepares O-O, c3, and a steady middlegame squeeze.',
          },
          {
            san: 'Ng5',
            name: 'Knight Attack / Fried Liver',
            style: 'Razor-Sharp Tactical',
            idea: 'Attacks f7 twice! Forces 4...d5 5. exd5 Na5 and intense calculation.',
          },
          {
            san: 'd4',
            name: 'Scotch Gambit',
            style: 'Open & Aggressive',
            idea: 'Blasts open the center immediately for fast piece attacks.',
          },
        ],
      },
      {
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5'],
        trainerMove: 'd5',
        whyPlayed: 'The ONLY strong way to block the Italian bishop’s attack on f7 while opening lines for Black’s pieces.',
        advantageGained: 'Cuts off the c4 bishop and prepares active counterplay after 5. exd5 Na5.',
        strategyNote: 'Never defend f7 passively here—counterattacking the center with 4...d5 is the key defensive tactic!',
        candidates: [
          {
            san: 'd5',
            name: 'Mainline Counterstrike',
            style: 'Essential & Active',
            idea: 'Blocks the bishop’s diagonal to f7 and prepares 5...Na5 for strong counterplay.',
          },
          {
            san: 'Bc5',
            name: 'Traxler Counterattack',
            style: 'Ultra-Wild Gambit',
            idea: 'Ignores f7 completely to unleash a ferocious ...Bxf2+ kingside counterattack!',
          },
        ],
      },
    ]),
  },
  {
    id: 'sicilian',
    name: 'Sicilian Defense',
    eco: 'B20–B99',
    primarySide: 'b',
    signatureMoves: '1. e4 c5',
    summary:
      'Chess’s sharpest and highest-scoring response to 1. e4. Instead of copying White with 1...e5, Black fights for d4 with a flank pawn, creating an asymmetric battle with huge counterattacking chances on the c-file.',
    keyGoals: [
      'Trade your flank c-pawn for White’s central d-pawn to own a central pawn majority',
      'Use the half-open c-file for your rook and queenside counterplay (...a6, ...b5, ...Rc8)',
      'Punish slow White play with a timely ...d5 central break',
    ],
    variations: [
      {
        id: 'najdorf',
        name: 'Najdorf (2...d6 & 5...a6)',
        tagline: 'Flexible, dynamic counterattacking powerhouse',
        preferredMoves: {
          'e4 c5 Nf3': 'd6',
          'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3': 'a6',
        },
      },
      {
        id: 'dragon',
        name: 'Dragon (2...d6 & 5...g6)',
        tagline: 'Fianchetto bishop laser on the long diagonal',
        preferredMoves: {
          'e4 c5 Nf3': 'd6',
          'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3': 'g6',
        },
      },
      {
        id: 'classical',
        name: 'Classical / Sveshnikov (2...Nc6)',
        tagline: 'Fast piece development & central fight',
        preferredMoves: {
          'e4 c5 Nf3': 'Nc6',
          'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4': 'Nf6',
        },
      },
    ],
    nodes: buildNodeMap([
      {
        moves: [],
        trainerMove: 'e4',
        whyPlayed: 'Opens the game aggressively and invites the Sicilian Defense.',
        advantageGained: 'Stakes out central territory on d5 and f5.',
        strategyNote: 'Play 1. e4 to start a Sicilian battle!',
        candidates: [
          {
            san: 'e4',
            name: 'King’s Pawn',
            style: 'Open Battle',
            idea: 'Invites 1...c5, entering the rich tactical world of the Sicilian Defense.',
          },
          {
            san: 'd4',
            name: 'Queen’s Pawn',
            style: 'Closed & Strategic',
            idea: 'Steers away from Sicilian structures into Queen’s Pawn openings.',
          },
        ],
      },
      {
        moves: ['e4'],
        trainerMove: 'c5',
        whyPlayed: 'Launches the Sicilian Defense! Controls d4 with a flank pawn instead of a central pawn.',
        advantageGained: 'Creates an immediate imbalance—if White plays d4 and trades, Black gets two central pawns (d+e) vs White’s one (e) plus a half-open c-file!',
        strategyNote: '1...c5 announces Black isn’t playing for a quiet draw—Black wants active counterplay and winning chances.',
        candidates: [
          {
            san: 'c5',
            name: 'Sicilian Defense',
            style: 'Sharp & Asymmetric',
            idea: 'Fights for d4 from the flank and sets up queenside counterattacking themes.',
          },
          {
            san: 'e5',
            name: 'Symmetrical Game',
            style: 'Classical',
            idea: 'Leads into Italian or Ruy Lopez structures.',
          },
          {
            san: 'e6',
            name: 'French Defense',
            style: 'Solid Counterattack',
            idea: 'Prepares ...d5 with a sturdy pawn chain.',
          },
        ],
      },
      {
        moves: ['e4', 'c5'],
        trainerMove: 'Nf3',
        whyPlayed: 'Develops the knight and prepares the ambitious 3. d4 break (Open Sicilian) to open lines for White’s pieces.',
        advantageGained: 'Controls d4 and e5 while keeping White’s pieces flexible for an early kingside attack.',
        strategyNote: 'Huge White strategic fork on move 2! Choose how you want to fight the Sicilian:',
        candidates: [
          {
            san: 'Nf3',
            name: 'Open Sicilian',
            style: 'Mainline & Tactical',
            idea: 'Prepares 3. d4 for rapid piece play, space, and attacking chances.',
          },
          {
            san: 'c3',
            name: 'Alapin Variation',
            style: 'Clean & Practical',
            idea: 'Prepares 3. d4 to recapture with a pawn and build a classic center while skipping heavy theory.',
          },
          {
            san: 'Nc3',
            name: 'Closed Sicilian',
            style: 'Positional Kingside Attack',
            idea: 'Avoids d4 altogether; aims for g3, Bg2, d3, and a slow f4 kingside storm.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nf3'],
        trainerMove: 'd6',
        whyPlayed: 'Controls the e5 square so White cannot push e4-e5 easily, and frees Black’s light-squared bishop.',
        advantageGained: 'Keeps Black’s setup super flexible—ready to enter the Najdorf (...a6), Dragon (...g6), or Classical (...Nc6).',
        strategyNote: 'Black’s 2nd move chooses the entire Sicilian family! Look at the 3 major paths:',
        candidates: [
          {
            san: 'd6',
            name: 'Najdorf / Dragon Path',
            style: 'Dynamic & Flexible',
            idea: 'Stops e5 and prepares ...Nf6 followed by ...a6 (Najdorf) or ...g6 (Dragon).',
          },
          {
            san: 'Nc6',
            name: 'Classical / Sveshnikov',
            style: 'Active Piece Play',
            idea: 'Fights immediately for d4 and opens paths to sharp Sveshnikov or Accelerated Dragon play.',
          },
          {
            san: 'e6',
            name: 'Kan / Taimanov',
            style: 'Solid & Tricky',
            idea: 'Protects dark squares, keeps ...a6 and ...Qc7 ready, and avoids early attacks.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nf3', 'd6'],
        trainerMove: 'd4',
        whyPlayed: 'Opens the center immediately to give White’s bishops and queen wide-open diagonals and a lead in development.',
        advantageGained: 'Trades off Black’s c5 pawn in exchange for centralized knights and attacking momentum.',
        strategyNote: 'White chooses between blasting open the game (3. d4) or playing the positional Moscow check (3. Bb5+).',
        candidates: [
          {
            san: 'd4',
            name: 'Open Sicilian',
            style: 'Ambitious & Sharp',
            idea: 'The main test of the Sicilian: open lines, active knights, and attacking chances.',
          },
          {
            san: 'Bb5+',
            name: 'Moscow Variation',
            style: 'Solid & Positional',
            idea: 'Checks early to simplify and avoid sharp Open Sicilian theory.',
          },
          {
            san: 'c3',
            name: 'Delayed Alapin',
            style: 'Calm Center',
            idea: 'Prepares a supported d4 push without trading the c-pawn.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4'],
        trainerMove: 'cxd4',
        whyPlayed: 'Eliminates White’s d-pawn with a flank pawn—the core strategic win of the Sicilian Defense!',
        advantageGained: 'Opens the c-file for Black’s rook and gives Black an extra central pawn for the middlegame and endgame.',
        strategyNote: 'Always capture cxd4 here so you claim the half-open c-file and central majority.',
        candidates: [
          {
            san: 'cxd4',
            name: 'Open the c-file',
            style: 'Core Sicilian Plan',
            idea: 'Trades flank c-pawn for central d-pawn and activates ...Nf6 next.',
          },
          {
            san: 'Nf6',
            name: 'Counterattack e4 First',
            style: 'Tricky',
            idea: 'Attacks e4 immediately, though White can reply Nc3 and keep tension.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4'],
        trainerMove: 'Nxd4',
        whyPlayed: 'Recaptures centrally with the knight, placing it on an active outpost commanding six central squares.',
        advantageGained: 'Keeps the queen safe from ...Nc6 tempo attacks and prepares Nc3, Be3, and rapid attack.',
        strategyNote: 'Nxd4 is the classical Open Sicilian recapture, dominating the board center.',
        candidates: [
          {
            san: 'Nxd4',
            name: 'Centralized Knight',
            style: 'Mainline',
            idea: 'Places the knight on a strong central square and keeps full attacking flexibility.',
          },
          {
            san: 'Qxd4',
            name: 'Chekhover Variation',
            style: 'Positional Sideline',
            idea: 'Trades off theory early; after ...Nc6 White pins with Bb5.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4'],
        trainerMove: 'Nf6',
        whyPlayed: 'Develops with tempo by attacking White’s e4 pawn, forcing White to defend before starting a kingside attack.',
        advantageGained: 'Controls e4 and d5 and prepares either ...a6 (Najdorf) or ...g6 (Dragon) on the very next move.',
        strategyNote: 'Active development with a threat—the exact move every Open Sicilian player relies on.',
        candidates: [
          {
            san: 'Nf6',
            name: 'Attack e4',
            style: 'Essential Mainline',
            idea: 'Develops with tempo and forces 5. Nc3.',
          },
          {
            san: 'Nc6',
            name: 'Develop Queenside',
            style: 'Alternative',
            idea: 'Pressures d4 immediately, though White can respond with c4 (Maróczy Bind).',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6'],
        trainerMove: 'Nc3',
        whyPlayed: 'Defends e4 naturally while developing the second knight and controlling the key d5 square.',
        advantageGained: 'Completes minor-piece central control and prepares Be3, Be2/Bg5, and f3/Qd2.',
        strategyNote: 'Natural and best—now Black reveals which Sicilian system they will play!',
        candidates: [
          {
            san: 'Nc3',
            name: 'Mainline Defense',
            style: 'Active & Principled',
            idea: 'Defends e4 and fights for d5.',
          },
          {
            san: 'f3',
            name: 'Prins / Maróczy Idea',
            style: 'Positional',
            idea: 'Protects e4 with a pawn so White can follow up with c4.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3'],
        trainerMove: 'a6',
        whyPlayed: 'The iconic Sicilian Najdorf! Takes away the b5 square from White’s bishop and knights while preparing ...e5 and ...b5 queenside expansion.',
        advantageGained: 'Prevents annoying Bb5+ pins or Nb5 leaps onto d6, giving Black rich dynamic counterplay across the whole board.',
        strategyNote: 'The famous 5th-move Sicilian crossroads! Three completely different strategies branch right here:',
        candidates: [
          {
            san: 'a6',
            name: 'Sicilian Najdorf',
            style: 'Flexible & Counterattacking',
            idea: 'Stops Bb5/Nb5 and prepares ...e5 or ...e6 plus ...b5 queenside expansion.',
          },
          {
            san: 'g6',
            name: 'Sicilian Dragon',
            style: 'Opposite-Side Castling Attack',
            idea: 'Fianchettoes the bishop on g7 to fire down the long diagonal at White’s queenside.',
          },
          {
            san: 'Nc6',
            name: 'Classical Sicilian',
            style: 'Fast Piece Activity',
            idea: 'Develops immediately to fight for central squares and challenge d4.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'c3'],
        trainerMove: 'Nf6',
        whyPlayed: 'Attacks White’s e4 pawn right away so White cannot build an unchallenged e4+d4 center for free.',
        advantageGained: 'Forces e4-e5 (where Black counters with ...Nd5 and ...d6) or blocks the c3 knight square.',
        strategyNote: 'Against the Alapin (2. c3), Black has two top strategic weapons:',
        candidates: [
          {
            san: 'Nf6',
            name: 'Counterattack e4',
            style: 'Active & Dynamic',
            idea: 'Immediately attacks e4, leading to sharp central play after 3. e5 Nd5.',
          },
          {
            san: 'd5',
            name: 'Immediate Central Strike',
            style: 'Classical & Direct',
            idea: 'Challenges the center on move 2; after 3. exd5 Qxd5 Black’s queen is active because White’s c3 pawn blocks Nc3!',
          },
          {
            san: 'e6',
            name: 'French-Sicilian Hybrid',
            style: 'Solid',
            idea: 'Prepares ...d5 with pawn support for a calm, reliable structure.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nc3'],
        trainerMove: 'Nc6',
        whyPlayed: 'Controls the d4 square and prepares a rock-solid queenside expansion with ...g6, ...Bg7, ...Rb8, and ...b5.',
        advantageGained: 'Mirrors White’s development while claiming dark-square control across the center.',
        strategyNote: 'In the Closed Sicilian, White attacks on the kingside while Black races on the queenside.',
        candidates: [
          {
            san: 'Nc6',
            name: 'Classical Closed Reply',
            style: 'Balanced & Combative',
            idea: 'Controls d4 and pairs nicely with ...g6 and ...Bg7.',
          },
          {
            san: 'd6',
            name: 'Flexible Setup',
            style: 'Solid',
            idea: 'Keeps both ...Nf6 and ...e5 options open.',
          },
          {
            san: 'e6',
            name: 'Central ...d5 Plan',
            style: 'Counterattacking',
            idea: 'Prepares a fast ...d5 central break to punish White’s quiet setup.',
          },
        ],
      },
      {
        moves: ['e4', 'c5', 'Nf3', 'Nc6'],
        trainerMove: 'd4',
        whyPlayed: 'Opens the center immediately to enter the Open Sicilian with active piece play.',
        advantageGained: 'Challenges Black’s c5 pawn and claims central space.',
        strategyNote: 'White can go sharp with 3. d4 or steer into the strategic Rossolimo (3. Bb5).',
        candidates: [
          {
            san: 'd4',
            name: 'Open Sicilian',
            style: 'Sharp & Mainline',
            idea: 'Opens lines for White’s pieces and knights.',
          },
          {
            san: 'Bb5',
            name: 'Rossolimo Variation',
            style: 'Positional Pressure',
            idea: 'Threatens to double Black’s c-pawns and keeps a clean, strategic game.',
          },
          {
            san: 'Nc3',
            name: 'Three Knights',
            style: 'Flexible',
            idea: 'Delays d4 while developing smoothly.',
          },
        ],
      },
    ]),
  },
  {
    id: 'reti',
    name: 'Réti Opening',
    eco: 'A04–A09',
    primarySide: 'w',
    signatureMoves: '1. Nf3 d5 2. c4',
    summary:
      'A classic hypermodern weapon: instead of pushing central pawns on move 1, White develops the knight first, fianchettoes the bishop on g2, and attacks Black’s center from the flanks with c4.',
    keyGoals: [
      'Control e5 and d4 with pieces first instead of giving Black an immediate pawn target',
      'Strike Black’s center from the side with c2-c4 and/or fianchetto on g2',
      'Stay flexible—transpose into English, Catalan, or King’s Indian Attack structures based on Black’s reply',
    ],
    variations: [
      {
        id: 'classic',
        name: 'Classic Réti (2. c4)',
        tagline: 'Hypermodern flank strike against d5',
        preferredMoves: {
          'Nf3 d5': 'c4',
          'Nf3 Nf6': 'c4',
        },
      },
      {
        id: 'kia',
        name: 'King’s Indian Attack (2. g3)',
        tagline: 'Harmonious Bg2, O-O, d3, e4 setup',
        preferredMoves: {
          'Nf3 d5': 'g3',
          'Nf3 Nf6': 'g3',
        },
      },
      {
        id: 'double',
        name: 'Double Fianchetto (g3 + b3)',
        tagline: 'Two sniper bishops controlling the entire center',
        preferredMoves: {
          'Nf3 d5': 'g3',
          'Nf3 d5 g3 Nf6': 'Bg2',
        },
      },
    ],
    nodes: buildNodeMap([
      {
        moves: [],
        trainerMove: 'Nf3',
        whyPlayed: 'Opens with the hypermodern Réti! Develops a knight immediately while controlling e5 and d4 without revealing White’s pawn structure yet.',
        advantageGained: 'Stops Black from playing 1...e5 freely and keeps maximum flexibility to play c4, g3, or d4 depending on how Black responds.',
        strategyNote: '1. Nf3 avoids memorized 1. e4 traps and lets White steer the strategy after seeing Black’s first move.',
        candidates: [
          {
            san: 'Nf3',
            name: 'Réti Opening',
            style: 'Hypermodern & Flexible',
            idea: 'Develops first, controls e5/d4, and attacks Black’s center from the flank.',
          },
          {
            san: 'c4',
            name: 'English Opening',
            style: 'Flank Control',
            idea: 'Claims d5 immediately with the c-pawn.',
          },
          {
            san: 'd4',
            name: 'Queen’s Pawn',
            style: 'Classical Center',
            idea: 'Commits immediately to a central d-pawn structure.',
          },
        ],
      },
      {
        moves: ['Nf3'],
        trainerMove: 'd5',
        whyPlayed: 'Accepts White’s invitation to claim central space with a pawn, controlling e4 and c4.',
        advantageGained: 'Stakes out the center immediately and opens the c8-bishop diagonal.',
        strategyNote: 'Against 1. Nf3, Black has 3 main ways to set the tone of the game:',
        candidates: [
          {
            san: 'd5',
            name: 'Classical Center Claim',
            style: 'Direct & Principled',
            idea: 'Takes central space right away, inviting the classic 2. c4 Réti strike.',
          },
          {
            san: 'Nf6',
            name: 'Symmetrical Flexible',
            style: 'Hypermodern Mirror',
            idea: 'Keeps Black’s pawn structure flexible—can transpose into King’s Indian, Slav, or English.',
          },
          {
            san: 'c5',
            name: 'Symmetrical Flank',
            style: 'Active & Fighting',
            idea: 'Fights for d4 immediately and stops White from easily playing d4.',
          },
        ],
      },
      {
        moves: ['Nf3', 'd5'],
        trainerMove: 'c4',
        whyPlayed: 'The signature Réti strike! Attacks Black’s d5 central pawn from the flank immediately.',
        advantageGained: 'Forces Black to make a tough structural decision on move 2: push past (...d4), defend solidly (...c6/...e6), or surrender the center (...dxc4).',
        strategyNote: 'Key White branching point! White can strike immediately, fianchetto calmly, or transpose to a d4 opening:',
        candidates: [
          {
            san: 'c4',
            name: 'Classic Réti',
            style: 'Hypermodern Flank Strike',
            idea: 'Undermines d5 right away and fights for long-diagonal control after g3/Bg2.',
          },
          {
            san: 'g3',
            name: 'King’s Indian Attack',
            style: 'Smooth & Universal',
            idea: 'Prepares Bg2, O-O, d3, and e4 for a fierce kingside attack later.',
          },
          {
            san: 'd4',
            name: 'Queen’s Pawn Transpose',
            style: 'Classical',
            idea: 'Shifts into a standard Queen’s Gambit or London structure.',
          },
        ],
      },
      {
        moves: ['Nf3', 'd5', 'c4'],
        trainerMove: 'd4',
        whyPlayed: 'Refuses to trade off the center and pushes forward to grab central space and cramp White’s queenside.',
        advantageGained: 'Takes away the c3 square from White’s knight and creates a dynamic asymmetric structure.',
        strategyNote: 'Black’s biggest strategic decision in the Réti! Each of these 3 candidate moves creates a totally different middlegame:',
        candidates: [
          {
            san: 'd4',
            name: 'Advance (Reversed Benoni)',
            style: 'Ambitious & Space-Grabbing',
            idea: 'Gains central space; White will counterattack your d4 wedge with e3 and b4.',
          },
          {
            san: 'c6',
            name: 'Slav Support',
            style: 'Rock-Solid',
            idea: 'Keeps a pawn on d5 no matter what, letting Black develop the light-squared bishop cleanly.',
          },
          {
            san: 'e6',
            name: 'Classical Defense',
            style: 'Balanced & Reliable',
            idea: 'Supports d5 and prepares ...Nf6 and ...Be7 for solid piece play.',
          },
        ],
      },
      {
        moves: ['Nf3', 'd5', 'c4', 'd4'],
        trainerMove: 'b4',
        whyPlayed: 'Launches an immediate queenside counterattack (the Réti-Benoni plan) to undermine Black’s d4 pawn and open lines!',
        advantageGained: 'Seizes queenside space, prepares Bb2 to snipe directly at d4, and stops Black from comfortably playing ...c5.',
        strategyNote: 'Against 2...d4, White chooses between immediate queenside pressure (b4), central undermining (e3), or fianchettoing first (g3):',
        candidates: [
          {
            san: 'b4',
            name: 'Queenside Expansion',
            style: 'Dynamic & Ambitious',
            idea: 'Claims space on the flank and prepares Bb2 targeting the d4 pawn.',
          },
          {
            san: 'e3',
            name: 'Central Undermine',
            style: 'Direct & Tactical',
            idea: 'Immediately chips away at the d4 wedge to open the e-file and central squares.',
          },
          {
            san: 'g3',
            name: 'Fianchetto First',
            style: 'Positional',
            idea: 'Places the bishop on g2 to aim straight down the long diagonal at b7 and d5.',
          },
        ],
      },
      {
        moves: ['Nf3', 'd5', 'c4', 'c6'],
        trainerMove: 'g3',
        whyPlayed: 'Prepares to fianchetto the bishop on g2, creating relentless long-diagonal pressure against Black’s center and queenside.',
        advantageGained: 'Pairs beautifully with O-O, b3, and Bb2 for classic Réti double-fianchetto control.',
        strategyNote: 'With Black solid on d5/c6, White develops harmoniously around the center rather than rushing.',
        candidates: [
          {
            san: 'g3',
            name: 'Réti Fianchetto',
            style: 'Positional Squeeze',
            idea: 'Places Bg2 as a long-range sniper aiming straight at d5 and b7.',
          },
          {
            san: 'b3',
            name: 'Queenside Fianchetto',
            style: 'Hypermodern Control',
            idea: 'Develops Bb2 first to fight for the e5 square.',
          },
          {
            san: 'e3',
            name: 'Quiet Support',
            style: 'Solid',
            idea: 'Protects c4 and prepares Be2/d4 if desired.',
          },
        ],
      },
      {
        moves: ['Nf3', 'd5', 'c4', 'e6'],
        trainerMove: 'g3',
        whyPlayed: 'Prepares Bg2 so White’s bishop dominates the long h1-a8 diagonal and pressures Black’s queenside.',
        advantageGained: 'Keeps rapid kingside castling ready and can transpose into a Catalan with d4 whenever favorable.',
        strategyNote: 'The fianchetto is the lifeblood of the Réti—every piece works together from the flanks.',
        candidates: [
          {
            san: 'g3',
            name: 'Catalan / Réti Fianchetto',
            style: 'Strategic & Powerful',
            idea: 'Sets up Bg2 and O-O with smooth, effortless development.',
          },
          {
            san: 'b3',
            name: 'Double Fianchetto Start',
            style: 'Flexible',
            idea: 'Controls e5 early with Bb2.',
          },
        ],
      },
      {
        moves: ['Nf3', 'd5', 'g3'],
        trainerMove: 'Nf6',
        whyPlayed: 'Develops the kingside knight to its strongest square, reinforcing d5 and preparing ...e6 or ...c6.',
        advantageGained: 'Fights for e4 and keeps Black’s kingside castling fast.',
        strategyNote: 'Against the King’s Indian Attack (2. g3), Black develops naturally and prepares to challenge the center.',
        candidates: [
          {
            san: 'Nf6',
            name: 'Natural Development',
            style: 'Principled',
            idea: 'Supports d5 and prepares ...e6, ...Be7, and ...O-O.',
          },
          {
            san: 'c6',
            name: 'Solid Triangle',
            style: 'Sturdy',
            idea: 'Blunts White’s future Bg2 diagonal with a tough pawn chain.',
          },
          {
            san: 'Bg4',
            name: 'Active Bishop',
            style: 'Proactive',
            idea: 'Gets the light-squared bishop outside the pawn chain before playing ...e6.',
          },
        ],
      },
      {
        moves: ['Nf3', 'Nf6'],
        trainerMove: 'c4',
        whyPlayed: 'Fights for the d5 square from the flank and steers into a flexible Réti-English battle.',
        advantageGained: 'Creates immediate asymmetry and prepares g3, Bg2, and Nc3.',
        strategyNote: 'When Black mirrors with 1...Nf6, White has three classic choices:',
        candidates: [
          {
            san: 'c4',
            name: 'Réti-English',
            style: 'Flank Pressure',
            idea: 'Controls d5 and prepares g3 + Bg2.',
          },
          {
            san: 'g3',
            name: 'King’s Indian Attack',
            style: 'Harmonious',
            idea: 'Fianchettoes immediately with zero weaknesses.',
          },
          {
            san: 'd4',
            name: 'Classical 1. d4',
            style: 'Central Control',
            idea: 'Transitions into Indian or Queen’s Gambit structures.',
          },
        ],
      },
    ]),
  },
  {
    id: 'queens-gambit',
    name: "Queen's Gambit",
    eco: 'D06–D69',
    primarySide: 'w',
    signatureMoves: '1. d4 d5 2. c4',
    summary:
      'One of chess’s oldest and strongest weapons. White offers the c-pawn to lure Black’s d5 pawn away from the center, aiming for full central domination and clean piece activity.',
    keyGoals: [
      'Challenge Black’s d5 pawn immediately with 2. c4',
      'Build a strong e4 + d4 center if Black captures (...dxc4)',
      'Develop Nc3, Nf3, and Bg5/Bf4 to pressure Black’s central structure',
    ],
    variations: [
      {
        id: 'main',
        name: 'Classical Pressure',
        tagline: 'Central domination with Nc3 & Nf3',
        preferredMoves: {
          'd4 d5 c4 e6': 'Nc3',
          'd4 d5 c4 c6': 'Nf3',
        },
      },
    ],
    nodes: buildNodeMap([
      {
        moves: [],
        trainerMove: 'd4',
        whyPlayed: 'Stakes out the center with a pawn that is already protected by White’s queen.',
        advantageGained: 'Controls e5 and c5 and sets up the Queen’s Gambit on move 2.',
        strategyNote: '1. d4 leads to rich, structured middlegames with strong positional plans.',
        candidates: [
          {
            san: 'd4',
            name: 'Queen’s Pawn',
            style: 'Strategic & Principled',
            idea: 'Prepares 2. c4 to challenge the center immediately.',
          },
        ],
      },
      {
        moves: ['d4'],
        trainerMove: 'd5',
        whyPlayed: 'Claims equal central space and prevents White from freely playing e4.',
        advantageGained: 'Controls e4 and c4 while freeing Black’s light-squared bishop.',
        strategyNote: 'Black meets 1. d4 directly in the center.',
        candidates: [
          {
            san: 'd5',
            name: 'Classical Reply',
            style: 'Principled',
            idea: 'Leads into the Queen’s Gambit.',
          },
          {
            san: 'Nf6',
            name: 'Indian Defense',
            style: 'Dynamic',
            idea: 'Controls e4 with a piece and keeps pawn structure flexible.',
          },
        ],
      },
      {
        moves: ['d4', 'd5'],
        trainerMove: 'c4',
        whyPlayed: 'Launches the Queen’s Gambit! Offers the flank c-pawn to distract Black’s central d5 pawn.',
        advantageGained: 'If Black takes (...dxc4), White gets a huge center with e3/e4 and easily wins the pawn back.',
        strategyNote: 'Not a real sacrifice—White regains the pawn comfortably if Black accepts.',
        candidates: [
          {
            san: 'c4',
            name: 'Queen’s Gambit',
            style: 'Ambitious & Classical',
            idea: 'Pressures d5 immediately to win central control.',
          },
          {
            san: 'Bf4',
            name: 'London System',
            style: 'Solid & Easy',
            idea: 'Develops the bishop smoothly before playing e3 and Nf3.',
          },
        ],
      },
      {
        moves: ['d4', 'd5', 'c4'],
        trainerMove: 'e6',
        whyPlayed: 'Declines the gambit solidly, keeping Black’s stronghold on d5 and opening the diagonal for the dark-squared bishop.',
        advantageGained: 'Maintains a sturdy central pawn and prepares ...Nf6, ...Be7, and quick castling.',
        strategyNote: 'Classic Queen’s Gambit crossroads! Black chooses among 3 major defenses:',
        candidates: [
          {
            san: 'e6',
            name: "Queen's Gambit Declined",
            style: 'Solid & Classical',
            idea: 'Defends d5 safely and prepares fast kingside castling.',
          },
          {
            san: 'c6',
            name: 'Slav Defense',
            style: 'Sturdy & Active Bishop',
            idea: 'Defends d5 without blocking the c8-bishop.',
          },
          {
            san: 'dxc4',
            name: "Queen's Gambit Accepted",
            style: 'Open & Counterattacking',
            idea: 'Surrenders the center temporarily to hit back quickly with ...c5.',
          },
        ],
      },
      {
        moves: ['d4', 'd5', 'c4', 'e6'],
        trainerMove: 'Nc3',
        whyPlayed: 'Increases pressure on d5 immediately and fights for the e4 square.',
        advantageGained: 'Develops with maximum central influence and prepares Bg5 or Nf3.',
        strategyNote: 'Standard QGD development—pile pressure onto d5!',
        candidates: [
          {
            san: 'Nc3',
            name: 'Mainline Pressure',
            style: 'Direct',
            idea: 'Attacks d5 and keeps e4 ideas alive.',
          },
          {
            san: 'Nf3',
            name: 'Flexible Knight',
            style: 'Positional',
            idea: 'Develops kingside first, keeping Catalan (g3) options open.',
          },
        ],
      },
    ]),
  },
];

export function getOpeningLesson(id: string): OpeningLesson {
  return OPENING_LESSONS.find((l) => l.id === id) ?? OPENING_LESSONS[0];
}

/**
 * Look up the curated book node for the exact SAN history in the selected opening lesson.
 * Also validates that the suggested trainerMove and candidate moves are strictly legal in the given FEN.
 */
export function lookupOpeningBookNode(
  lesson: OpeningLesson,
  sanHistory: string[],
  fen: string,
  variationId?: string
): {
  node: OpeningBookNode;
  resolvedTrainerMove: string;
  validCandidates: OpeningCandidate[];
} | null {
  const key = sanHistory.join(' ');
  const node = lesson.nodes[key];
  if (!node) return null;

  const chess = new Chess(fen);
  const legalSans = new Set(chess.moves());

  const preset = lesson.variations.find((v) => v.id === variationId);
  const preferred = preset?.preferredMoves[key];
  const resolvedTrainerMove =
    preferred && legalSans.has(preferred)
      ? preferred
      : legalSans.has(node.trainerMove)
        ? node.trainerMove
        : '';

  const validCandidates = node.candidates.filter((c) => legalSans.has(c.san));

  if (!resolvedTrainerMove && validCandidates.length === 0) return null;

  return {
    node,
    resolvedTrainerMove: resolvedTrainerMove || validCandidates[0]?.san || '',
    validCandidates,
  };
}
