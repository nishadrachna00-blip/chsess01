import React, { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import { AlertCircle, Play, X } from 'lucide-react';
import type { PieceColor } from '../types/chess';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onStartGameReview: (pgn: string, depth: number, playerColor: PieceColor | 'both') => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  onClose,
  onStartGameReview,
}) => {
  const [pgnText, setPgnText] = useState('');
  const [depth, setDepth] = useState<number>(14);
  const [playerColor, setPlayerColor] = useState<PieceColor | 'both'>('both');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmitPgn = () => {
    const trimmed = pgnText.trim();
    if (!trimmed) {
      setError('Paste a PGN above to start analysis.');
      return;
    }
    try {
      const test = new Chess();
      test.loadPgn(trimmed);
      if (test.history().length === 0) {
        setError('No valid chess moves found in this PGN.');
        return;
      }
      setError(null);
      onStartGameReview(trimmed, depth, playerColor);
      setPgnText('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? `Invalid PGN: ${err.message}`
          : 'Could not read that PGN. Please check the move notation.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.07] dark:border-white/[0.08]">
          <h2 className="font-display font-extrabold text-lg tracking-tight text-[#14161a] dark:text-[#f5f6f8]">
            Import PGN
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#646b78] dark:text-[#94a0b4] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer touch-manipulation"
            aria-label="Close import dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Paste PGN */}
          <div className="space-y-2">
            <label
              htmlFor="import-pgn-textarea"
              className="block text-sm font-display font-bold text-[#14161a] dark:text-[#f5f6f8]"
            >
              Paste PGN
            </label>
            <textarea
              id="import-pgn-textarea"
              rows={6}
              value={pgnText}
              onChange={(e) => {
                setPgnText(e.target.value);
                if (error) setError(null);
              }}
              placeholder={'1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 ...'}
              className="w-full rounded-2xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.09] dark:border-white/[0.1] p-4 font-mono text-xs text-[#14161a] dark:text-[#f3f4f6] placeholder:text-[#8a909e] focus:outline-none focus:ring-2 focus:ring-[#81b64c]/60 resize-y"
            />
          </div>

          {/* Side & Analysis Depth */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-display font-semibold text-[#5e6470] dark:text-[#94a0b4]">
                Side
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#efefea] dark:bg-[#15181e]">
                {(
                  [
                    { id: 'both', label: 'Both' },
                    { id: 'w', label: 'White' },
                    { id: 'b', label: 'Black' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPlayerColor(opt.id)}
                    className={`py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer touch-manipulation ${
                      playerColor === opt.id
                        ? 'bg-white dark:bg-[#2a303d] text-[#14161a] dark:text-white shadow-sm'
                        : 'text-[#646b78] dark:text-[#94a0b4] hover:text-[#14161a] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-display font-semibold text-[#5e6470] dark:text-[#94a0b4]">
                Analysis Depth
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#efefea] dark:bg-[#15181e]">
                {[
                  { d: 12, label: 'Fast' },
                  { d: 14, label: 'Balanced' },
                  { d: 16, label: 'Deep' },
                ].map((opt) => (
                  <button
                    key={opt.d}
                    type="button"
                    onClick={() => setDepth(opt.d)}
                    className={`py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap touch-manipulation ${
                      depth === opt.d
                        ? 'bg-white dark:bg-[#2a303d] text-[#14161a] dark:text-white shadow-sm'
                        : 'text-[#646b78] dark:text-[#94a0b4] hover:text-[#14161a] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmitPgn}
            className="btn-chess-primary w-full py-3.5 px-6 rounded-2xl text-sm font-display font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
          >
            <Play size={15} fill="currentColor" />
            Analyze Game
          </button>
        </div>
      </div>
    </div>
  );
};
