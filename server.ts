import 'dotenv/config';
import crypto from 'crypto';
import http from 'http';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  applySpellCast,
  applyStandardMove,
  createInitialGameState,
  DEFAULT_SPELL_LOADOUT,
  maskStateForViewer,
  sanitizeLoadout,
  type MatchClockState,
  type MatchRulesMode,
  type SpellGameState,
  type SpellId,
  type TimeControlConfig,
} from './src/chess/spellChess';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const COACH_MODEL = 'gemini-4-hydrogen';

// =========================================================================
// SECURITY HELPERS: IP RATE LIMITING, INPUT VALIDATION & ERROR SANITIZATION
// =========================================================================

interface RateBucket {
  timestamps: number[];
}

function getClientIp(req: Request): string {
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function getWsClientIp(req: http.IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const hops = forwarded
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (hops.length > 0) {
      return hops[hops.length - 1].slice(0, 64);
    }
  }
  return (req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function createSlidingWindowLimiter(opts: {
  windowMs: number;
  maxRequests: number;
  message: string;
}) {
  const buckets = new Map<string, RateBucket>();

  const pruneTimer = setInterval(() => {
    const cutoff = Date.now() - opts.windowMs;
    for (const [key, bucket] of buckets.entries()) {
      bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);
      if (bucket.timestamps.length === 0) {
        buckets.delete(key);
      }
    }
  }, Math.min(opts.windowMs, 5 * 60 * 1000));
  pruneTimer.unref?.();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const ip = getClientIp(req);
    const cutoff = now - opts.windowMs;
    const bucket = buckets.get(ip) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= opts.maxRequests) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: opts.message });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(ip, bucket);
    next();
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readBoundedString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function readBoundedStringArray(value: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, maxItems)
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxItemLen))
    .filter(Boolean);
}

function readBoundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function isPlausibleFen(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 15 || trimmed.length > 120) return false;
  const parts = trimmed.split(/\s+/);
  if (parts.length < 4 || parts.length > 6) return false;
  const ranks = parts[0].split('/');
  if (ranks.length !== 8) return false;
  return /^[pnbrqkPNBRQK1-8/]+$/.test(parts[0]) && (parts[1] === 'w' || parts[1] === 'b');
}

function redactPotentialSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED]')
    .replace(/(key|api_key|apikey|token|authorization)=([^&\s]+)/gi, '$1=[REDACTED]');
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('not configured')) {
    return {
      status: 403,
      message:
        'AI Coach could not authenticate with Gemini. Check that GEMINI_API_KEY is set on the server. Local Stockfish analysis remains fully available.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'AI Coach reached the API rate or quota limit. Please retry shortly—all local Stockfish engine evaluations and move classifications continue working without limits.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      message:
        'AI Coach is temporarily busy due to high demand. Please retry in a few seconds—local Stockfish analysis and classifications remain completely unaffected.',
    };
  }
  console.error('[AI Coach Error]', redactPotentialSecrets(raw).slice(0, 300));
  return {
    status: 502,
    message:
      'AI Coach is temporarily unavailable. Please try again shortly—local Stockfish analysis remains fully available.',
  };
}

async function generateCoachText(ai: GoogleGenAI, prompt: string): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: COACH_MODEL,
        contents: prompt,
        config: {
          systemInstruction: COACH_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      return response.text?.trim() || '';
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const isTransient = msg.includes('503') || msg.includes('unavailable') || msg.includes('high demand');
      if (!isTransient || attempt === 2) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt)));
    }
  }
  throw lastErr;
}

const COACH_SYSTEM_INSTRUCTION = `You are a Grandmaster-level personal chess coach for Monarch.
CRITICAL RULES:
1. You are ALWAYS given verified Stockfish 19 engine evaluations (centipawns, mate scores, best moves, and principal variations). NEVER invent engine evaluations, NEVER claim a different move is stronger than Stockfish's top move, and NEVER hallucinate illegal moves.
2. Explain chess concepts clearly in beginner-friendly yet technically accurate language. Focus on *why* a move works or fails: tactics (forks, pins, skewers, discovered attacks, hanging pieces, back-rank threats), king safety, piece activity, pawn structure, center control, and opponent's threats.
3. Be concise, direct, and structured. Avoid filler greetings or markdown clutter. Keep move explanations to 3-5 focused sentences (or short crisp bullet points when comparing continuations).`;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (omitting X-Frame-Options to preserve embedded preview compatibility)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  // Clean JSON error responses for malformed or oversized request bodies
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object') {
      const e = err as { type?: string; status?: number };
      if (e.type === 'entity.too.large' || e.status === 413) {
        res.status(413).json({ error: 'Request payload is too large.' });
        return;
      }
      if (e.type === 'entity.parse.failed' || e.status === 400) {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }
    }
    next(err);
  });

  // Per-IP rate limiters (generous for normal chess study, protective against automated API abuse)
  const healthRateLimiter = createSlidingWindowLimiter({
    windowMs: 60 * 1000,
    maxRequests: 60,
    message: 'Too many requests. Please try again shortly.',
  });
  const coachMinuteLimiter = createSlidingWindowLimiter({
    windowMs: 60 * 1000,
    maxRequests: 15,
    message: 'Too many AI Coach requests. Please wait a moment before trying again.',
  });
  const coachHourlyLimiter = createSlidingWindowLimiter({
    windowMs: 60 * 60 * 1000,
    maxRequests: 120,
    message: 'Hourly AI Coach request limit reached. Local Stockfish analysis remains available.',
  });

  app.get('/api/health', healthRateLimiter, (_req: Request, res: Response) => {
    res.json({
      ok: true,
      coachConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.use('/api/coach', coachMinuteLimiter, coachHourlyLimiter);

  // 1. Explain a specific reviewed move grounded strictly in Stockfish data
  app.post('/api/coach/move', async (req: Request, res: Response) => {
    try {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ error: 'Invalid request payload.' });
        return;
      }

      const san = readBoundedString(req.body.san, 16);
      const fenBefore = readBoundedString(req.body.fenBefore, 120);
      const fenAfter = readBoundedString(req.body.fenAfter, 120);

      if (!san || !isPlausibleFen(fenBefore) || !isPlausibleFen(fenAfter)) {
        res.status(400).json({ error: 'Missing or invalid chess position data (san, fenBefore, fenAfter).' });
        return;
      }

      const moveNumber = readBoundedNumber(req.body.moveNumber, 1, 1, 500);
      const color = req.body.color === 'b' ? 'b' : 'w';
      const classification = readBoundedString(req.body.classification, 40) || 'Move';
      const evalBefore = readBoundedString(req.body.evalBefore, 24) || '0.0';
      const evalAfter = readBoundedString(req.body.evalAfter, 24) || '0.0';
      const cpLoss = readBoundedNumber(req.body.cpLoss, 0, 0, 10000);
      const bestMoveSan = readBoundedString(req.body.bestMoveSan, 16);
      const bestLineSan = readBoundedStringArray(req.body.bestLineSan, 16, 16);
      const openingName = readBoundedString(req.body.openingName, 120);
      const recentMoves = readBoundedStringArray(req.body.recentMoves, 24, 16);
      const opponentThreatLine = readBoundedString(req.body.opponentThreatLine, 120);

      const ai = createGeminiClient();
      const sideLabel = color === 'w' ? 'White' : 'Black';
      const prompt = `Explain ${sideLabel}'s move ${moveNumber}${color === 'w' ? '.' : '...'} ${san} (${classification}).

Verified Stockfish 19 Data:
- Opening context: ${openingName || 'Middlegame / Endgame'}
- Recent moves: ${recentMoves.length ? recentMoves.join(' ') : 'Start of game'}
- FEN before move: ${fenBefore}
- FEN after move: ${fenAfter}
- Evaluation before: ${evalBefore}
- Evaluation after: ${evalAfter}
- Centipawn loss: ${cpLoss} cp
- Stockfish best move: ${bestMoveSan || san}
- Stockfish top continuation: ${bestLineSan.length ? bestLineSan.join(' ') : 'N/A'}
${opponentThreatLine ? `- Opponent best reply after played move: ${opponentThreatLine}` : ''}

Provide a clear coaching explanation covering:
1. Why ${san} earned the "${classification}" rating (concrete tactical or positional reason).
2. What threat, weakness, or missed opportunity exists on the board.
3. If ${bestMoveSan && bestMoveSan !== san ? `${bestMoveSan} was stronger` : 'this was optimal'}, explain the idea behind ${bestMoveSan || san} in plain chess terms.`;

      const explanation = await generateCoachText(ai, prompt);
      res.json({ explanation: explanation || 'No explanation generated.' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Interactive Q&A about the current board position grounded in live Stockfish lines
  app.post('/api/coach/ask', async (req: Request, res: Response) => {
    try {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ error: 'Invalid request payload.' });
        return;
      }

      const question = readBoundedString(req.body.question, 600);
      const fen = readBoundedString(req.body.fen, 120);

      if (!question || !isPlausibleFen(fen)) {
        res.status(400).json({ error: 'A valid question and FEN are required.' });
        return;
      }

      const turn = req.body.turn === 'b' ? 'b' : 'w';
      const openingName = readBoundedString(req.body.openingName, 120);
      const lastMoveSan = readBoundedString(req.body.lastMoveSan, 16);
      const recentMoves = readBoundedStringArray(req.body.recentMoves, 24, 16);
      const rawEngineLines = Array.isArray(req.body.engineLines) ? req.body.engineLines : [];
      const rawHistory = Array.isArray(req.body.conversationHistory) ? req.body.conversationHistory : [];

      const ai = createGeminiClient();
      const formattedLines = rawEngineLines.length
        ? rawEngineLines
            .slice(0, 3)
            .filter(isPlainObject)
            .map((l, idx) => {
              const multipv = readBoundedNumber(l.multipv, idx + 1, 1, 5);
              const evalText = readBoundedString(l.evalText, 24) || '0.0';
              const pvSan = readBoundedStringArray(l.pvSan, 8, 16);
              return `Line ${multipv} (${evalText}): ${pvSan.join(' ')}`;
            })
            .join('\n') || 'Engine calculating...'
        : 'Engine calculating...';

      const priorContext = rawHistory
        .slice(-4)
        .filter(isPlainObject)
        .map((m) => {
          const role = m.role === 'user' ? 'Student' : 'Coach';
          const content = readBoundedString(m.content, 600);
          return content ? `${role}: ${content}` : '';
        })
        .filter(Boolean)
        .join('\n');

      const prompt = `Position Context (Stockfish 19 Verified):
- FEN: ${fen}
- Side to move: ${turn === 'w' ? 'White' : 'Black'}
- Opening: ${openingName || 'Unclassified'}
- Last move played: ${lastMoveSan || 'Starting position'}
- Recent moves: ${recentMoves.length ? recentMoves.join(' ') : 'None'}
- Stockfish Top Lines:
${formattedLines}

${priorContext ? `Recent conversation:\n${priorContext}\n` : ''}
Student question: "${question}"

Answer directly using the exact Stockfish lines and board geometry above. Explain tactical threats, checkmate ideas, opening principles, or strategic plans clearly in 3-6 sentences.`;

      const answer = await generateCoachText(ai, prompt);
      res.json({ answer: answer || 'No response generated.' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Full Game Coaching Report
  app.post('/api/coach/game-summary', async (req: Request, res: Response) => {
    try {
      if (!isPlainObject(req.body) || !Array.isArray(req.body.keyMoments)) {
        res.status(400).json({ error: 'keyMoments array is required.' });
        return;
      }

      const white = readBoundedString(req.body.white, 80) || 'White';
      const black = readBoundedString(req.body.black, 80) || 'Black';
      const result = readBoundedString(req.body.result, 16) || '*';
      const openingName = readBoundedString(req.body.openingName, 120) || 'Unclassified';
      const ecoCode = readBoundedString(req.body.ecoCode, 12);
      const whiteAccuracy = readBoundedNumber(req.body.whiteAccuracy, 0, 0, 100);
      const blackAccuracy = readBoundedNumber(req.body.blackAccuracy, 0, 0, 100);
      const playerColor =
        req.body.playerColor === 'w' || req.body.playerColor === 'b' ? req.body.playerColor : 'both';
      const totalMoves = readBoundedNumber(req.body.totalMoves, 0, 0, 1000);

      const ai = createGeminiClient();
      const momentLines = req.body.keyMoments
        .slice(0, 14)
        .filter(isPlainObject)
        .map((m) => {
          const moveNumber = readBoundedNumber(m.moveNumber, 1, 1, 500);
          const color = m.color === 'b' ? 'b' : 'w';
          const san = readBoundedString(m.san, 16);
          const classification = readBoundedString(m.classification, 32) || 'move';
          const evalBefore = readBoundedString(m.evalBefore, 24) || '0.0';
          const evalAfter = readBoundedString(m.evalAfter, 24) || '0.0';
          const bestMoveSan = readBoundedString(m.bestMoveSan, 16);
          if (!san) return '';
          return `- Move ${moveNumber}${color === 'w' ? '.' : '...'} ${san} [${classification.toUpperCase()}] (${evalBefore} -> ${evalAfter}${bestMoveSan && bestMoveSan !== san ? `, best: ${bestMoveSan}` : ''})`;
        })
        .filter(Boolean)
        .join('\n');

      const perspectiveNote =
        playerColor === 'w'
          ? `Focus your coaching feedback on White (${white}).`
          : playerColor === 'b'
            ? `Focus your coaching feedback on Black (${black}).`
            : 'Provide balanced coaching takeaways for both players.';

      const prompt = `Summarize this Stockfish-reviewed chess game for a student:
- Match: ${white} vs ${black} (${result})
- Opening: ${ecoCode ? `${ecoCode} ` : ''}${openingName}
- Length: ${totalMoves} half-moves
- Accuracy: White ${whiteAccuracy}% | Black ${blackAccuracy}%
- ${perspectiveNote}

Verified Key Moments:
${momentLines || 'Clean game with no major errors.'}

Structure your report with 4 brief headings (plain text, concise bullets):
1. Game Story & Turning Point
2. Opening & Middlegame Review
3. Tactical & Positional Takeaways
4. Top 3 Concrete Focus Areas for Next Game`;

      const summary = await generateCoachText(ai, prompt);
      res.json({ summary: summary || 'Unable to generate summary.' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Cross-Game Personal Weakness & Improvement Coach
  app.post('/api/coach/personal-insights', async (req: Request, res: Response) => {
    try {
      if (!isPlainObject(req.body) || !isPlainObject(req.body.statsSnapshot)) {
        res.status(400).json({ error: 'statsSnapshot is required.' });
        return;
      }

      const serializedSnapshot = JSON.stringify(req.body.statsSnapshot, null, 2);
      if (serializedSnapshot.length > 12_000) {
        res.status(400).json({ error: 'statsSnapshot exceeds maximum allowed size.' });
        return;
      }

      const ai = createGeminiClient();
      const prompt = `You are reviewing a chess student's real Stockfish-analyzed game history. Identify recurring playing weaknesses and provide an actionable improvement plan.

Verified Personal Chess Data:
${serializedSnapshot}

Write a clear, encouraging, data-grounded coaching report with 3 concise sections:
1. Biggest Recurring Weaknesses (cite exact phases, openings, or blunder/miss patterns from the data)
2. Strengths to Keep Building On
3. Concrete 7-Day Study & Practice Plan (specific drills matching their actual error profile)`;

      const report = await generateCoachText(ai, prompt);
      res.json({ report: report || 'Unable to generate coaching insights.' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Opening & Full-Game Sparring Coach: explains WHY the sparring opponent played its move,
  // what benefit/threat it creates, and how the student's 2-3 verified candidate replies shift strategy.
  app.post('/api/coach/opening-move', async (req: Request, res: Response) => {
    try {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ error: 'Invalid request payload.' });
        return;
      }

      const coachMoveSan = readBoundedString(req.body.coachMoveSan, 16);
      const fenAfter = readBoundedString(req.body.fenAfter, 120);

      if (!coachMoveSan || !isPlausibleFen(fenAfter)) {
        res.status(400).json({ error: 'coachMoveSan and valid fenAfter are required.' });
        return;
      }

      const openingName = readBoundedString(req.body.openingName, 120) || 'chess';
      const phase = readBoundedString(req.body.phase, 32) || 'opening';
      const coachColor = req.body.coachColor === 'w' ? 'w' : 'b';
      const fenBefore = isPlausibleFen(req.body.fenBefore) ? req.body.fenBefore.trim() : 'N/A';
      const moveHistory = readBoundedStringArray(req.body.moveHistory, 200, 16);
      const evalAfter = readBoundedString(req.body.evalAfter, 24) || '0.0';
      const bookHint = readBoundedString(req.body.bookHint, 400);
      const rawCandidates = Array.isArray(req.body.candidateLines) ? req.body.candidateLines : [];

      const ai = createGeminiClient();
      const coachSide = coachColor === 'w' ? 'White' : 'Black';
      const studentSide = coachColor === 'w' ? 'Black' : 'White';
      const formattedCandidates = rawCandidates.length
        ? rawCandidates
            .slice(0, 3)
            .filter(isPlainObject)
            .map((c, i) => {
              const san = readBoundedString(c.san, 16);
              const evalText = readBoundedString(c.evalText, 24) || '0.0';
              const pvSan = readBoundedStringArray(c.pvSan, 6, 16);
              return san ? `Candidate ${i + 1}: ${san} (Eval ${evalText}) — line: ${pvSan.join(' ')}` : '';
            })
            .filter(Boolean)
            .join('\n') || 'None provided'
        : 'None provided';

      const prompt = `You are playing a live teaching game as ${coachSide} against your student (${studentSide}) to teach the ${openingName} opening and full-game strategy.

Current Phase: ${phase}
Move you (${coachSide}) just played: ${coachMoveSan}
Move history so far: ${moveHistory.length ? moveHistory.join(' ') : coachMoveSan}
FEN before your move: ${fenBefore}
FEN after your move: ${fenAfter}
Verified Stockfish Evaluation after your move: ${evalAfter}
${bookHint ? `Opening Book Context: ${bookHint}` : ''}

Verified Legal Candidate Replies for ${studentSide} (from Stockfish MultiPV — ONLY explain these exact moves):
${formattedCandidates}

Explain clearly in friendly, practical, beginner-accessible chess language:
1. "whyPlayed": Why you (${coachSide}) just played ${coachMoveSan} (2-3 crisp sentences, first-person as the sparring coach, e.g. "I played ${coachMoveSan} to...").
2. "advantageGained": What concrete benefit, square control, piece activity, or threat this move gives you (1-2 clear sentences).
3. "strategyNote": What strategic idea or turning point matters right now for ${studentSide} (1-2 sentences).
4. "candidateIdeas": For EACH verified candidate reply listed above for ${studentSide}, provide its exact "san", a short 2-3 word "style" label (e.g. "Sharp Attack", "Solid Defense", "Central Strike"), and a 1-sentence "idea" explaining how choosing that move steers the game's strategy differently.`;

      let lastErr: unknown;
      let rawText = '';
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: COACH_MODEL,
            contents: prompt,
            config: {
              systemInstruction: COACH_SYSTEM_INSTRUCTION,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  whyPlayed: { type: Type.STRING },
                  advantageGained: { type: Type.STRING },
                  strategyNote: { type: Type.STRING },
                  candidateIdeas: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        san: { type: Type.STRING },
                        style: { type: Type.STRING },
                        idea: { type: Type.STRING },
                      },
                      required: ['san', 'style', 'idea'],
                    },
                  },
                },
                required: ['whyPlayed', 'advantageGained', 'strategyNote', 'candidateIdeas'],
              },
            },
          });
          rawText = response.text?.trim() || '';
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
          const isTransient = msg.includes('503') || msg.includes('unavailable') || msg.includes('high demand');
          if (!isTransient || attempt === 2) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt)));
        }
      }

      if (!rawText && lastErr) throw lastErr;
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // =========================================================================
  // REAL-TIME MULTIPLAYER ROOMS (Pass & Play Online — Classic & Spell Chess)
  // =========================================================================
  interface RoomPlayer {
    token: string;
    name: string;
    ws: WebSocket | null;
    connected: boolean;
    ready: boolean;
    loadout: SpellId[];
  }

  interface OnlineRoom {
    code: string;
    hostToken: string;
    mode: MatchRulesMode;
    timeControl: TimeControlConfig | null;
    clock: MatchClockState | null;
    clockPaused: boolean;
    phase: 'lobby' | 'playing' | 'finished';
    players: { w: RoomPlayer | null; b: RoomPlayer | null };
    game: SpellGameState | null;
    previousGame: SpellGameState | null;
    drawOfferBy: 'w' | 'b' | null;
    rematchRequested: { w: boolean; b: boolean };
    lastActionSound?: 'move' | 'capture' | 'castle' | 'check' | 'spell' | 'end';
    updatedAt: number;
  }

  function sanitizeTimeControl(raw: unknown): TimeControlConfig | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const baseMs = Number(obj.baseMs);
    const incrementMs = Number(obj.incrementMs ?? 0);
    if (!Number.isFinite(baseMs) || baseMs <= 0) return null;
    const clampedBase = Math.max(30_000, Math.min(180 * 60_000, Math.round(baseMs)));
    const clampedInc = Number.isFinite(incrementMs)
      ? Math.max(0, Math.min(60_000, Math.round(incrementMs)))
      : 0;
    return { baseMs: clampedBase, incrementMs: clampedInc };
  }

  function syncRoomClock(room: OnlineRoom, now = Date.now()): boolean {
    if (
      room.phase !== 'playing' ||
      room.clockPaused ||
      !room.game ||
      room.game.status !== 'active' ||
      !room.clock ||
      !room.clock.activeTurn
    ) {
      return false;
    }
    const active = room.clock.activeTurn;
    const elapsed = Math.max(0, now - room.clock.lastUpdatedAt);
    if (active === 'w') {
      room.clock.wMs = Math.max(0, room.clock.wMs - elapsed);
    } else {
      room.clock.bMs = Math.max(0, room.clock.bMs - elapsed);
    }
    room.clock.lastUpdatedAt = now;

    const remaining = active === 'w' ? room.clock.wMs : room.clock.bMs;
    if (remaining <= 0) {
      const winner = active === 'w' ? 'b' : 'w';
      const loserName = room.players[active]?.name ?? (active === 'w' ? 'White' : 'Black');
      room.game = {
        ...room.game,
        status: 'timeout',
        winner,
        winReason: `${loserName} ran out of time.`,
      };
      room.phase = 'finished';
      room.drawOfferBy = null;
      room.clock.activeTurn = null;
      room.lastActionSound = 'end';
      return true;
    }
    return false;
  }

  const rooms = new Map<string, OnlineRoom>();
  const socketToRoom = new Map<WebSocket, { code: string; color: 'w' | 'b' }>();

  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function generateRoomCode(): string {
    for (let attempt = 0; attempt < 25; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
      }
      if (!rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  function sanitizeName(raw: unknown, fallback: string): string {
    if (typeof raw !== 'string') return fallback;
    const trimmed = raw.trim().slice(0, 24);
    return trimmed || fallback;
  }

  function sendJson(ws: WebSocket | null, payload: unknown) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastRoomState(room: OnlineRoom) {
    const now = Date.now();
    room.updatedAt = now;
    for (const color of ['w', 'b'] as const) {
      const seat = room.players[color];
      if (!seat?.ws || seat.ws.readyState !== WebSocket.OPEN) continue;

      const gameForViewer = room.game ? maskStateForViewer(room.game, color) : null;
      const prevGameForViewer = room.previousGame
        ? maskStateForViewer(room.previousGame, color)
        : null;
      sendJson(seat.ws, {
        type: 'room:state',
        room: {
          code: room.code,
          isHost: seat.token === room.hostToken,
          mode: room.mode,
          timeControl: room.timeControl,
          clock: room.clock,
          clockPaused: room.clockPaused,
          serverNow: now,
          phase: room.phase,
          yourColor: color,
          players: {
            w: room.players.w
              ? {
                  name: room.players.w.name,
                  connected: room.players.w.connected,
                  ready: room.players.w.ready,
                  loadoutCount: room.players.w.loadout.length,
                  isHost: room.players.w.token === room.hostToken,
                }
              : null,
            b: room.players.b
              ? {
                  name: room.players.b.name,
                  connected: room.players.b.connected,
                  ready: room.players.b.ready,
                  loadoutCount: room.players.b.loadout.length,
                  isHost: room.players.b.token === room.hostToken,
                }
              : null,
          },
          yourLoadout: seat.loadout,
          rematchRequested: room.rematchRequested,
          drawOfferBy: room.drawOfferBy,
          game: gameForViewer,
          previousGame: prevGameForViewer,
          lastActionSound: room.lastActionSound,
        },
      });
    }
    room.lastActionSound = undefined;
  }

  // Server-authoritative timeout checker (ticks active unpaused timed rooms every 500ms)
  const clockCheckInterval = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.phase === 'playing' && !room.clockPaused && room.clock?.activeTurn) {
        if (syncRoomClock(room, now)) {
          broadcastRoomState(room);
        }
      }
    }
  }, 500);
  clockCheckInterval.unref?.();

  const MAX_ACTIVE_ROOMS = 500;
  const roomCreateBuckets = new Map<string, number[]>();

  // Clean up stale empty rooms (preserve unfinished active matches for 24h so both players can continue later)
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      const anyConnected = Boolean(room.players.w?.connected || room.players.b?.connected);
      const ttlMs =
        room.phase === 'playing' && room.game?.status === 'active'
          ? 24 * 60 * 60 * 1000
          : 30 * 60 * 1000;
      if (!anyConnected && now - room.updatedAt > ttlMs) {
        rooms.delete(code);
      }
    }
    for (const [ip, timestamps] of roomCreateBuckets.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < 10 * 60 * 1000);
      if (fresh.length === 0) roomCreateBuckets.delete(ip);
      else roomCreateBuckets.set(ip, fresh);
    }
  }, 10 * 60 * 1000);
  cleanupInterval.unref?.();

  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws/play',
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws, req) => {
    const clientIp = getWsClientIp(req);
    let msgTimestamps: number[] = [];

    ws.on('message', (rawBuf) => {
      const now = Date.now();
      msgTimestamps = msgTimestamps.filter((ts) => now - ts < 10_000);
      if (msgTimestamps.length >= 40) {
        sendJson(ws, { type: 'room:error', message: 'Too many actions. Please slow down briefly.' });
        return;
      }
      msgTimestamps.push(now);

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawBuf.toString('utf8'));
      } catch {
        sendJson(ws, { type: 'room:error', message: 'Invalid message format.' });
        return;
      }
      if (!isPlainObject(parsed)) {
        sendJson(ws, { type: 'room:error', message: 'Invalid message format.' });
        return;
      }
      const msg = parsed;

      const type = msg.type;
      if (type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (type === 'room:create') {
        if (rooms.size >= MAX_ACTIVE_ROOMS) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Server room capacity reached. Please try again shortly.',
          });
          return;
        }
        const recentCreates = (roomCreateBuckets.get(clientIp) ?? []).filter(
          (ts) => now - ts < 10 * 60 * 1000
        );
        if (recentCreates.length >= 20) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Too many rooms created recently. Please wait a few minutes.',
          });
          return;
        }
        recentCreates.push(now);
        roomCreateBuckets.set(clientIp, recentCreates);

        // Detach any prior room binding for this socket
        const prev = socketToRoom.get(ws);
        if (prev) {
          const prevRoom = rooms.get(prev.code);
          const prevSeat = prevRoom?.players[prev.color];
          if (prevSeat && prevSeat.ws === ws) {
            prevSeat.connected = false;
            prevSeat.ws = null;
            if (prevRoom) broadcastRoomState(prevRoom);
          }
          socketToRoom.delete(ws);
        }

        const code = generateRoomCode();
        const mode: MatchRulesMode = msg.mode === 'spells' ? 'spells' : 'classic';
        const timeControl = sanitizeTimeControl(msg.timeControl);
        const loadout = Array.isArray(msg.loadout)
          ? sanitizeLoadout(msg.loadout as SpellId[])
          : DEFAULT_SPELL_LOADOUT;
        const token = crypto.randomBytes(16).toString('hex');
        const creatorColor: 'w' | 'b' = crypto.randomInt(0, 2) === 0 ? 'w' : 'b';
        const creatorPlayer: RoomPlayer = {
          token,
          name: sanitizeName(msg.playerName, 'Player 1'),
          ws,
          connected: true,
          ready: false,
          loadout,
        };

        const room: OnlineRoom = {
          code,
          hostToken: token,
          mode,
          timeControl,
          clock: null,
          clockPaused: false,
          phase: 'lobby',
          players: {
            w: creatorColor === 'w' ? creatorPlayer : null,
            b: creatorColor === 'b' ? creatorPlayer : null,
          },
          game: null,
          previousGame: null,
          drawOfferBy: null,
          rematchRequested: { w: false, b: false },
          updatedAt: Date.now(),
        };

        rooms.set(code, room);
        socketToRoom.set(ws, { code, color: creatorColor });
        sendJson(ws, { type: 'room:joined', code, color: creatorColor, playerToken: token });
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:join') {
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, {
            type: 'room:error',
            message: `Room "${code || '?'}" not found. Double-check the 6-character code.`,
          });
          return;
        }

        const requestedName = sanitizeName(msg.playerName, '').toLowerCase();

        // If this is an unfinished active match and a disconnected player returns by code with the same username, restore their seat!
        if (room.phase === 'playing' && requestedName) {
          const resumeColor: 'w' | 'b' | null =
            room.players.w &&
            !room.players.w.connected &&
            room.players.w.name.toLowerCase() === requestedName
              ? 'w'
              : room.players.b &&
                  !room.players.b.connected &&
                  room.players.b.name.toLowerCase() === requestedName
                ? 'b'
                : null;
          if (resumeColor) {
            const seat = room.players[resumeColor]!;
            seat.ws = ws;
            seat.connected = true;
            socketToRoom.set(ws, { code, color: resumeColor });
            if (room.players.w?.connected && room.players.b?.connected && room.clockPaused) {
              room.clockPaused = false;
              if (room.clock) room.clock.lastUpdatedAt = Date.now();
            }
            sendJson(ws, { type: 'room:joined', code, color: resumeColor, playerToken: seat.token });
            broadcastRoomState(room);
            return;
          }
        }

        // Find the open seat (never overwriting an active player)
        let joinColor: 'w' | 'b' | null = null;
        if (!room.players.w) {
          joinColor = 'w';
        } else if (!room.players.b) {
          joinColor = 'b';
        } else if (
          room.phase === 'lobby' &&
          !room.players.w.connected &&
          room.players.w.token !== room.hostToken
        ) {
          joinColor = 'w';
        } else if (
          room.phase === 'lobby' &&
          !room.players.b.connected &&
          room.players.b.token !== room.hostToken
        ) {
          joinColor = 'b';
        }

        if (!joinColor) {
          sendJson(ws, {
            type: 'room:error',
            message: 'This room already has two active players.',
          });
          return;
        }

        const loadout = Array.isArray(msg.loadout)
          ? sanitizeLoadout(msg.loadout as SpellId[])
          : DEFAULT_SPELL_LOADOUT;
        const token = crypto.randomBytes(16).toString('hex');
        room.players[joinColor] = {
          token,
          name: sanitizeName(msg.playerName, 'Player 2'),
          ws,
          connected: true,
          ready: false,
          loadout,
        };
        socketToRoom.set(ws, { code, color: joinColor });
        sendJson(ws, { type: 'room:joined', code, color: joinColor, playerToken: token });
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:rejoin') {
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const token = typeof msg.playerToken === 'string' ? msg.playerToken : '';
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: 'Room has expired.' });
          return;
        }
        const matchedColor: 'w' | 'b' | null =
          room.players.w?.token === token
            ? 'w'
            : room.players.b?.token === token
              ? 'b'
              : null;
        if (!matchedColor) {
          sendJson(ws, { type: 'room:error', message: 'Could not restore room seat.' });
          return;
        }
        const seat = room.players[matchedColor]!;
        seat.ws = ws;
        seat.connected = true;
        socketToRoom.set(ws, { code, color: matchedColor });
        if (
          room.phase === 'playing' &&
          room.players.w?.connected &&
          room.players.b?.connected &&
          room.clockPaused
        ) {
          room.clockPaused = false;
          if (room.clock) room.clock.lastUpdatedAt = Date.now();
        }
        sendJson(ws, { type: 'room:joined', code, color: matchedColor, playerToken: token });
        broadcastRoomState(room);
        return;
      }

      // All remaining actions require an active room seat
      const binding = socketToRoom.get(ws);
      if (!binding) {
        sendJson(ws, { type: 'room:error', message: 'You are not in an active room.' });
        return;
      }
      const room = rooms.get(binding.code);
      if (!room) {
        sendJson(ws, { type: 'room:error', message: 'Room no longer exists.' });
        return;
      }
      const seat = room.players[binding.color];
      if (!seat) return;

      if (type === 'room:set_mode') {
        if (seat.token !== room.hostToken || room.phase !== 'lobby') return;
        room.mode = msg.mode === 'spells' ? 'spells' : 'classic';
        if (room.players.w) room.players.w.ready = false;
        if (room.players.b) room.players.b.ready = false;
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:set_time_control') {
        if (seat.token !== room.hostToken || room.phase !== 'lobby') return;
        room.timeControl = sanitizeTimeControl(msg.timeControl);
        if (room.players.w) room.players.w.ready = false;
        if (room.players.b) room.players.b.ready = false;
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:update_loadout') {
        if (room.phase !== 'lobby') return;
        if (Array.isArray(msg.loadout)) {
          seat.loadout = sanitizeLoadout(msg.loadout as SpellId[]);
          seat.ready = false;
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'room:ready') {
        if (room.phase !== 'lobby') return;
        seat.ready = Boolean(msg.ready);

        // Start game automatically once both players are joined and ready — with a fair 50/50 random side draw!
        if (room.players.w?.ready && room.players.b?.ready) {
          if (crypto.randomInt(0, 2) === 1) {
            const prevWhite = room.players.w;
            const prevBlack = room.players.b;
            room.players.w = prevBlack;
            room.players.b = prevWhite;
            if (room.players.w.ws) {
              socketToRoom.set(room.players.w.ws, { code: room.code, color: 'w' });
            }
            if (room.players.b.ws) {
              socketToRoom.set(room.players.b.ws, { code: room.code, color: 'b' });
            }
          }

          room.game = createInitialGameState(
            room.mode,
            room.players.w.loadout,
            room.players.b.loadout
          );
          room.previousGame = null;
          room.drawOfferBy = null;
          room.phase = 'playing';
          room.clockPaused = false;
          room.rematchRequested = { w: false, b: false };
          room.clock = room.timeControl
            ? {
                wMs: room.timeControl.baseMs,
                bMs: room.timeControl.baseMs,
                activeTurn: 'w',
                lastUpdatedAt: Date.now(),
              }
            : null;
          room.lastActionSound = 'move';
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:move') {
        if (room.phase !== 'playing' || !room.game) return;
        if (syncRoomClock(room)) {
          broadcastRoomState(room);
          return;
        }
        if (room.game.turn !== binding.color) {
          sendJson(ws, { type: 'room:error', message: 'Wait for your turn.' });
          return;
        }
        const from = typeof msg.from === 'string' ? msg.from : '';
        const to = typeof msg.to === 'string' ? msg.to : '';
        const movingPiece = room.game.board[from];
        if (!movingPiece || movingPiece.color !== binding.color) {
          sendJson(ws, { type: 'room:error', message: 'You can only move your own pieces.' });
          return;
        }
        const promo =
          msg.promotion === 'r' || msg.promotion === 'b' || msg.promotion === 'n'
            ? msg.promotion
            : 'q';

        const result = applyStandardMove(room.game, from, to, promo);
        if (!result) {
          sendJson(ws, { type: 'room:error', message: 'Illegal move.' });
          return;
        }
        room.previousGame = room.game;
        room.game = result.state;
        room.drawOfferBy = null;
        if (room.clock && room.timeControl) {
          if (binding.color === 'w') room.clock.wMs += room.timeControl.incrementMs;
          else room.clock.bMs += room.timeControl.incrementMs;
          room.clock.lastUpdatedAt = Date.now();
          room.clock.activeTurn = room.game.status === 'active' ? room.game.turn : null;
        }
        if (room.game.status !== 'active') {
          room.phase = 'finished';
          room.lastActionSound = 'end';
        } else if (result.isCheck) {
          room.lastActionSound = 'check';
        } else if (result.isCastle) {
          room.lastActionSound = 'castle';
        } else if (result.isCapture) {
          room.lastActionSound = 'capture';
        } else {
          room.lastActionSound = 'move';
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:spell') {
        if (room.phase !== 'playing' || !room.game || room.mode !== 'spells') return;
        if (syncRoomClock(room)) {
          broadcastRoomState(room);
          return;
        }
        if (room.game.turn !== binding.color) {
          sendJson(ws, { type: 'room:error', message: 'Wait for your turn.' });
          return;
        }
        const spellId = msg.spellId as SpellId;
        if (!room.game.loadout[binding.color].includes(spellId)) {
          sendJson(ws, { type: 'room:error', message: 'You can only cast your own spells.' });
          return;
        }
        const sq1 = typeof msg.sq1 === 'string' ? msg.sq1 : '';
        const sq2 = typeof msg.sq2 === 'string' ? msg.sq2 : undefined;

        const result = applySpellCast(room.game, spellId, sq1, sq2);
        if (!result) {
          sendJson(ws, { type: 'room:error', message: 'Cannot cast that spell on the selected target.' });
          return;
        }
        room.previousGame = room.game;
        room.game = result.state;
        room.drawOfferBy = null;
        if (room.clock && room.timeControl) {
          if (binding.color === 'w') room.clock.wMs += room.timeControl.incrementMs;
          else room.clock.bMs += room.timeControl.incrementMs;
          room.clock.lastUpdatedAt = Date.now();
          room.clock.activeTurn = room.game.status === 'active' ? room.game.turn : null;
        }
        if (room.game.status !== 'active') {
          room.phase = 'finished';
          room.lastActionSound = 'end';
        } else if (result.isCheck) {
          room.lastActionSound = 'check';
        } else {
          room.lastActionSound = 'spell';
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:offer_draw') {
        if (room.phase !== 'playing' || !room.game || room.game.status !== 'active') return;
        if (room.drawOfferBy === binding.color) return;
        if (room.drawOfferBy && room.drawOfferBy !== binding.color) {
          room.game = {
            ...room.game,
            status: 'draw',
            winner: null,
            winReason: 'Draw by mutual agreement.',
          };
          room.phase = 'finished';
          room.drawOfferBy = null;
          if (room.clock) room.clock.activeTurn = null;
          room.lastActionSound = 'end';
        } else {
          room.drawOfferBy = binding.color;
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:respond_draw') {
        if (room.phase !== 'playing' || !room.game || room.game.status !== 'active') return;
        if (!room.drawOfferBy || room.drawOfferBy === binding.color) return;
        if (Boolean(msg.accept)) {
          room.game = {
            ...room.game,
            status: 'draw',
            winner: null,
            winReason: 'Draw by mutual agreement.',
          };
          room.phase = 'finished';
          room.drawOfferBy = null;
          if (room.clock) room.clock.activeTurn = null;
          room.lastActionSound = 'end';
        } else {
          room.drawOfferBy = null;
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:resign') {
        if (room.phase !== 'playing' || !room.game) return;
        const winner = binding.color === 'w' ? 'b' : 'w';
        room.game = {
          ...room.game,
          status: 'resigned',
          winner,
          winReason: `${binding.color === 'w' ? 'White' : 'Black'} resigned.`,
        };
        room.phase = 'finished';
        room.drawOfferBy = null;
        if (room.clock) room.clock.activeTurn = null;
        room.lastActionSound = 'end';
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:rematch') {
        if (room.phase !== 'finished') return;
        room.rematchRequested[binding.color] = true;
        if (room.rematchRequested.w && room.rematchRequested.b && room.players.w && room.players.b) {
          // Return to lobby so players can keep or tweak their 3 spells & clock before rematch
          room.phase = 'lobby';
          room.game = null;
          room.previousGame = null;
          room.clock = null;
          room.drawOfferBy = null;
          room.players.w.ready = false;
          room.players.b.ready = false;
          room.rematchRequested = { w: false, b: false };
        }
        broadcastRoomState(room);
        return;
      }
    });

    ws.on('close', () => {
      const binding = socketToRoom.get(ws);
      if (!binding) return;
      socketToRoom.delete(ws);
      const room = rooms.get(binding.code);
      if (!room) return;
      const seat = room.players[binding.color];
      if (seat && seat.ws === ws) {
        // Freeze remaining time cleanly and pause clock if an active match is left unfinished
        if (room.phase === 'playing' && room.game?.status === 'active') {
          syncRoomClock(room);
          if (room.phase === 'playing' && room.clock) {
            room.clockPaused = true;
          }
        }
        seat.connected = false;
        seat.ws = null;
        broadcastRoomState(room);
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Monarch server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
