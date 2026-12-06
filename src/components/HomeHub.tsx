import React, { useState } from 'react';
import {
  ArrowUpRight,
  Globe,
  Play,
  Trash2,
  Users,
} from 'lucide-react';
import heroBoardUrl from '../assets/images/monarch_hero_board_1796555209377.jpg';
import type { PausedOfflineMatch, PausedOnlineMatch } from '../chess/storage';
import type { AppView } from '../types/chess';
import { BrandMark } from './BrandMark';
import { ChessPieceSvg } from './ChessPieces';
import { ManaCrystalIcon, SpellEmblem } from './SpellArtwork';
import type { PlayLaunchPreset } from './PlayFriendView';

interface HomeHubProps {
  savedGamesCount: number;
  pausedOffline: PausedOfflineMatch | null;
  pausedOnline: PausedOnlineMatch | null;
  onNavigate: (view: AppView) => void;
  onLaunchPlay: (preset: PlayLaunchPreset) => void;
  onOpenImport: () => void;
  onResumeOffline: () => void;
  onResumeOnline: () => void;
  onDiscardOffline: () => void;
  onDiscardOnline: () => void;
}

const MINI_OPENING_SQUARES: Array<{
  row: number;
  col: number;
  piece?: { type: 'p' | 'n' | 'b' | 'q' | 'k'; color: 'w' | 'b' };
  highlight?: boolean;
}> = [
  { row: 0, col: 0 },
  { row: 0, col: 1, piece: { type: 'n', color: 'b' } },
  { row: 0, col: 2, piece: { type: 'b', color: 'b' } },
  { row: 0, col: 3, piece: { type: 'k', color: 'b' } },
  { row: 1, col: 0, piece: { type: 'p', color: 'b' } },
  { row: 1, col: 1, piece: { type: 'p', color: 'b' } },
  { row: 1, col: 2 },
  { row: 1, col: 3, piece: { type: 'p', color: 'b' } },
  { row: 2, col: 0, piece: { type: 'b', color: 'w' }, highlight: true },
  { row: 2, col: 1 },
  { row: 2, col: 2, piece: { type: 'p', color: 'w' }, highlight: true },
  { row: 2, col: 3, piece: { type: 'n', color: 'w' } },
  { row: 3, col: 0, piece: { type: 'p', color: 'w' } },
  { row: 3, col: 1, piece: { type: 'p', color: 'w' } },
  { row: 3, col: 2 },
  { row: 3, col: 3, piece: { type: 'k', color: 'w' } },
];

export const HomeHub: React.FC<HomeHubProps> = ({
  savedGamesCount,
  pausedOffline,
  pausedOnline,
  onNavigate,
  onLaunchPlay,
  onOpenImport,
  onResumeOffline,
  onResumeOnline,
  onDiscardOffline,
  onDiscardOnline,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const hasPausedMatches = Boolean(pausedOffline || pausedOnline);

  return (
    <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 lg:py-9 space-y-5 sm:space-y-6">
      {/* Unfinished Match Resume Deck (only visible when a paused offline/online game exists) */}
      {hasPausedMatches && (
        <section
          aria-label="Continue unfinished match"
          className={`grid grid-cols-1 ${
            pausedOffline && pausedOnline ? 'lg:grid-cols-2' : ''
          } gap-3`}
        >
          {pausedOffline && (
            <div className="group rounded-2xl bg-white dark:bg-[#1e222b] border border-[#81b64c]/45 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shadow-[0_10px_28px_-18px_rgba(129,182,76,0.45)]">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#81b64c]/14 border border-[#81b64c]/25 flex items-center justify-center shrink-0">
                  <span className="w-7 h-7">
                    <ChessPieceSvg type="n" color="w" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-display font-bold uppercase tracking-[0.06em] text-[#497222] dark:text-[#9bd365] truncate">
                    Continue Pass &amp; Play
                  </div>
                  <div className="font-display font-extrabold text-sm sm:text-[15px] text-[#14161a] dark:text-[#f5f6f8] truncate">
                    {pausedOffline.whiteName} vs {pausedOffline.blackName}
                  </div>
                  <div className="text-xs text-[#646b78] dark:text-[#94a0b4] truncate">
                    {pausedOffline.rulesMode === 'spells' ? 'Spell Chess' : 'Classic'} ·{' '}
                    {pausedOffline.game.moveLog.length} moves
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onResumeOffline}
                  className="btn-chess-primary px-4 py-2.5 rounded-xl text-xs sm:text-sm font-display font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation"
                >
                  <Play size={13} fill="currentColor" />
                  Continue
                </button>
                <button
                  type="button"
                  onClick={onDiscardOffline}
                  aria-label="Discard saved offline match"
                  title="Discard saved match"
                  className="w-9 h-9 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] hover:bg-red-500/12 text-[#646b78] hover:text-red-600 dark:text-[#94a0b4] dark:hover:text-red-400 border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          )}

          {pausedOnline && (
            <div className="group rounded-2xl bg-white dark:bg-[#1e222b] border border-[#81b64c]/45 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shadow-[0_10px_28px_-18px_rgba(129,182,76,0.45)]">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#81b64c]/14 border border-[#81b64c]/25 flex items-center justify-center shrink-0">
                  <span className="w-7 h-7">
                    <ChessPieceSvg type="q" color={pausedOnline.yourColor} />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-display font-bold uppercase tracking-[0.06em] text-[#497222] dark:text-[#9bd365] truncate">
                    Continue Online · Room {pausedOnline.code}
                  </div>
                  <div className="font-display font-extrabold text-sm sm:text-[15px] text-[#14161a] dark:text-[#f5f6f8] truncate">
                    {pausedOnline.whiteName} vs {pausedOnline.blackName}
                  </div>
                  <div className="text-xs text-[#646b78] dark:text-[#94a0b4] truncate">
                    {pausedOnline.mode === 'spells' ? 'Spell Chess' : 'Classic'} ·{' '}
                    {pausedOnline.moveCount} moves
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onResumeOnline}
                  className="btn-chess-primary px-4 py-2.5 rounded-xl text-xs sm:text-sm font-display font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation"
                >
                  <Play size={13} fill="currentColor" />
                  Continue
                </button>
                <button
                  type="button"
                  onClick={onDiscardOnline}
                  aria-label="Discard saved online match"
                  title="Dismiss saved match"
                  className="w-9 h-9 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] hover:bg-red-500/12 text-[#646b78] hover:text-red-600 dark:text-[#94a0b4] dark:hover:text-red-400 border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Full-Bleed Luxury Chess Salon Hero Arena */}
      <section className="relative rounded-[28px] overflow-hidden bg-[#12151c] border border-black/[0.12] dark:border-white/[0.1] shadow-[0_24px_60px_-28px_rgba(10,14,22,0.55)]">
        {/* Background Chess Salon Photograph */}
        {!heroImgFailed ? (
          <img
            src={heroBoardUrl}
            alt="Luxury walnut and obsidian chessboard with carved Staunton pieces"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center scale-[1.02] select-none pointer-events-none"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1b2230] via-[#131720] to-[#1e291d]" />
        )}

        {/* Editorial Contrast Scrims (Deep Left Reading Stage + Warm Atmospheric Right Reveal) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0c0f15]/95 via-[#0f131b]/84 to-[#0c0f15]/48"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0e13]/92 via-transparent to-[#0b0e13]/35"
        />

        {/* Foreground Editorial Stage */}
        <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-7 sm:gap-8">
          {/* Top Brand & Discipline Line */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <BrandMark size="md" showName={false} />
              <div>
                <div className="font-display font-extrabold text-sm sm:text-[15px] text-white tracking-tight leading-tight">
                  Monarch
                </div>
                <div className="text-[11px] sm:text-xs text-white/65 font-medium">
                  Classic · Spell Chess · Stockfish 18
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 opacity-95">
              <ManaCrystalIcon size="sm" />
              <SpellEmblem spellId="queen_time" size="xs" className="w-7 h-7 rounded-lg" />
              <SpellEmblem spellId="plasma_beam" size="xs" className="w-7 h-7 rounded-lg" />
              <SpellEmblem spellId="pengu_blast" size="xs" className="w-7 h-7 rounded-lg" />
              <SpellEmblem spellId="chaos_summon" size="xs" className="w-7 h-7 rounded-lg" />
            </div>
          </div>

          {/* Center Display Headline */}
          <div className="max-w-xl space-y-2.5">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.85rem] tracking-[-0.03em] text-white leading-[1.06] [text-wrap:balance]">
              Play chess, refined.
            </h1>
            <p className="text-sm sm:text-[15px] text-white/75 leading-relaxed max-w-md">
              Challenge friends face-to-face or online with fair random sides, optional clocks, and 17 tactical spells.
            </p>
          </div>

          {/* Sculpted Dual Play Launchers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl">
            <button
              type="button"
              onClick={() =>
                onLaunchPlay({ connection: 'offline', rules: 'classic', lockedConnection: true })
              }
              className="btn-chess-primary group relative overflow-hidden p-4 sm:p-5 rounded-2xl text-left text-white flex items-center justify-between gap-3 cursor-pointer touch-manipulation"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-black/20 border border-white/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <span className="w-8 h-8">
                    <ChessPieceSvg type="n" color="w" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-display font-extrabold text-base sm:text-lg leading-tight flex items-center gap-1.5">
                    <span>Pass &amp; Play</span>
                  </div>
                  <div className="text-xs text-white/85 font-medium mt-0.5 flex items-center gap-1.5 truncate">
                    <Users size={12} className="shrink-0 opacity-90" />
                    <span className="truncate">Same device · Spells &amp; Clocks</span>
                  </div>
                </div>
              </div>
              <ArrowUpRight
                size={19}
                className="opacity-90 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
              />
            </button>

            <button
              type="button"
              onClick={() =>
                onLaunchPlay({ connection: 'online', rules: 'classic', lockedConnection: true })
              }
              className="group relative overflow-hidden p-4 sm:p-5 rounded-2xl text-left bg-white/[0.11] hover:bg-white/[0.17] backdrop-blur-md border border-white/[0.18] hover:border-white/30 text-white flex items-center justify-between gap-3 transition-all cursor-pointer touch-manipulation"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-white/12 border border-white/15 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <span className="w-8 h-8">
                    <ChessPieceSvg type="q" color="b" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-display font-extrabold text-base sm:text-lg leading-tight">
                    Play Online
                  </div>
                  <div className="text-xs text-white/78 font-medium mt-0.5 flex items-center gap-1.5 truncate">
                    <Globe size={12} className="shrink-0 text-[#a5de6c]" />
                    <span className="truncate">Private room · Random sides</span>
                  </div>
                </div>
              </div>
              <ArrowUpRight
                size={19}
                className="text-white/75 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
              />
            </button>
          </div>
        </div>
      </section>

      {/* Chess-Native Studio Bento Grid (Rich Visual Previews Instead of Plain Buttons) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="font-display font-bold text-sm uppercase tracking-[0.08em] text-[#646b78] dark:text-[#8c97aa]">
            Study &amp; Analysis Studio
          </h2>
          <span className="text-xs text-[#7c8391] dark:text-[#788396]">
            Powered by Stockfish 18
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {/* 1. OPENINGS CARD — Miniature 4x4 Interactive-Style Board Preview */}
          <button
            type="button"
            onClick={() => onNavigate('openings')}
            className="group text-left rounded-3xl overflow-hidden bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] hover:border-[#81b64c]/65 hover:-translate-y-1 shadow-[0_8px_24px_-18px_rgba(15,20,30,0.22)] hover:shadow-[0_18px_36px_-20px_rgba(129,182,76,0.35)] transition-all duration-200 flex flex-col justify-between cursor-pointer touch-manipulation"
          >
            <div className="relative h-36 px-4 pt-4 pb-3 bg-gradient-to-br from-[#eef4e7] via-[#f6f6f2] to-[#e4ebd9] dark:from-[#1b241c] dark:via-[#181d25] dark:to-[#1d281f] border-b border-black/[0.06] dark:border-white/[0.06] flex items-center justify-center overflow-hidden">
              <div className="w-[104px] h-[104px] rounded-xl overflow-hidden grid grid-cols-4 grid-rows-4 shadow-md ring-1 ring-black/15 dark:ring-white/15 group-hover:scale-105 group-hover:-rotate-1 transition-transform duration-300">
                {MINI_OPENING_SQUARES.map((sq) => {
                  const isDark = (sq.row + sq.col) % 2 === 1;
                  const bg = sq.highlight
                    ? isDark
                      ? '#b9ca43'
                      : '#f5f682'
                    : isDark
                      ? '#779556'
                      : '#ebecd0';
                  return (
                    <div
                      key={`${sq.row}-${sq.col}`}
                      style={{ backgroundColor: bg }}
                      className="flex items-center justify-center p-0.5"
                    >
                      {sq.piece && (
                        <span className="w-5 h-5">
                          <ChessPieceSvg type={sq.piece.type} color={sq.piece.color} />
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-5 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display font-extrabold text-[16px] text-[#14161a] dark:text-[#f5f6f8] leading-tight">
                  Openings
                </h3>
                <p className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-1 truncate">
                  Italian · Sicilian · Réti
                </p>
              </div>
              <span className="w-8 h-8 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] group-hover:bg-[#81b64c] text-[#646b78] dark:text-[#94a0b4] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                <ArrowUpRight size={16} />
              </span>
            </div>
          </button>

          {/* 2. GAME REVIEW CARD — Accuracy Curve & Brilliant/Best Move Emblems */}
          <button
            type="button"
            onClick={() => onNavigate('review')}
            className="group text-left rounded-3xl overflow-hidden bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] hover:border-[#d4a853]/70 hover:-translate-y-1 shadow-[0_8px_24px_-18px_rgba(15,20,30,0.22)] hover:shadow-[0_18px_36px_-20px_rgba(212,168,83,0.32)] transition-all duration-200 flex flex-col justify-between cursor-pointer touch-manipulation"
          >
            <div className="relative h-36 px-4 pt-4 pb-3 bg-gradient-to-br from-[#faf4e8] via-[#f6f6f2] to-[#efe7d3] dark:from-[#262119] dark:via-[#181d25] dark:to-[#221d16] border-b border-black/[0.06] dark:border-white/[0.06] flex flex-col justify-between overflow-hidden">
              {/* Authentic Move Classification Medallions */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-7 h-7 rounded-full bg-[#1bada6] text-white font-display font-black text-[11px] flex items-center justify-center shadow-sm group-hover:-translate-y-0.5 transition-transform">
                    !!
                  </span>
                  <span className="w-7 h-7 rounded-full bg-[#81b64c] text-white font-display font-black text-xs flex items-center justify-center shadow-sm group-hover:-translate-y-0.5 transition-transform delay-75">
                    ★
                  </span>
                  <span className="w-7 h-7 rounded-full bg-[#5c8bb0] text-white font-display font-black text-[11px] flex items-center justify-center shadow-sm group-hover:-translate-y-0.5 transition-transform delay-100">
                    !
                  </span>
                </div>
                <span className="font-mono tabular-nums text-xs font-extrabold text-amber-800 dark:text-[#e5bf6e]">
                  92.4%
                </span>
              </div>

              {/* Stylized Eval Momentum Graph */}
              <svg
                viewBox="0 0 180 56"
                className="w-full h-14 overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="homeReviewFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d4a853" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#d4a853" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <line
                  x1="0"
                  y1="30"
                  x2="180"
                  y2="30"
                  stroke="currentColor"
                  strokeDasharray="3 3"
                  className="text-black/15 dark:text-white/15"
                />
                <path
                  d="M0 30 L24 27 L48 34 L72 22 L98 25 L124 14 L152 17 L180 7 L180 54 L0 54 Z"
                  fill="url(#homeReviewFill)"
                />
                <path
                  d="M0 30 L24 27 L48 34 L72 22 L98 25 L124 14 L152 17 L180 7"
                  fill="none"
                  stroke="#d4a853"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="124" cy="14" r="3.5" fill="#1bada6" stroke="#ffffff" strokeWidth="1.5" />
                <circle cx="180" cy="7" r="3.5" fill="#81b64c" stroke="#ffffff" strokeWidth="1.5" />
              </svg>
            </div>

            <div className="p-4 sm:p-5 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display font-extrabold text-[16px] text-[#14161a] dark:text-[#f5f6f8] leading-tight">
                  Game Review
                </h3>
                <p className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-1 truncate">
                  Accuracy &amp; AI Coach
                </p>
              </div>
              <span className="w-8 h-8 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] group-hover:bg-[#d4a853] text-[#646b78] dark:text-[#94a0b4] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                <ArrowUpRight size={16} />
              </span>
            </div>
          </button>

          {/* 3. ANALYSIS BOARD CARD — Miniature Eval Bar + Live Engine PV Line */}
          <button
            type="button"
            onClick={() => onNavigate('analysis')}
            className="group text-left rounded-3xl overflow-hidden bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] hover:border-sky-500/65 hover:-translate-y-1 shadow-[0_8px_24px_-18px_rgba(15,20,30,0.22)] hover:shadow-[0_18px_36px_-20px_rgba(56,189,248,0.28)] transition-all duration-200 flex flex-col justify-between cursor-pointer touch-manipulation"
          >
            <div className="relative h-36 px-4 py-3.5 bg-gradient-to-br from-[#eaf3fa] via-[#f6f6f2] to-[#ddeaf6] dark:from-[#16202b] dark:via-[#181d25] dark:to-[#172330] border-b border-black/[0.06] dark:border-white/[0.06] flex items-center gap-3 overflow-hidden">
              {/* Miniature Vertical Eval Bar */}
              <div className="w-5 h-full rounded-md overflow-hidden bg-[#262b34] border border-black/15 dark:border-white/15 flex flex-col justify-end shrink-0 shadow-inner">
                <div className="w-full h-[68%] bg-[#f5f6f3] group-hover:h-[76%] transition-all duration-300" />
              </div>

              {/* Crisp Engine PV Readout */}
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-xs font-extrabold text-[#14161a] dark:text-white">
                    +1.4
                  </span>
                  <span className="font-mono tabular-nums text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                    Depth 18
                  </span>
                </div>
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="px-2 py-1 rounded-lg bg-white/85 dark:bg-[#11151d]/80 border border-black/[0.06] dark:border-white/[0.08] text-[#14161a] dark:text-[#eef1f6] truncate">
                    1. e4 e5 2. Nf3 Nc6
                  </div>
                  <div className="px-2 py-1 rounded-lg bg-white/55 dark:bg-[#11151d]/45 border border-black/[0.05] dark:border-white/[0.06] text-[#646b78] dark:text-[#94a0b4] truncate">
                    3. Bb5 a6 4. Ba4 Nf6
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display font-extrabold text-[16px] text-[#14161a] dark:text-[#f5f6f8] leading-tight">
                  Analysis Board
                </h3>
                <p className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-1 truncate">
                  Live Stockfish lines
                </p>
              </div>
              <span className="w-8 h-8 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] group-hover:bg-sky-500 text-[#646b78] dark:text-[#94a0b4] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                <ArrowUpRight size={16} />
              </span>
            </div>
          </button>

          {/* 4. IMPORT PGN CARD — Stylized Tournament Scoresheet Preview */}
          <button
            type="button"
            onClick={onOpenImport}
            className="group text-left rounded-3xl overflow-hidden bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] hover:border-[#14161a]/35 dark:hover:border-white/30 hover:-translate-y-1 shadow-[0_8px_24px_-18px_rgba(15,20,30,0.22)] transition-all duration-200 flex flex-col justify-between cursor-pointer touch-manipulation"
          >
            <div className="relative h-36 px-4 pt-4 pb-3 bg-gradient-to-br from-[#f2f1ec] via-[#f6f6f2] to-[#e7e6de] dark:from-[#21252f] dark:via-[#181d25] dark:to-[#1b202a] border-b border-black/[0.06] dark:border-white/[0.06] flex items-center justify-center overflow-hidden">
              <div className="w-full rounded-xl bg-white dark:bg-[#141820] border border-black/[0.09] dark:border-white/[0.1] p-2.5 shadow-sm group-hover:-translate-y-0.5 transition-transform duration-200 space-y-1.5 font-mono text-[10px]">
                <div className="flex items-center justify-between text-[#7c8391] dark:text-[#7c879b] pb-1 border-b border-black/[0.06] dark:border-white/[0.07]">
                  <span>[PGN Notation]</span>
                  <span className="text-[#497222] dark:text-[#9bd365] font-bold">1-0</span>
                </div>
                <div className="grid grid-cols-3 gap-1 text-[#14161a] dark:text-[#eef1f6]">
                  <span className="text-[#8a909e]">1.</span>
                  <span>d4</span>
                  <span>Nf6</span>
                  <span className="text-[#8a909e]">2.</span>
                  <span>c4</span>
                  <span>e6</span>
                  <span className="text-[#8a909e]">3.</span>
                  <span>Nc3</span>
                  <span>Bb4</span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display font-extrabold text-[16px] text-[#14161a] dark:text-[#f5f6f8] leading-tight">
                  Import PGN
                </h3>
                <p className="text-xs text-[#646b78] dark:text-[#94a0b4] mt-1 truncate">
                  Paste PGN to review
                </p>
              </div>
              <span className="w-8 h-8 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] group-hover:bg-[#14161a] dark:group-hover:bg-white text-[#646b78] dark:text-[#94a0b4] group-hover:text-white dark:group-hover:text-[#14161a] flex items-center justify-center transition-colors shrink-0">
                <ArrowUpRight size={16} />
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Upgraded Bottom Deck: Saved Games Library & Performance Stats */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
        {/* Saved Games Architectural Card */}
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="group relative overflow-hidden text-left p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] hover:border-[#81b64c]/60 hover:-translate-y-0.5 shadow-[0_8px_24px_-18px_rgba(15,20,30,0.2)] transition-all duration-200 flex items-center justify-between gap-4 cursor-pointer touch-manipulation"
        >
          <div className="flex items-center gap-4 min-w-0">
            {/* Layered Scorecard Emblem */}
            <div className="relative w-14 h-14 shrink-0">
              <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-2xl bg-[#81b64c]/18 border border-[#81b64c]/25" />
              <div className="relative w-full h-full rounded-2xl bg-[#f5f6f2] dark:bg-[#15181e] border border-black/[0.09] dark:border-white/[0.1] flex flex-col items-center justify-center group-hover:-translate-y-0.5 transition-transform">
                <span className="font-mono tabular-nums font-extrabold text-lg text-[#14161a] dark:text-[#f5f6f8] leading-none">
                  {savedGamesCount}
                </span>
                <span className="text-[9px] font-display font-bold uppercase tracking-wider text-[#646b78] dark:text-[#94a0b4] mt-0.5">
                  {savedGamesCount === 1 ? 'Game' : 'Games'}
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-base sm:text-[17px] text-[#14161a] dark:text-[#f5f6f8] leading-tight">
                Saved Games
              </h3>
              <p className="text-xs sm:text-[13px] text-[#646b78] dark:text-[#94a0b4] mt-1 truncate">
                {savedGamesCount > 0
                  ? 'Revisit reviewed matches & export PGNs'
                  : 'Your reviewed matches will appear here'}
              </p>
            </div>
          </div>

          <span className="w-9 h-9 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] group-hover:bg-[#81b64c] text-[#646b78] dark:text-[#94a0b4] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
            <ArrowUpRight size={17} />
          </span>
        </button>

        {/* Performance Stats Card with Inline Emerald Trend Sparkline */}
        <button
          type="button"
          onClick={() => onNavigate('stats')}
          className="group relative overflow-hidden text-left p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.08] hover:border-[#81b64c]/60 hover:-translate-y-0.5 shadow-[0_8px_24px_-18px_rgba(15,20,30,0.2)] transition-all duration-200 flex items-center justify-between gap-4 cursor-pointer touch-manipulation"
        >
          <div className="flex items-center gap-4 min-w-0">
            {/* Crisp Inline Accuracy Sparkline Tile */}
            <div className="w-20 h-14 rounded-2xl bg-[#f5f6f2] dark:bg-[#15181e] border border-black/[0.09] dark:border-white/[0.1] p-2 flex items-end justify-center shrink-0 overflow-hidden">
              <svg viewBox="0 0 64 36" className="w-full h-full overflow-visible" aria-hidden="true">
                <defs>
                  <linearGradient id="homeStatsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#81b64c" stopOpacity="0.38" />
                    <stop offset="100%" stopColor="#81b64c" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 28 L14 23 L26 26 L38 15 L50 18 L62 6 L62 35 L2 35 Z"
                  fill="url(#homeStatsGrad)"
                />
                <path
                  d="M2 28 L14 23 L26 26 L38 15 L50 18 L62 6"
                  fill="none"
                  stroke="#81b64c"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="62" cy="6" r="3" fill="#81b64c" />
              </svg>
            </div>

            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-base sm:text-[17px] text-[#14161a] dark:text-[#f5f6f8] leading-tight">
                Performance Stats
              </h3>
              <p className="text-xs sm:text-[13px] text-[#646b78] dark:text-[#94a0b4] mt-1 truncate">
                Accuracy trends, ratings &amp; move breakdown
              </p>
            </div>
          </div>

          <span className="w-9 h-9 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] group-hover:bg-[#81b64c] text-[#646b78] dark:text-[#94a0b4] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
            <ArrowUpRight size={17} />
          </span>
        </button>
      </section>
    </div>
  );
};
