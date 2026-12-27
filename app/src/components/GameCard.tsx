import { useEffect, useRef, useState } from 'react';
import { Users, Clock, ArrowUpRight, Sparkles, BookOpen } from 'lucide-react';
import type { GameDefinition } from '../types/game';
import {
  getGameTheme,
  getGameThemeCssVars,
  getMotifClass,
  getCardStyleClass,
} from '../utils/gameThemes';

interface GameCardProps {
  game: GameDefinition;
  hasInteractiveModule?: boolean;
  onSelect: (slug: string) => void;
}

export function GameCard({ game, hasInteractiveModule = true, onSelect }: GameCardProps) {
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.webp`;
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const numberLabel = String(game.number).padStart(2, '0');
  const showArtwork = imgStatus === 'loaded';

  const theme = getGameTheme(game.id);
  const themeVars = getGameThemeCssVars(game.id);
  const motifClass = getMotifClass(theme.motif);
  const cardStyleClass = getCardStyleClass(theme.cardStyle);

  useEffect(() => {
    setImgStatus('loading');
    const el = imgRef.current;
    if (el && el.complete) {
      setImgStatus(el.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [artworkSrc]);

  return (
    <article
      onClick={() => onSelect(game.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(game.id);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Open ${game.title}`}
      style={themeVars}
      className={`group game-box-card ${cardStyleClass} overflow-hidden flex flex-col cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF6EC] relative`}
    >
      {/* Portrait-Framed Risograph Artwork Showcase */}
      <div
        className={`relative aspect-[4/3] w-full overflow-hidden border-b-2 ${motifClass}`}
        style={{
          backgroundColor: theme.pageBg,
          borderBottomColor: theme.border,
        }}
      >
        {/* Styled Editorial Poster Fallback (zero-CLS placeholder while loading) */}
        <div
          className={`w-full h-full relative p-5 flex flex-col items-center justify-center transition-opacity duration-300 ${
            showArtwork ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div
            className="absolute -right-8 -bottom-8 w-36 h-36 rounded-full opacity-20"
            style={{ backgroundColor: theme.primary }}
          />
          <div
            className="absolute left-6 bottom-6 w-14 h-14 rounded-2xl rotate-12 border-4 opacity-25"
            style={{ borderColor: theme.secondary }}
          />
          <span
            className="font-display text-5xl font-extrabold opacity-30 select-none"
            style={{ color: theme.primary }}
            aria-hidden="true"
          >
            #{numberLabel}
          </span>
        </div>

        {/* Bespoke Risograph Cover Illustration */}
        {imgStatus !== 'error' && (
          <img
            ref={imgRef}
            src={artworkSrc}
            alt={`${game.title} game cover illustration`}
            onLoad={() => setImgStatus('loaded')}
            onError={() => setImgStatus('error')}
            className={`absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.04] transition-all duration-300 ${
              showArtwork ? 'opacity-100' : 'opacity-0'
            }`}
            loading="lazy"
          />
        )}

        {/* Rich Per-Game Gradient Top Spine */}
        <div
          className="absolute top-0 left-0 right-0 h-2 z-10"
          style={{ background: theme.gradient }}
        />

        {/* Subtle bottom vignette so the vibe stamp pops crisply over any artwork */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/25 via-black/5 to-transparent"
          aria-hidden="true"
        />

        {/* Top-Left Number Sticker */}
        <span
          className="absolute top-3.5 left-3 z-10 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wider uppercase sticker-pill"
          style={{
            backgroundColor: theme.primary,
            color: theme.primaryText,
          }}
        >
          No. {numberLabel}
        </span>

        {/* Top-Right Mode Pill */}
        <span
          className="absolute top-3.5 right-3 z-10 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFFDF9]/95 border shadow-xs"
          style={{
            color: theme.ink,
            borderColor: theme.border,
          }}
        >
          {game.mode}
          {game.hasCoopMode && game.mode !== 'Cooperative' && (
            <span className="ml-1 text-[#047857]">· +Co-op</span>
          )}
        </span>

        {/* Bottom-Left Playful Vibe Label Stamp */}
        <span
          className="absolute bottom-2.5 left-3 z-10 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase border shadow-xs backdrop-blur-[2px]"
          style={{
            backgroundColor: theme.badgeBg,
            color: theme.badgeText,
            borderColor: theme.border,
          }}
        >
          {theme.vibeLabel}
        </span>
      </div>

      {/* Card Body with Subtle Per-Game Motif Tint */}
      <div
        className="relative p-4 sm:p-5 flex-1 flex flex-col min-w-0"
        style={{ backgroundColor: theme.surface }}
      >
        {/* Ultra-gentle per-game pattern corner wash */}
        <div
          className={`pointer-events-none absolute inset-0 ${motifClass} opacity-45`}
          aria-hidden="true"
        />

        <div className="relative flex-1 flex flex-col min-w-0">
          {/* Title & Tagline */}
          <div className="mb-3">
            <h3
              className="font-display text-xl font-extrabold leading-snug transition-colors"
              style={{ color: theme.ink }}
            >
              {game.title}
            </h3>
            <p className="text-xs font-medium text-[#52483F] mt-1 line-clamp-2 leading-relaxed">
              {game.tagline}
            </p>
          </div>

          {/* Crisp High-Contrast Player, Time & Difficulty Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold mb-3">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-[#FFFDF9]"
              style={{
                color: theme.ink,
                borderColor: theme.border,
              }}
            >
              <Users className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primary }} />
              <span>{game.players}</span>
            </span>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-[#FFFDF9]"
              style={{
                color: theme.ink,
                borderColor: theme.border,
              }}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: theme.secondary }} />
              <span>{game.playTime}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                game.difficulty === 'Easy'
                  ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                  : game.difficulty === 'Hard'
                    ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]'
                    : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  game.difficulty === 'Easy'
                    ? 'bg-[#059669]'
                    : game.difficulty === 'Hard'
                      ? 'bg-[#E11D48]'
                      : 'bg-[#D97706]'
                }`}
                aria-hidden="true"
              />
              <span>{game.difficulty}</span>
            </span>
          </div>

          {/* Per-Game Tinted Category Chips */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {game.categories.slice(0, 3).map((cat) => (
              <span
                key={cat}
                className="px-2 py-0.5 rounded-md text-[11px] font-bold border"
                style={{
                  backgroundColor: theme.pageBg,
                  color: theme.badgeText,
                  borderColor: theme.border,
                }}
              >
                {cat}
              </span>
            ))}
          </div>

          {/* Tactile Themed Footer CTA Row */}
          <div
            className="mt-auto pt-3 border-t flex items-center justify-between gap-2"
            style={{ borderTopColor: theme.border }}
          >
            <span
              className="inline-flex items-center gap-1.5 text-xs font-bold min-w-0 truncate"
              style={{ color: theme.badgeText }}
            >
              {hasInteractiveModule ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primary }} />
                  <span className="truncate">Play Companion</span>
                </>
              ) : (
                <>
                  <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: theme.secondary }} />
                  <span className="truncate">Rules &amp; Setup</span>
                </>
              )}
            </span>

            <span
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold shadow-[0_2px_0_rgba(34,29,26,0.2)] group-hover:translate-x-0.5 transition-transform shrink-0"
              style={{
                backgroundColor: theme.primary,
                color: theme.primaryText,
              }}
            >
              <span>Open</span>
              <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
