import React, { useState } from 'react';
import { MAX_MANA, SPELL_MAP, type SpellId } from '../chess/spellChess';

import manaCrystalImg from '../assets/images/mana_crystal_orb_1796546526572.jpg';
import queenTimeImg from '../assets/images/spell_queen_time_1796546525025.jpg';
import plasmaBeamImg from '../assets/images/spell_plasma_beam_1796546526325.jpg';
import powerInfusionImg from '../assets/images/spell_power_infusion_1796546526035.jpg';
import penguBlastImg from '../assets/images/spell_pengu_blast_1796546527138.jpg';
import chaosSummonImg from '../assets/images/spell_chaos_summon_1796546528801.jpg';

const GENERATED_SPELL_ART: Partial<Record<SpellId, string>> = {
  queen_time: queenTimeImg,
  plasma_beam: plasmaBeamImg,
  power_infusion: powerInfusionImg,
  pengu_blast: penguBlastImg,
  chaos_summon: chaosSummonImg,
};

export interface SpellPowerMeta {
  tier: 1 | 2 | 3 | 4;
  label: string;
  barColor: string;
  textColor: string;
  frameAccent: string;
}

export function getSpellPowerMeta(spellId: SpellId): SpellPowerMeta {
  const cost = SPELL_MAP[spellId]?.manaCost ?? 0;
  if (cost >= 7) {
    return {
      tier: 4,
      label: 'Ultimate',
      barColor: 'bg-amber-500',
      textColor: 'text-amber-700 dark:text-amber-300',
      frameAccent: 'ring-amber-400/70',
    };
  }
  if (cost >= 5) {
    return {
      tier: 3,
      label: 'Major',
      barColor: 'bg-orange-500',
      textColor: 'text-orange-700 dark:text-orange-300',
      frameAccent: 'ring-orange-400/60',
    };
  }
  if (cost >= 3) {
    return {
      tier: 2,
      label: 'Tactical',
      barColor: 'bg-sky-500',
      textColor: 'text-sky-700 dark:text-sky-300',
      frameAccent: 'ring-sky-400/60',
    };
  }
  return {
    tier: 1,
    label: 'Quick',
    barColor: 'bg-emerald-500',
    textColor: 'text-emerald-700 dark:text-emerald-300',
    frameAccent: 'ring-emerald-400/60',
  };
}

/** Iconic Sapphire Mana Crystal Emblem (Generated painterly art + SVG fallback) */
export const ManaCrystalIcon: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'sm', className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'xs'
      ? 'w-5 h-5 rounded-md'
      : size === 'sm'
        ? 'w-7 h-7 rounded-lg'
        : size === 'md'
          ? 'w-10 h-10 rounded-xl'
          : 'w-14 h-14 rounded-xl';

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden shrink-0 bg-[#0d192b] ring-1 ring-sky-400/50 shadow-sm ${dims} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={manaCrystalImg}
          alt="Mana crystal"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="manaGemFallback" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="50%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="#0f172a" />
          <polygon points="32,8 50,26 42,56 22,56 14,26" fill="url(#manaGemFallback)" stroke="#bae6fd" strokeWidth="2.5" />
          <polygon points="32,14 42,27 32,48 22,27" fill="#e0f2fe" opacity="0.45" />
        </svg>
      )}
    </span>
  );
};

/** Visual Mana Gauge with Iconic Crystal + 8 Glowing Crystal Segments */
export const ManaCrystalBar: React.FC<{
  mana: number;
  compact?: boolean;
}> = ({ mana, compact = false }) => {
  const clamped = Math.max(0, Math.min(MAX_MANA, mana));
  return (
    <div
      className="inline-flex items-center gap-2"
      aria-label={`Mana ${clamped} of ${MAX_MANA}`}
      title={`${clamped} / ${MAX_MANA} Mana (+1 Mana after each normal move)`}
    >
      <ManaCrystalIcon size={compact ? 'xs' : 'sm'} />
      <div className="flex items-center gap-1">
        {Array.from({ length: MAX_MANA }).map((_, i) => {
          const filled = i < clamped;
          return (
            <span
              key={i}
              className={`block transition-all duration-150 ${
                compact ? 'w-2 h-3 rounded-[2px]' : 'w-2.5 h-3.5 rounded-[3px]'
              } ${
                filled
                  ? 'bg-gradient-to-b from-sky-300 via-sky-500 to-blue-700 ring-1 ring-sky-300/60 shadow-[0_0_6px_rgba(56,189,248,0.55)]'
                  : 'bg-black/14 dark:bg-white/12 ring-1 ring-black/10 dark:ring-white/10'
              }`}
            />
          );
        })}
      </div>
      <span className="font-mono tabular-nums text-xs font-bold text-sky-700 dark:text-sky-300 whitespace-nowrap">
        {clamped}/{MAX_MANA}
      </span>
    </div>
  );
};

/** 4-Bar Visual Power Tier Meter (Unboxed, Instant At-A-Glance Power Signal) */
export const SpellPowerMeter: React.FC<{ spellId: SpellId; showLabel?: boolean }> = ({
  spellId,
  showLabel = true,
}) => {
  const meta = getSpellPowerMeta(spellId);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4].map((lvl) => (
          <span
            key={lvl}
            className={`w-1.5 h-2.5 rounded-[1.5px] ${
              lvl <= meta.tier ? meta.barColor : 'bg-black/12 dark:bg-white/15'
            }`}
          />
        ))}
      </span>
      {showLabel && (
        <span className={`text-[11px] font-display font-bold ${meta.textColor}`}>
          {meta.label}
        </span>
      )}
    </span>
  );
};

/**
 * Hand-crafted Strategy-Game Illustrated SVG Emblems for all 17 spells
 * (also serves as graceful fallback for the 5 generated painterly emblems)
 */
const CustomSpellSvg: React.FC<{ spellId: SpellId }> = ({ spellId }) => {
  switch (spellId) {
    case 'slip':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-slip" cx="50%" cy="50%" r="70%">
              <stop offset="0%" stopColor="#134e4a" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-slip)" />
          {/* 2x2 chess tiles */}
          <rect x="10" y="10" width="30" height="30" fill="#1e293b" opacity="0.7" />
          <rect x="40" y="40" width="30" height="30" fill="#1e293b" opacity="0.7" />
          <rect x="40" y="10" width="30" height="30" fill="#0f766e" opacity="0.35" />
          {/* Origin shadow piece */}
          <circle cx="25" cy="55" r="8" fill="#5eead4" opacity="0.3" stroke="#5eead4" strokeDasharray="3 2" strokeWidth="1.5" />
          {/* Diagonal slip arrow */}
          <path d="M29 51 L51 29" stroke="#2dd4bf" strokeWidth="5" strokeLinecap="round" />
          <polygon points="58,22 44,24 56,36" fill="#5eead4" />
          {/* Stolen Mana Crystal icon in bottom-right */}
          <polygon points="62,48 69,57 62,68 55,57" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.8" />
          <text x="53" y="69" fontSize="11" fontWeight="bold" fill="#bae6fd">+</text>
        </svg>
      );

    case 'tactical_necessity':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-tac" cx="50%" cy="45%" r="70%">
              <stop offset="0%" stopColor="#365314" />
              <stop offset="100%" stopColor="#141a10" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-tac)" />
          {/* 3 directional free-nudge arrows around a Pawn */}
          <path d="M40 24 L40 12 M34 17 L40 10 L46 17" stroke="#bef264" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 44 L10 44 M15 38 L8 44 L15 50" stroke="#a3e635" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M58 44 L70 44 M65 38 L72 44 L65 50" stroke="#a3e635" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {/* Crisp Pawn silhouette */}
          <circle cx="40" cy="34" r="7.5" fill="#ecfccb" stroke="#3f6212" strokeWidth="2" />
          <path d="M31 58 C31 46 34 42 40 42 C46 42 49 46 49 58 Z" fill="#ecfccb" stroke="#3f6212" strokeWidth="2" />
          <rect x="27" y="58" width="26" height="6" rx="2.5" fill="#bef264" stroke="#3f6212" strokeWidth="1.8" />
        </svg>
      );

    case 'juke':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-juke" cx="50%" cy="50%" r="70%">
              <stop offset="0%" stopColor="#075985" />
              <stop offset="100%" stopColor="#0c1524" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-juke)" />
          {/* Vertical file lane */}
          <rect x="26" y="8" width="28" height="64" rx="4" fill="#0ea5e9" opacity="0.16" stroke="#38bdf8" strokeOpacity="0.4" />
          {/* Blocker in middle */}
          <circle cx="40" cy="43" r="7" fill="#475569" stroke="#94a3b8" strokeWidth="2" />
          {/* Vaulting vertical leap arc over blocker */}
          <path d="M40 66 C18 56 18 30 40 18" stroke="#38bdf8" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <polygon points="46,16 33,12 37,25" fill="#7dd3fc" />
          {/* Stolen mana gem */}
          <polygon points="65,48 72,57 65,67 58,57" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.8" />
        </svg>
      );

    case 'shift':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-shift" cx="50%" cy="50%" r="70%">
              <stop offset="0%" stopColor="#1e3a8a" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-shift)" />
          {/* Rank track */}
          <rect x="6" y="28" width="68" height="24" rx="4" fill="#3b82f6" opacity="0.2" stroke="#60a5fa" strokeOpacity="0.45" />
          {/* Speed motion trails */}
          <line x1="12" y1="35" x2="48" y2="35" stroke="#93c5fd" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          <line x1="8" y1="40" x2="54" y2="40" stroke="#60a5fa" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="14" y1="45" x2="46" y2="45" stroke="#93c5fd" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          {/* Arrowhead */}
          <polygon points="72,40 53,27 53,53" fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="2" />
          {/* Ghosted blocker passed through */}
          <circle cx="34" cy="40" r="6.5" fill="#1e293b" stroke="#93c5fd" strokeDasharray="3 2" strokeWidth="1.8" />
        </svg>
      );

    case 'pengu_dive':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-dive" cx="50%" cy="50%" r="70%">
              <stop offset="0%" stopColor="#155e75" />
              <stop offset="100%" stopColor="#0a1929" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-dive)" />
          {/* 2-step compass burst ring */}
          <circle cx="40" cy="40" r="26" fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="5 4" opacity="0.7" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 40 + Math.cos(rad) * 12;
            const y1 = 40 + Math.sin(rad) * 12;
            const x2 = 40 + Math.cos(rad) * 28;
            const y2 = 40 + Math.sin(rad) * 28;
            return (
              <g key={deg}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#67e8f9" strokeWidth="2.8" strokeLinecap="round" />
                <circle cx={x2} cy={y2} r="3.2" fill="#cffafe" />
              </g>
            );
          })}
          {/* Center diving emblem */}
          <circle cx="40" cy="40" r="10" fill="#0891b2" stroke="#ecfeff" strokeWidth="2.2" />
          <text x="40" y="44" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#ffffff">2</text>
        </svg>
      );

    case 'bis_hop':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-bishop" cx="50%" cy="45%" r="70%">
              <stop offset="0%" stopColor="#4c1d95" />
              <stop offset="100%" stopColor="#120c24" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-bishop)" />
          {/* Diagonal beam */}
          <line x1="12" y1="68" x2="68" y2="12" stroke="#a78bfa" strokeWidth="2.5" strokeDasharray="4 3" opacity="0.65" />
          {/* Hopping curved arc over central blocker */}
          <circle cx="40" cy="42" r="7" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
          <path d="M18 62 Q 26 16 62 18" stroke="#c4b5fd" strokeWidth="4.2" fill="none" strokeLinecap="round" />
          <polygon points="68,18 55,11 58,25" fill="#ede9fe" />
          {/* Bishop mitre icon bottom-left */}
          <path d="M15 65 C15 55 24 52 24 65 Z" fill="#ddd6fe" stroke="#5b21b6" strokeWidth="1.8" />
          <circle cx="19.5" cy="51" r="3" fill="#f5f3ff" />
        </svg>
      );

    case 'parkour_mech':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-mech" cx="50%" cy="45%" r="70%">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#1c140d" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-mech)" />
          {/* Transformation aura ring */}
          <circle cx="44" cy="40" r="26" fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
          {/* Small faded Pawn transforming -> sharp Golden Knight */}
          <circle cx="17" cy="44" r="5" fill="#fde68a" opacity="0.45" />
          <path d="M12 58 L22 58 L20 49 L14 49 Z" fill="#fde68a" opacity="0.45" />
          <path d="M24 44 L34 44 M30 39 L35 44 L30 49" stroke="#fbbf24" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          {/* Bold Stylized Knight Head */}
          <path
            d="M38 62 L64 62 L62 52 C62 39 58 24 46 18 L43 23 L35 28 L37 36 L44 34 L40 44 C38 49 38 55 38 62 Z"
            fill="#fef3c7"
            stroke="#d97706"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="47" cy="27" r="2.2" fill="#0ea5e9" />
        </svg>
      );

    case 'shot_in_the_dark':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-cloak" cx="50%" cy="40%" r="70%">
              <stop offset="0%" stopColor="#312e81" />
              <stop offset="100%" stopColor="#090b16" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-cloak)" />
          {/* Stealth cloak hood / shadow veil */}
          <path d="M40 12 C22 18 14 40 18 66 L62 66 C66 40 58 18 40 12 Z" fill="#1e1b4b" stroke="#818cf8" strokeWidth="2.5" />
          {/* Ghostly eyes peering from shadow */}
          <path d="M28 38 Q33 34 37 38 Q33 41 28 38 Z" fill="#a5b4fc" />
          <path d="M43 38 Q47 34 52 38 Q47 41 43 38 Z" fill="#a5b4fc" />
          {/* Slash across eye = invisible */}
          <line x1="18" y1="60" x2="62" y2="20" stroke="#c7d2fe" strokeWidth="2.5" strokeDasharray="5 3" opacity="0.7" />
        </svg>
      );

    case 'house_recruit':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-recruit" cx="50%" cy="60%" r="70%">
              <stop offset="0%" stopColor="#166534" />
              <stop offset="100%" stopColor="#0a1c12" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-recruit)" />
          {/* Glowing Summoning Circle */}
          <ellipse cx="40" cy="60" rx="24" ry="8" fill="#22c55e" opacity="0.28" stroke="#4ade80" strokeWidth="2.2" />
          {/* Vertical summon rays */}
          <line x1="25" y1="56" x2="25" y2="22" stroke="#86efac" strokeWidth="2" opacity="0.55" />
          <line x1="55" y1="56" x2="55" y2="22" stroke="#86efac" strokeWidth="2" opacity="0.55" />
          {/* Freshly Summoned Pawn */}
          <circle cx="40" cy="28" r="9" fill="#dcfce7" stroke="#15803d" strokeWidth="2.2" />
          <path d="M29 56 C29 43 33 38 40 38 C47 38 51 43 51 56 Z" fill="#dcfce7" stroke="#15803d" strokeWidth="2.2" />
          <rect x="25" y="55" width="30" height="6" rx="3" fill="#4ade80" stroke="#14532d" strokeWidth="1.8" />
          {/* Plus badge */}
          <path d="M62 15 V27 M56 21 H68" stroke="#bbf7d0" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'pounce_and_purr':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-stun" cx="50%" cy="50%" r="70%">
              <stop offset="0%" stopColor="#0e7490" />
              <stop offset="100%" stopColor="#0b1522" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-stun)" />
          {/* Enemy Rook/Piece locked inside ice cage */}
          <rect x="28" y="28" width="24" height="30" rx="3" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
          <path d="M26 28 H54 V21 H48 V25 H43 V21 H37 V25 H32 V21 H26 Z" fill="#475569" stroke="#cbd5e1" strokeWidth="1.6" />
          {/* Glowing Stun Rings & Claw Slash */}
          <ellipse cx="40" cy="18" rx="20" ry="6" fill="none" stroke="#fde047" strokeWidth="2.6" />
          <line x1="16" y1="22" x2="64" y2="62" stroke="#22d3ee" strokeWidth="3.8" strokeLinecap="round" />
          <line x1="64" y1="22" x2="16" y2="62" stroke="#22d3ee" strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="40" cy="42" r="7" fill="#06b6d4" stroke="#ecfeff" strokeWidth="2" />
        </svg>
      );

    case 'imposter':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-swap" cx="50%" cy="50%" r="70%">
              <stop offset="0%" stopColor="#6b21a8" />
              <stop offset="100%" stopColor="#140c21" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-swap)" />
          {/* Left piece circle & Right piece circle */}
          <circle cx="22" cy="40" r="11" fill="#f5d0fe" stroke="#a21caf" strokeWidth="2.2" />
          <circle cx="58" cy="40" r="11" fill="#fde68a" stroke="#b45309" strokeWidth="2.2" />
          {/* Twin curved swap arrows */}
          <path d="M24 24 C34 10 46 10 56 24" stroke="#e879f9" strokeWidth="3.8" fill="none" strokeLinecap="round" />
          <polygon points="60,26 57,15 48,22" fill="#f0abfc" />
          <path d="M56 56 C46 70 34 70 24 56" stroke="#fbbf24" strokeWidth="3.8" fill="none" strokeLinecap="round" />
          <polygon points="20,54 23,65 32,58" fill="#fde68a" />
        </svg>
      );

    case 'transcendence':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-trans" cx="50%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#1b1209" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-trans)" />
          {/* Ascending golden light pillar */}
          <rect x="24" y="8" width="32" height="64" fill="#fbbf24" opacity="0.18" />
          <path d="M40 18 L40 8 M34 13 L40 7 L46 13" stroke="#fef08a" strokeWidth="3" fill="none" strokeLinecap="round" />
          {/* Towering Golden Rook */}
          <path
            d="M24 64 H56 V57 H51 V34 H56 V22 H49 V27 H44 V22 H36 V27 H31 V22 H24 V34 H29 V57 H24 Z"
            fill="#fef3c7"
            stroke="#f59e0b"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Wing rays */}
          <path d="M12 40 L22 35 M12 48 L22 46 M68 40 L58 35 M68 48 L58 46" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    default:
      // Graceful fallback for the 5 generated ultimate/summon/blast emblems
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="bg-ult" cx="50%" cy="45%" r="70%">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#18120c" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#bg-ult)" />
          <circle cx="40" cy="40" r="24" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
          <polygon points="40,14 48,32 66,40 48,48 40,66 32,48 14,40 32,32" fill="#fde68a" stroke="#d97706" strokeWidth="2" />
        </svg>
      );
  }
};

/**
 * Iconic Spell Emblem component for ALL 17 spells:
 * Uses generated painterly game art for the 5 signature Ultimates/Summons/Blasts,
 * and bespoke matching strategy-game SVG emblems for the other 12 spells!
 */
export const SpellEmblem: React.FC<{
  spellId: SpellId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ spellId, size = 'md', className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const generatedSrc = GENERATED_SPELL_ART[spellId];
  const power = getSpellPowerMeta(spellId);
  const name = SPELL_MAP[spellId]?.name ?? spellId;

  const sizeClass =
    size === 'xs'
      ? 'w-8 h-8 rounded-lg'
      : size === 'sm'
        ? 'w-11 h-11 rounded-xl'
        : size === 'md'
          ? 'w-14 h-14 rounded-xl'
          : 'w-16 h-16 rounded-xl';

  return (
    <span
      className={`relative inline-flex items-center justify-center overflow-hidden shrink-0 bg-[#141720] ring-2 ${power.frameAccent} shadow-sm ${sizeClass} ${className}`}
    >
      {generatedSrc && !imgFailed ? (
        <img
          src={generatedSrc}
          alt={`${name} spell icon`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <CustomSpellSvg spellId={spellId} />
      )}
    </span>
  );
};
