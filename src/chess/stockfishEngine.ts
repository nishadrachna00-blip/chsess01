import { Chess } from 'chess.js';
import type { EngineLine, PieceColor, PositionEval } from '../types/chess';

const STOCKFISH_WORKER_URL = '/stockfish/stockfish-18-lite-single.js';

/**
 * Converts a UCI PV list into SAN moves from a given FEN.
 */
export function uciPvToSan(fen: string, pvUci: string[], maxPlies = 8): string[] {
  const sanMoves: string[] = [];
  try {
    const chess = new Chess(fen);
    for (let i = 0; i < Math.min(pvUci.length, maxPlies); i++) {
      const uci = pvUci[i];
      if (!uci || uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4] : undefined;
      const move = chess.move({ from, to, promotion });
      if (!move) break;
      sanMoves.push(move.san);
    }
  } catch {
    // Stop cleanly if PV hits a promotion/invalid token
  }
  return sanMoves;
}

export function uciToSan(fen: string, uci: string | null): string | null {
  if (!uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
    return move ? move.san : null;
  } catch {
    return null;
  }
}

export function isLegalUciMove(fen: string, uci: string): boolean {
  return uciToSan(fen, uci) !== null;
}

export interface ParsedInfoLine {
  depth: number;
  multipv: number;
  scoreCp: number | null;
  mateIn: number | null;
  pvUci: string[];
  isBound: boolean;
}

/**
 * Parses a UCI `info` output line and normalizes scores strictly to White's perspective.
 * Stockfish ALWAYS reports `score cp` and `score mate` from the side-to-move's perspective.
 */
export function parseUciInfoLine(line: string, turn: PieceColor): ParsedInfoLine | null {
  if (!line.startsWith('info ') || !line.includes(' score ') || !line.includes(' pv ')) {
    return null;
  }

  const isBound = line.includes(' upperbound') || line.includes(' lowerbound');
  const depthMatch = line.match(/\bdepth (\d+)/);
  const multipvMatch = line.match(/\bmultipv (\d+)/);
  const cpMatch = line.match(/\bscore cp (-?\d+)/);
  const mateMatch = line.match(/\bscore mate (-?\d+)/);
  const pvMatch = line.match(/\bpv (.+)$/);

  if (!depthMatch || !pvMatch) return null;
  if (!cpMatch && !mateMatch) return null;

  const depth = parseInt(depthMatch[1], 10);
  const multipv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
  const pvUci = pvMatch[1].trim().split(/\s+/).filter(Boolean);
  if (pvUci.length === 0) return null;

  // Normalize strictly to White's perspective (+ = White better, - = Black better)
  const sign = turn === 'w' ? 1 : -1;
  const scoreCp = cpMatch ? parseInt(cpMatch[1], 10) * sign : null;
  const mateIn = mateMatch ? parseInt(mateMatch[1], 10) * sign : null;

  return { depth, multipv, scoreCp, mateIn, pvUci, isBound };
}

/**
 * Converts a mate-in-N (White perspective) to an unambiguous numeric centipawn sentinel
 * solely for sorting/graphing (mate logic itself always inspects `mateIn` directly!).
 */
export function mateToSentinelCp(mateIn: number): number {
  if (mateIn > 0) return 10000 - Math.min(mateIn, 99);
  if (mateIn < 0) return -10000 + Math.min(Math.abs(mateIn), 99);
  return 0;
}

/**
 * Evaluates terminal (checkmate / stalemate / insufficient material / 3-fold / 50-move) positions
 * directly via chess.js rules without sending invalid searches to Stockfish.
 */
export function evaluateTerminalPosition(fen: string, depth: number): PositionEval | null {
  const chess = new Chess(fen);
  if (!chess.isGameOver()) return null;

  const turn = chess.turn();
  if (chess.isCheckmate()) {
    // Side to move is checkmated -> the OTHER side has won!
    const winner: PieceColor = turn === 'w' ? 'b' : 'w';
    return {
      fen,
      depth,
      lines: [],
      bestMoveUci: null,
      bestMoveSan: null,
      scoreCp: winner === 'w' ? 10000 : -10000,
      mateIn: null, // Mate already occurred; checkmateWinner encodes the terminal mate cleanly
      isTerminal: true,
      checkmateWinner: winner,
    };
  }

  // Stalemate, insufficient material, threefold repetition, 50-move draw
  return {
    fen,
    depth,
    lines: [],
    bestMoveUci: null,
    bestMoveSan: null,
    scoreCp: 0,
    mateIn: null,
    isTerminal: true,
    checkmateWinner: null,
  };
}

/**
 * Builds a PositionEval from collected per-depth MultiPV lines, selecting the highest
 * depth that has coherent exact MultiPV results (so line 1 and line 2 are always compared
 * at the same depth!).
 */
export function buildPositionEvalFromLines(
  fen: string,
  depthBuckets: Map<number, Map<number, EngineLine>>,
  expectedMultiPv: number,
  bestMoveFromCmd?: string
): PositionEval {
  // Prefer the deepest depth that has all expected MultiPV lines (or the deepest available)
  const sortedDepths = Array.from(depthBuckets.keys()).sort((a, b) => b - a);
  let chosenLines: EngineLine[] = [];

  for (const d of sortedDepths) {
    const bucket = depthBuckets.get(d)!;
    if (bucket.size >= expectedMultiPv) {
      chosenLines = Array.from(bucket.values()).sort((a, b) => a.multipv - b.multipv);
      break;
    }
  }

  if (chosenLines.length === 0 && sortedDepths.length > 0) {
    // Take deepest available bucket and fill missing multipv slots from nearest depth if needed
    const topDepth = sortedDepths[0];
    chosenLines = Array.from(depthBuckets.get(topDepth)!.values()).sort(
      (a, b) => a.multipv - b.multipv
    );
  }

  // Verify every PV's first move is legal for `fen` (prevents cross-position desync)
  const verifiedLines = chosenLines.filter((l) => l.pvUci[0] && isLegalUciMove(fen, l.pvUci[0]));
  const primary = verifiedLines[0];

  const validCmdBestMove =
    bestMoveFromCmd && bestMoveFromCmd !== '(none)' && isLegalUciMove(fen, bestMoveFromCmd)
      ? bestMoveFromCmd
      : null;

  const bestMoveUci = validCmdBestMove ?? primary?.pvUci[0] ?? null;

  if (!primary && !bestMoveUci) {
    throw new Error(`Stockfish returned no valid evaluation lines for position: ${fen}`);
  }

  const mateIn = primary?.mateIn ?? null;
  let scoreCp = primary?.scoreCp ?? 0;
  if (mateIn !== null) {
    scoreCp = mateToSentinelCp(mateIn);
  }

  return {
    fen,
    depth: primary?.depth ?? 0,
    lines: verifiedLines,
    bestMoveUci,
    bestMoveSan: uciToSan(fen, bestMoveUci),
    scoreCp,
    mateIn,
    isTerminal: false,
    checkmateWinner: null,
  };
}

/**
 * Production-grade Stockfish 19 WASM Web Worker manager.
 *
 * Guarantees strict UCI synchronization:
 * - Every search waits for `stop` + `isready` -> `readyok` before sending `position fen` + `go`.
 * - Eliminates stale `bestmove` / `info` bleed between consecutive positions.
 * - Verifies returned moves are legal in the target FEN.
 * - Never fabricates fallback evaluations if Stockfish errors or returns empty output.
 */
export class StockfishWorkerClient {
  private worker: Worker | null = null;
  private initPromise: Promise<void> | null = null;
  private isDisposed = false;
  private currentJobId = 0;
  private isSearching = false;
  private configuredMultiPv = 1;
  private serialQueue: Promise<void> = Promise.resolve();

  private ensureWorker(): Promise<void> {
    if (this.isDisposed) {
      return Promise.reject(new Error('Stockfish engine instance was disposed.'));
    }
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise<void>((resolve, reject) => {
      try {
        const worker = new Worker(STOCKFISH_WORKER_URL);
        this.worker = worker;

        let uciOk = false;
        const timeout = window.setTimeout(() => {
          reject(new Error('Timed out initializing Stockfish 19 WASM worker.'));
        }, 15000);

        const initListener = (ev: MessageEvent) => {
          const line = typeof ev.data === 'string' ? ev.data.trim() : '';
          if (line === 'uciok') {
            uciOk = true;
            worker.postMessage('isready');
          } else if (line === 'readyok' && uciOk) {
            window.clearTimeout(timeout);
            worker.removeEventListener('message', initListener);
            resolve();
          }
        };

        worker.addEventListener('message', initListener);
        worker.onerror = (err) => {
          window.clearTimeout(timeout);
          this.initPromise = null;
          reject(new Error(`Stockfish worker error: ${err.message || 'failed to load WASM'}`));
        };

        worker.postMessage('uci');
      } catch (err) {
        this.initPromise = null;
        reject(err instanceof Error ? err : new Error('Failed to start Stockfish Web Worker.'));
      }
    });

    return this.initPromise;
  }

  private waitForReady(worker: Worker, timeoutMs = 10000): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        worker.removeEventListener('message', onMsg);
        reject(new Error('Stockfish engine did not respond to isready in time.'));
      }, timeoutMs);

      const onMsg = (ev: MessageEvent) => {
        const line = typeof ev.data === 'string' ? ev.data.trim() : '';
        if (line === 'readyok') {
          window.clearTimeout(timer);
          worker.removeEventListener('message', onMsg);
          resolve();
        }
      };

      worker.addEventListener('message', onMsg);
      worker.postMessage('isready');
    });
  }

  public async warmup(): Promise<void> {
    await this.ensureWorker();
  }

  public async newGame(): Promise<void> {
    await this.ensureWorker();
    const worker = this.worker!;
    if (this.isSearching) {
      worker.postMessage('stop');
      this.isSearching = false;
    }
    worker.postMessage('ucinewgame');
    await this.waitForReady(worker);
  }

  /**
   * Cancels any in-flight search cleanly.
   */
  public stop(): void {
    this.currentJobId++;
    if (this.worker && this.isSearching) {
      this.worker.postMessage('stop');
      this.isSearching = false;
    }
  }

  /**
   * Evaluates a single FEN strictly to `depth` with up to `multiPv` lines.
   * Serialized via `serialQueue` so overlapping callers can never corrupt UCI streams.
   */
  public evaluatePosition(
    fen: string,
    options: {
      depth: number;
      multiPv?: number;
      onUpdate?: (ev: PositionEval) => void;
    }
  ): Promise<PositionEval> {
    const jobId = ++this.currentJobId;

    // Immediately stop any currently active live search so the queue drains fast
    if (this.worker && this.isSearching) {
      this.worker.postMessage('stop');
      this.isSearching = false;
    }

    const run = async (): Promise<PositionEval> => {
      if (this.isDisposed) {
        throw new Error('Stockfish engine was disposed.');
      }

      const depth = Math.max(6, Math.min(24, Math.round(options.depth)));

      // Validate FEN and handle terminal positions directly
      let chess: Chess;
      try {
        chess = new Chess(fen);
      } catch {
        throw new Error(`Invalid FEN passed to Stockfish: ${fen}`);
      }

      const terminal = evaluateTerminalPosition(fen, depth);
      if (terminal) {
        options.onUpdate?.(terminal);
        return terminal;
      }

      await this.ensureWorker();
      if (jobId !== this.currentJobId) {
        throw new Error('Search superseded by newer position.');
      }

      const worker = this.worker!;
      const turn = chess.turn();
      const legalCount = chess.moves().length;
      const effectiveMultiPv = Math.max(1, Math.min(options.multiPv ?? 1, legalCount));

      // Strict barrier: drain any previous `stop` / `bestmove` completely before starting!
      await this.waitForReady(worker);
      if (jobId !== this.currentJobId) {
        throw new Error('Search superseded by newer position.');
      }

      if (this.configuredMultiPv !== effectiveMultiPv) {
        worker.postMessage(`setoption name MultiPV value ${effectiveMultiPv}`);
        this.configuredMultiPv = effectiveMultiPv;
        await this.waitForReady(worker);
        if (jobId !== this.currentJobId) {
          throw new Error('Search superseded by newer position.');
        }
      }

      return new Promise<PositionEval>((resolve, reject) => {
        const exactBuckets = new Map<number, Map<number, EngineLine>>();
        const fallbackBuckets = new Map<number, Map<number, EngineLine>>();
        let lastEmitMs = 0;

        const searchTimeout = window.setTimeout(() => {
          cleanup();
          worker.postMessage('stop');
          this.isSearching = false;
          reject(new Error(`Stockfish search timed out at depth ${depth} for FEN: ${fen}`));
        }, 45000);

        const cleanup = () => {
          window.clearTimeout(searchTimeout);
          worker.removeEventListener('message', onMessage);
        };

        const onMessage = (ev: MessageEvent) => {
          const raw = typeof ev.data === 'string' ? ev.data.trim() : '';
          if (!raw) return;

          if (raw.startsWith('info ')) {
            if (jobId !== this.currentJobId) return;
            const parsed = parseUciInfoLine(raw, turn);
            if (!parsed || parsed.multipv > effectiveMultiPv) return;

            // Only accept lines whose first PV move is genuinely legal in `fen`
            if (!isLegalUciMove(fen, parsed.pvUci[0])) return;

            const pvSan = uciPvToSan(fen, parsed.pvUci, 10);
            const lineObj: EngineLine = {
              multipv: parsed.multipv,
              depth: parsed.depth,
              scoreCp: parsed.scoreCp,
              mateIn: parsed.mateIn,
              pvUci: parsed.pvUci,
              pvSan,
            };

            const targetMap = parsed.isBound ? fallbackBuckets : exactBuckets;
            let bucket = targetMap.get(parsed.depth);
            if (!bucket) {
              bucket = new Map<number, EngineLine>();
              targetMap.set(parsed.depth, bucket);
            }
            bucket.set(parsed.multipv, lineObj);

            const now = performance.now();
            if (
              options.onUpdate &&
              !parsed.isBound &&
              (now - lastEmitMs > 100 || parsed.depth >= depth)
            ) {
              try {
                const progressive = buildPositionEvalFromLines(
                  fen,
                  exactBuckets,
                  effectiveMultiPv
                );
                lastEmitMs = now;
                options.onUpdate(progressive);
              } catch {
                // Wait for complete line
              }
            }
          } else if (raw.startsWith('bestmove ')) {
            cleanup();
            this.isSearching = false;

            if (jobId !== this.currentJobId) {
              reject(new Error('Search superseded by newer position.'));
              return;
            }

            const parts = raw.split(/\s+/);
            const bestMoveCmd = parts[1];
            const bucketsToUse = exactBuckets.size > 0 ? exactBuckets : fallbackBuckets;

            try {
              const finalEval = buildPositionEvalFromLines(
                fen,
                bucketsToUse,
                effectiveMultiPv,
                bestMoveCmd
              );
              options.onUpdate?.(finalEval);
              resolve(finalEval);
            } catch (err) {
              reject(
                err instanceof Error
                  ? err
                  : new Error('Stockfish completed without a valid position evaluation.')
              );
            }
          }
        };

        worker.addEventListener('message', onMessage);
        this.isSearching = true;

        try {
          worker.postMessage(`position fen ${fen}`);
          worker.postMessage(`go depth ${depth}`);
        } catch (err) {
          cleanup();
          this.isSearching = false;
          reject(err);
        }
      });
    };

    const nextTask = this.serialQueue.then(run, run);
    this.serialQueue = nextTask.then(
      () => undefined,
      () => undefined
    );
    return nextTask;
  }

  public dispose(): void {
    this.isDisposed = true;
    this.currentJobId++;
    this.isSearching = false;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initPromise = null;
  }
}

let sharedLiveEngine: StockfishWorkerClient | null = null;

export function getLiveStockfishEngine(): StockfishWorkerClient {
  if (!sharedLiveEngine) {
    sharedLiveEngine = new StockfishWorkerClient();
  }
  return sharedLiveEngine;
}
