import React, { useMemo, useState } from 'react';
import { ChevronRight, Download, Play, Plus, Search, Trash2 } from 'lucide-react';
import type { AnalyzedGame } from '../types/chess';

interface HistoryViewProps {
  games: AnalyzedGame[];
  activeGameId: string | null;
  onOpenGame: (game: AnalyzedGame) => void;
  onDeleteGame: (id: string) => void;
  onOpenImport: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  games,
  activeGameId,
  onOpenGame,
  onDeleteGame,
  onOpenImport,
}) => {
  const [query, setQuery] = useState('');
  const [resultFilter, setResultFilter] = useState<'all' | '1-0' | '0-1' | '1/2-1/2'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...games]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((g) => {
        if (resultFilter !== 'all' && g.headers.result !== resultFilter) return false;
        if (!q) return true;
        return (
          g.headers.white.toLowerCase().includes(q) ||
          g.headers.black.toLowerCase().includes(q) ||
          g.openingName.toLowerCase().includes(q) ||
          g.ecoCode.toLowerCase().includes(q)
        );
      });
  }, [games, query, resultFilter]);

  const handleDownloadPgn = (e: React.MouseEvent, game: AnalyzedGame) => {
    e.stopPropagation();
    const blob = new Blob([game.pgn], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${game.headers.white}-vs-${game.headers.black}.pgn`.replace(/\s+/g, '_');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#14161a] dark:text-[#f5f6f8] tracking-[-0.025em]">
            Saved Games
          </h1>
          <p className="text-sm text-[#646b78] dark:text-[#94a0b4] mt-1">
            {games.length} saved {games.length === 1 ? 'game' : 'games'} · Tap any game to open review
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenImport}
          className="btn-chess-primary px-4 py-2.5 rounded-xl text-sm font-display font-bold text-white inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer whitespace-nowrap touch-manipulation"
        >
          <Plus size={16} />
          New Review
        </button>
      </div>

      {/* Simple Search & Filter Row */}
      {games.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a909e]"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search player or opening..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.09] text-sm text-[#14161a] dark:text-white placeholder:text-[#8a909e] focus:outline-none focus:ring-2 focus:ring-[#81b64c]/60"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#efefea] dark:bg-[#1e222b] border border-black/[0.06] dark:border-white/[0.06] self-start">
            {(
              [
                { id: 'all', label: 'All' },
                { id: '1-0', label: '1-0' },
                { id: '0-1', label: '0-1' },
                { id: '1/2-1/2', label: 'Draw' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setResultFilter(opt.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap touch-manipulation ${
                  resultFilter === opt.id
                    ? 'bg-white dark:bg-[#2b3140] text-[#14161a] dark:text-white shadow-sm'
                    : 'text-[#646b78] dark:text-[#94a0b4] hover:text-[#14161a] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {games.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-10 text-center space-y-4">
          <h2 className="font-display font-bold text-lg text-[#14161a] dark:text-white">
            No saved games yet
          </h2>
          <p className="text-sm text-[#646b78] dark:text-[#94a0b4] max-w-md mx-auto">
            Paste a PGN to run full Stockfish analysis and keep your games organized here.
          </p>
          <div>
            <button
              type="button"
              onClick={onOpenImport}
              className="btn-chess-primary px-5 py-2.5 rounded-xl text-sm font-display font-bold text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation"
            >
              <Play size={14} fill="currentColor" />
              Import First Game
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] p-8 text-center text-sm text-[#646b78] dark:text-[#94a0b4]">
          No saved games match your filter.
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.07] overflow-hidden">
          {filtered.map((game) => {
            const isActive = game.id === activeGameId;
            return (
              <div
                key={game.id}
                onClick={() => onOpenGame(game)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenGame(game);
                  }
                }}
                className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#81b64c] ${
                  isActive
                    ? 'bg-[#81b64c]/12 dark:bg-[#81b64c]/14'
                    : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.03]'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="font-display font-bold text-sm sm:text-base text-[#14161a] dark:text-[#f5f6f8] truncate">
                    {game.headers.white}
                    <span className="text-[#8a909e] font-normal mx-1.5">vs</span>
                    {game.headers.black}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#646b78] dark:text-[#94a0b4]">
                    <span className="truncate max-w-[260px] sm:max-w-[340px]">
                      {game.openingName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {Math.ceil(game.moves.length / 2)} moves
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{game.headers.date || new Date(game.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                    <span className="font-bold text-[#14161a] dark:text-[#f5f6f8]">
                      {game.headers.result}
                    </span>
                    <span className="text-[#646b78] dark:text-[#94a0b4]">
                      <strong className="text-[#14161a] dark:text-white">
                        {game.whiteAccuracy.toFixed(0)}%
                      </strong>
                      {' / '}
                      <strong className="text-[#5e6470] dark:text-[#c4cbd9]">
                        {game.blackAccuracy.toFixed(0)}%
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => handleDownloadPgn(e, game)}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-[#646b78] dark:text-[#94a0b4] hover:text-[#14161a] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer touch-manipulation"
                      title="Download PGN"
                      aria-label="Download PGN"
                    >
                      <Download size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteGame(game.id);
                      }}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-[#646b78] dark:text-[#94a0b4] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer touch-manipulation"
                      title="Delete saved review"
                      aria-label="Delete saved review"
                    >
                      <Trash2 size={16} />
                    </button>
                    <ChevronRight
                      size={16}
                      className="hidden sm:block text-[#8a909e] ml-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
