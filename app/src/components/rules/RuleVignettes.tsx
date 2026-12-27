import React from 'react';
import type { CanonicalExampleStatus } from '../../types/game';

export interface WhiteboardExampleLine {
  label?: string;
  text: string;
  color?: string;
  status?: CanonicalExampleStatus;
  badge?: string;
  /** @deprecated Prefer status: 'cancelled' */
  strikethrough?: boolean;
  /** @deprecated Prefer status: 'win' | 'callout' | 'warning' + explicit badge */
  highlight?: boolean;
}

export interface WhiteboardExampleCardProps {
  title?: string;
  eyebrow?: string;
  lines: WhiteboardExampleLine[];
  footnote?: string;
  primary: string;
  accent: string;
  ink: string;
  compact?: boolean;
}

const STATUS_STYLE: Record<
  CanonicalExampleStatus,
  {
    rowClass: string;
    labelBg: string;
    labelText: string;
    textColor: string;
    strike?: boolean;
    badgeBg?: string;
    badgeText?: string;
    defaultBadge?: string;
  }
> = {
  neutral: {
    rowClass: 'bg-[#F8FAFC]/85 border border-slate-200/80',
    labelBg: '#F1F5F9',
    labelText: '#334155',
    textColor: '#1E293B',
  },
  win: {
    rowClass: 'bg-[#ECFDF5]/95 border border-[#6EE7B7] shadow-2xs',
    labelBg: '#D1FAE5',
    labelText: '#065F46',
    textColor: '#065F46',
    badgeBg: '#047857',
    badgeText: '#FFFFFF',
    defaultBadge: '★ Scores',
  },
  cancelled: {
    rowClass: 'bg-[#FFF1F2]/85 border border-[#FECDD3]',
    labelBg: '#FFE4E6',
    labelText: '#9F1239',
    textColor: '#9F1239',
    strike: true,
    badgeBg: '#FEE2E2',
    badgeText: '#991B1B',
    defaultBadge: 'Cancelled',
  },
  warning: {
    rowClass: 'bg-[#FFF7ED]/95 border border-[#FDBA74] shadow-2xs',
    labelBg: '#FFEDD5',
    labelText: '#9A3412',
    textColor: '#9A3412',
    badgeBg: '#C2410C',
    badgeText: '#FFFFFF',
    defaultBadge: 'Watch Out',
  },
  callout: {
    rowClass: 'bg-[#FFFBEB]/95 border border-[#FCD34D] shadow-2xs',
    labelBg: '#FEF3C7',
    labelText: '#92400E',
    textColor: '#1E293B',
  },
};

/**
 * Tactile mini dry-erase whiteboard mockup with aluminum frame, colorful corner bumpers,
 * dry-erase marker typography, semantic status badges (never stamping losers as "Winner"),
 * and a bottom tray holding miniature markers and a felt eraser.
 */
export function WhiteboardExampleCard({
  title,
  eyebrow = 'Worked Example on the Board',
  lines,
  footnote,
  primary,
  accent,
  ink,
  compact = false,
}: WhiteboardExampleCardProps) {
  return (
    <div className="relative rounded-2xl p-[4px] sm:p-[5px] shadow-md bg-gradient-to-br from-[#CBD5E1] via-[#E2E8F0] to-[#94A3B8]">
      {/* Four colorful molded plastic corner bumpers */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -left-1 w-3.5 h-3.5 rounded-tl-xl rounded-br-md border-t-2 border-l-2 shadow-xs"
        style={{ backgroundColor: primary, borderColor: 'rgba(255,255,255,0.45)' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -right-1 w-3.5 h-3.5 rounded-tr-xl rounded-bl-md border-t-2 border-r-2 shadow-xs"
        style={{ backgroundColor: primary, borderColor: 'rgba(255,255,255,0.45)' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 -left-1 w-3.5 h-3.5 rounded-bl-xl rounded-tr-md border-b-2 border-l-2 shadow-xs"
        style={{ backgroundColor: primary, borderColor: 'rgba(255,255,255,0.35)' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-br-xl rounded-tl-md border-b-2 border-r-2 shadow-xs"
        style={{ backgroundColor: primary, borderColor: 'rgba(255,255,255,0.35)' }}
      />

      {/* Glossy White Dry-Erase Writing Surface */}
      <div
        className={`relative overflow-hidden rounded-[12px] bg-[#FFFFFF] ${
          compact ? 'px-3.5 py-3' : 'px-4 py-3.5 sm:px-5 sm:py-4'
        }`}
        style={{
          boxShadow: 'inset 0 2px 6px rgba(34, 29, 26, 0.06)',
        }}
      >
        {/* Subtle glossy dry-erase reflection diagonal */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(118deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0) 42%, rgba(226,232,240,0.22) 48%, rgba(255,255,255,0) 56%)',
          }}
        />

        {/* Faint dry-erase dot grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage: 'radial-gradient(rgba(100,116,139,0.25) 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        />

        {/* Board Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="min-w-0">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-white shadow-2xs"
              style={{ backgroundColor: primary }}
            >
              <svg viewBox="0 0 16 16" className="w-3 h-3 shrink-0" aria-hidden="true">
                <path
                  d="M2.5 13.5 L6 12.6 L13.4 5.2 L10.8 2.6 L3.4 10 Z"
                  fill="currentColor"
                />
              </svg>
              {eyebrow}
            </span>
            {title && (
              <h4
                className={`font-marker font-bold mt-1 leading-tight ${
                  compact ? 'text-base' : 'text-lg sm:text-xl'
                }`}
                style={{ color: ink }}
              >
                {title}
              </h4>
            )}
          </div>

          {!compact && (
            <svg viewBox="0 0 32 32" className="w-6 h-6 shrink-0 opacity-85" aria-hidden="true">
              <path
                d="M16 3 L19 12 L28 13 L21 19 L23 28 L16 23 L9 28 L11 19 L4 13 L13 12 Z"
                fill={accent}
                fillOpacity="0.28"
                stroke={primary}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>

        {/* Hand-drawn marker divider line */}
        <svg
          viewBox="0 0 360 8"
          className="relative z-10 w-full h-1.5 mb-2.5"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M2 5 Q90 1 180 4.5 T358 3.5"
            fill="none"
            stroke={primary}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.32"
          />
        </svg>

        {/* Handwritten Example Lines */}
        <div className="relative z-10 space-y-2">
          {lines.map((line, idx) => {
            const resolvedStatus: CanonicalExampleStatus =
              line.status ??
              (line.strikethrough ? 'cancelled' : line.highlight ? 'callout' : 'neutral');
            const st = STATUS_STYLE[resolvedStatus] || STATUS_STYLE.neutral;
            const isStrike = Boolean(st.strike || line.strikethrough);
            const resolvedBadge = line.badge || st.defaultBadge;
            const badgeBg = st.badgeBg ?? (resolvedStatus === 'callout' ? primary : '#E2E8F0');
            const badgeText =
              st.badgeText ?? (resolvedStatus === 'callout' ? '#FFFFFF' : '#334155');
            const lineColor = line.color || st.textColor || ink;

            return (
              <div
                key={idx}
                className={`flex flex-wrap items-baseline gap-2 rounded-xl px-3 py-2 transition-colors ${st.rowClass}`}
              >
                {line.label && (
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wide shrink-0"
                    style={{
                      backgroundColor: st.labelBg,
                      color: st.labelText,
                    }}
                  >
                    {line.label}
                  </span>
                )}
                <span
                  className={`font-marker leading-snug tracking-wide ${
                    compact ? 'text-[15px]' : 'text-base sm:text-[17px]'
                  } ${isStrike ? 'line-through decoration-[#DC2626] decoration-2 opacity-70' : ''}`}
                  style={{ color: lineColor }}
                >
                  {line.text}
                </span>
                {resolvedBadge && (
                  <span
                    className="ml-auto inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide shrink-0"
                    style={{
                      backgroundColor: badgeBg,
                      color: badgeText,
                    }}
                  >
                    {resolvedBadge}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Takeaway Footnote Annotation */}
        {footnote && (
          <p className="relative z-10 mt-2.5 pt-2 border-t border-dashed border-slate-200 text-xs sm:text-[13px] font-semibold text-[#475569] flex items-start gap-1.5">
            <span style={{ color: primary }} aria-hidden="true">
              ✦
            </span>
            <span>{footnote}</span>
          </p>
        )}
      </div>

      {/* Tactile Bottom Aluminum Marker Tray with Mini Dry-Erase Markers & Felt Eraser */}
      {!compact && (
        <div
          aria-hidden="true"
          className="relative mx-4 sm:mx-8 -mt-1 pt-1.5 pb-1 px-3 rounded-b-xl bg-gradient-to-b from-[#94A3B8] to-[#64748B] flex items-center justify-between gap-3 shadow-inner"
        >
          <svg viewBox="0 0 260 18" className="w-full max-w-[260px] h-4 block">
            <g transform="translate(6, 3)">
              <rect x="0" y="2" width="76" height="10" rx="4" fill="#FFFFFF" stroke="#334155" strokeWidth="1.2" />
              <rect x="0" y="2" width="22" height="10" rx="3" fill={primary} stroke="#334155" strokeWidth="1.2" />
              <rect x="30" y="4.5" width="34" height="5" rx="2" fill={primary} opacity="0.25" />
              <rect x="74" y="4" width="6" height="6" rx="1.5" fill={primary} />
            </g>
            <g transform="translate(98, 4)">
              <rect x="0" y="2" width="68" height="9" rx="3.5" fill="#FFFFFF" stroke="#334155" strokeWidth="1.2" />
              <rect x="48" y="2" width="20" height="9" rx="3" fill={accent} stroke="#334155" strokeWidth="1.2" />
              <rect x="12" y="4.5" width="28" height="4" rx="1.5" fill={accent} opacity="0.4" />
            </g>
            <g transform="translate(184, 1)">
              <rect x="0" y="9" width="44" height="5" rx="1.5" fill="#1E293B" />
              <rect x="1" y="2" width="42" height="8" rx="3" fill="#FDE68A" stroke="#78350F" strokeWidth="1.2" />
              <line x1="10" y1="6" x2="34" y2="6" stroke="#B45309" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
            </g>
          </svg>
          <span className="hidden sm:inline text-[9px] font-extrabold uppercase tracking-widest text-white/90 select-none">
            Dry-Erase Ready
          </span>
        </div>
      )}
    </div>
  );
}

export interface SuppliesVisualStripProps {
  whiteboards: string;
  markers: string;
  extras: string[];
  primary: string;
  surface: string;
  border: string;
  ink: string;
}

/**
 * Compact, scannable horizontal supplies bar for Quick Setup (replaces the 3 tall
 * icon cards so setup steps start immediately with zero wasted vertical space).
 */
export function SuppliesVisualStrip({
  whiteboards,
  markers,
  extras,
  primary,
  surface,
  border,
  ink,
}: SuppliesVisualStripProps) {
  const hasExtras = extras.length > 0;

  return (
    <div
      className="rounded-xl px-3 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 border"
      style={{ backgroundColor: surface, borderColor: border }}
    >
      <div className="inline-flex items-center gap-2 min-w-0">
        <span
          className="w-7 h-7 rounded-lg bg-white border flex items-center justify-center shrink-0 shadow-2xs"
          style={{ borderColor: border }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 28 28" className="w-5 h-5">
            <rect x="4" y="5" width="20" height="15" rx="3" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
            <path d="M8 12 Q12 9 16 12 T20 11" fill="none" stroke={primary} strokeWidth="1.8" strokeLinecap="round" />
            <rect x="9" y="21" width="10" height="2.2" rx="1.1" fill="#64748B" />
          </svg>
        </span>
        <span className="text-xs sm:text-[13px] leading-snug" style={{ color: ink }}>
          <strong className="font-extrabold">Boards:</strong> {whiteboards}
        </span>
      </div>

      <div className="inline-flex items-center gap-2 min-w-0">
        <span
          className="w-7 h-7 rounded-lg bg-white border flex items-center justify-center shrink-0 shadow-2xs"
          style={{ borderColor: border }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 28 28" className="w-5 h-5">
            <g transform="translate(10, 14) rotate(-18)">
              <rect x="-2.2" y="-9" width="4.4" height="18" rx="2" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.2" />
              <rect x="-2.2" y="-9" width="4.4" height="6" rx="1.5" fill="#2563EB" />
            </g>
            <g transform="translate(17, 14) rotate(12)">
              <rect x="-2.2" y="-9" width="4.4" height="18" rx="2" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.2" />
              <rect x="-2.2" y="-9" width="4.4" height="6" rx="1.5" fill={primary} />
            </g>
          </svg>
        </span>
        <span className="text-xs sm:text-[13px] leading-snug" style={{ color: ink }}>
          <strong className="font-extrabold">Markers:</strong> {markers}
        </span>
      </div>

      <div className="inline-flex items-center gap-2 min-w-0">
        <span
          className="w-7 h-7 rounded-lg bg-white border flex items-center justify-center shrink-0 shadow-2xs"
          style={{ borderColor: border }}
          aria-hidden="true"
        >
          {hasExtras ? (
            <svg viewBox="0 0 28 28" className="w-5 h-5">
              <circle cx="10" cy="17" r="5.5" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" />
              <rect x="14" y="6" width="9.5" height="9.5" rx="2.5" fill="#FFFFFF" stroke={primary} strokeWidth="1.5" transform="rotate(8 18.5 10.5)" />
            </svg>
          ) : (
            <svg viewBox="0 0 28 28" className="w-5 h-5">
              <rect x="8" y="3.5" width="12" height="21" rx="3" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
              <rect x="10" y="7" width="8" height="12.5" rx="1.5" fill={primary} opacity="0.22" />
              <circle cx="14" cy="22" r="1.1" fill={ink} />
            </svg>
          )}
        </span>
        <span className="text-xs sm:text-[13px] leading-snug" style={{ color: ink }}>
          {hasExtras ? (
            <>
              <strong className="font-extrabold">Extras:</strong> {extras.join(' · ')}
            </>
          ) : (
            <>
              <strong className="font-extrabold">App:</strong> Decks, timers &amp; scores built in
            </>
          )}
        </span>
      </div>
    </div>
  );
}

export interface TapedStickyNoteProps {
  title: string;
  body: React.ReactNode;
  variant?: 'tip' | 'warning' | 'coop' | 'app';
  tapeColor?: string;
  tilt?: 'left' | 'right' | 'none';
}

const STICKY_VARIANTS: Record<
  NonNullable<TapedStickyNoteProps['variant']>,
  {
    bg: string;
    border: string;
    titleColor: string;
    bodyColor: string;
    defaultTape: string;
    foldBg: string;
    icon: string;
  }
> = {
  tip: {
    bg: '#FEF9C3',
    border: '#FDE047',
    titleColor: '#713F12',
    bodyColor: '#422006',
    defaultTape: '#F97316',
    foldBg: '#FDE047',
    icon: '💡',
  },
  warning: {
    bg: '#FFEDD5',
    border: '#FDBA74',
    titleColor: '#9A3412',
    bodyColor: '#431407',
    defaultTape: '#E11D48',
    foldBg: '#FDBA74',
    icon: '⚡',
  },
  coop: {
    bg: '#DCFCE7',
    border: '#86EFAC',
    titleColor: '#166534',
    bodyColor: '#14532D',
    defaultTape: '#0D9488',
    foldBg: '#86EFAC',
    icon: '🤝',
  },
  app: {
    bg: '#E0F2FE',
    border: '#7DD3FC',
    titleColor: '#075985',
    bodyColor: '#0C4A6E',
    defaultTape: '#2563EB',
    foldBg: '#7DD3FC',
    icon: '✨',
  },
};

/**
 * Warm paper sticky-note callout pinned with a translucent torn-edge washi tape SVG.
 */
export function TapedStickyNote({
  title,
  body,
  variant = 'tip',
  tapeColor,
  tilt = 'none',
}: TapedStickyNoteProps) {
  const palette = STICKY_VARIANTS[variant];
  const resolvedTape = tapeColor || palette.defaultTape;

  const tiltClass =
    tilt === 'left'
      ? '-rotate-[0.5deg] hover:rotate-0'
      : tilt === 'right'
        ? 'rotate-[0.5deg] hover:rotate-0'
        : '';

  return (
    <aside className={`relative pt-2.5 transition-transform duration-200 ${tiltClass}`}>
      <svg
        viewBox="0 0 110 26"
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-20 h-5 z-20 drop-shadow-2xs"
      >
        <polygon
          points="4,4 106,2 103,8 107,14 104,22 2,24 6,17 2,11"
          fill={resolvedTape}
          fillOpacity="0.34"
        />
      </svg>

      <div
        className="relative overflow-hidden rounded-xl px-4 py-3.5"
        style={{
          backgroundColor: palette.bg,
          border: `1.5px solid ${palette.border}`,
          boxShadow:
            '0 2px 4px rgba(34, 29, 26, 0.05), 0 8px 16px -10px rgba(34, 29, 26, 0.14)',
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 w-3.5 h-3.5"
          style={{
            background: `linear-gradient(135deg, ${palette.foldBg} 50%, rgba(255,255,255,0.7) 50%)`,
            borderTopLeftRadius: '4px',
          }}
        />

        <div className="relative z-10">
          <div className="flex items-center gap-1.5 mb-1">
            <span aria-hidden="true" className="text-sm leading-none">
              {palette.icon}
            </span>
            <h4
              className="font-marker text-base font-bold tracking-wide leading-tight"
              style={{ color: palette.titleColor }}
            >
              {title}
            </h4>
          </div>
          <div
            className="text-xs sm:text-sm leading-relaxed font-medium"
            style={{ color: palette.bodyColor }}
          >
            {body}
          </div>
        </div>
      </div>
    </aside>
  );
}
