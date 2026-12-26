import { useEffect, useRef, useState } from 'react';
import { Users, Clock, ArrowUpRight, Sparkles } from 'lucide-react';
import type { GameDefinition } from '../types/game';
import { getAccessibleBadgeBg } from '../utils/colors';

interface GameCardProps {
  game: GameDefinition;
  hasInteractiveModule?: boolean;
  onSelect: (slug: string) => void;
}

export function GameCard({ game, hasInteractiveModule = true, onSelect }: GameCardProps) {
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.png`;
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const numberLabel = String(game.number).padStart(2, '0');
  const badgeBg = getAccessibleBadgeBg(game.accentColor);
  const showArtwork = imgStatus === 'loaded';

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
      className="group cardstock-card cardstock-card-hover rounded-2xl overflow-hidden flex flex-col cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2]"
    >
      {/* Portrait-Framed Artwork Showcase (object-cover object-top so upper 68% focal illustration shines!) */}
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#E5DFD3] bg-[#FAF7F2]">
        {/* Styled Editorial Poster Fallback (also acts as zero-CLS placeholder while loading) */}
        <div
          className={`w-full h-full relative p-5 flex flex-col items-center justify-center transition-opacity duration-300 ${
            showArtwork ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div
            className="absolute top-0 left-0 right-0 h-2"
            style={{ backgroundColor: game.accentColor }}
          />
          <div
            className="absolute -right-8 -bottom-8 w-36 h-36 rounded-full opacity-15"
            style={{ backgroundColor: game.accentColor }}
          />
          <div
            className="absolute left-6 bottom-6 w-14 h-14 rounded-2xl rotate-12 border-4 opacity-20"
            style={{ borderColor: game.accentColor }}
          />
          <span
            className="font-display text-5xl font-extrabold opacity-25 select-none"
            style={{ color: badgeBg }}
            aria-hidden="true"
          >
            #{numberLabel}
          </span>
        </div>

        {/* Bespoke Portrait Illustration Overlay */}
        {imgStatus !== 'error' && (
          <img
            ref={imgRef}
            src={artworkSrc}
            alt={`${game.title} game cover illustration`}
            onLoad={() => setImgStatus('loaded')}
            onError={() => setImgStatus('error')}
            className={`absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-all duration-300 ${
              showArtwork ? 'opacity-100' : 'opacity-0'
            }`}
            loading="lazy"
          />
        )}

        {/* Top Accent Strip + High-Contrast Badges */}
        <div
          className="absolute top-0 left-0 right-0 h-1.5"
          style={{ backgroundColor: game.accentColor }}
        />
        <span
          className="absolute top-3.5 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wider uppercase text-white shadow-sm"
          style={{ backgroundColor: badgeBg }}
        >
          No. {numberLabel}
        </span>
        <span className="absolute top-3.5 right-3 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/95 text-[#1F2430] border border-[#E5DFD3] shadow-xs">
          {game.mode}
          {game.hasCoopMode && game.mode !== 'Cooperative' ? ' · +Co-op' : ''}
        </span>
      </div>

      {/* Card Body (Always rendered so card heights never jump on image load) */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col min-w-0">
        <div className="mb-2.5">
          <h3 className="font-display text-xl font-extrabold text-[#1F2430] leading-snug group-hover:text-[#1D4ED8] transition-colors">
            {game.title}
          </h3>
          <p className="text-xs font-medium text-[#525B6E] mt-0.5 line-clamp-2">
            {game.tagline}
          </p>
        </div>

        {/* Quick Metadata */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#525B6E] mb-3">
          <span className="inline-flex items-center gap-1.5 text-[#1F2430]">
            <Users className="w-3.5 h-3.5 text-[#2563EB]" />
            {game.players} players
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#1F2430]">
            <Clock className="w-3.5 h-3.5 text-[#047857]" />
            {game.playTime}
          </span>
        </div>

        {/* Category Chips */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {game.categories.slice(0, 3).map((cat) => (
            <span
              key={cat}
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F5EFE6] text-[#1F2430] border border-[#E5DFD3]"
            >
              {cat}
            </span>
          ))}
        </div>

        {/* Footer CTA row */}
        <div className="mt-auto pt-3 border-t border-[#EDE7DC] flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#525B6E]">
            {hasInteractiveModule ? (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[#B45309]" />
                Interactive Companion
              </>
            ) : (
              'Rules & Setup'
            )}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] group-hover:translate-x-0.5 transition-transform">
            Open Game
            <ArrowUpRight className="w-4 h-4" />
          </span>
        </div>
      </div>
    </article>
  );
}
