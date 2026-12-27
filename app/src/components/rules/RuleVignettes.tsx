import React from 'react';
import type { GameMode } from '../../types/game';

export interface WhiteboardExampleLine {
  label?: string;
  text: string;
  color?: string;
  strikethrough?: boolean;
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
}

/**
 * Tactile mini dry-erase whiteboard mockup with aluminum frame, colorful corner bumpers,
 * dry-erase marker typography, highlight/strike effects, and a bottom tray holding
 * miniature markers and a felt eraser.
 */
export function WhiteboardExampleCard({
  title,
  eyebrow = 'Example Round on the Board',
  lines,
  footnote,
  primary,
  accent,
  ink,
}: WhiteboardExampleCardProps) {
  return (
    <div className="relative rounded-2xl p-[5px] shadow-md bg-gradient-to-br from-[#CBD5E1] via-[#E2E8F0] to-[#94A3B8]">
      {/* Four colorful molded plastic corner bumpers */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -left-1 w-4 h-4 rounded-tl-xl rounded-br-md border-t-2 border-l-2 shadow-xs"
        style={{ backgroundColor: primary, borderColor: 'rgba(255,255,255,0.45)' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -right-1 w-4 h-4 rounded-tr-xl rounded-bl-md border-t-2 border-r-2 shadow-xs"
        style={{ backgroundColor: primary, borderColor: 'rgba(255,255,255,0.45)' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 -left-1 w-4 h-4 rounded-bl-xl rounded-tr-md border-b-2 border-l-2 shadow-xs"
        style={{ backgroundColor: primary, borderColor: 'rgba(255,255,255,0.35)' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 -right-1 w-4 h-4 rounded-br-xl rounded-tl-md border-b-2 border-r-2 shadow-xs"
        style={{ backgroundColor: primary, borderColor: 'rgba(255,255,255,0.35)' }}
      />

      {/* Glossy White Dry-Erase Writing Surface */}
      <div
        className="relative overflow-hidden rounded-[12px] bg-[#FFFFFF] px-4 py-4 sm:px-5 sm:py-5"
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
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage: 'radial-gradient(rgba(100,116,139,0.25) 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        />

        {/* Board Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mb-3">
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
                className="font-marker text-lg sm:text-xl font-bold mt-1.5 leading-tight"
                style={{ color: ink }}
              >
                {title}
              </h4>
            )}
          </div>

          {/* Decorative dry-erase star doodle */}
          <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0 opacity-85" aria-hidden="true">
            <path
              d="M16 3 L19 12 L28 13 L21 19 L23 28 L16 23 L9 28 L11 19 L4 13 L13 12 Z"
              fill={accent}
              fillOpacity="0.28"
              stroke={primary}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Hand-drawn marker divider line */}
        <svg viewBox="0 0 360 8" className="relative z-10 w-full h-2 mb-3.5" preserveAspectRatio="none" aria-hidden="true">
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
        <div className="relative z-10 space-y-2.5">
          {lines.map((line, idx) => {
            const lineColor = line.color || ink;
            return (
              <div
                key={idx}
                className={`flex flex-wrap items-baseline gap-2 rounded-xl px-3 py-2 transition-colors ${
                  line.highlight
                    ? 'border border-amber-300/90 bg-amber-50/90 shadow-2xs'
                    : 'bg-[#F8FAFC]/80 border border-slate-200/70'
                }`}
              >
                {line.label && (
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wide shrink-0"
                    style={{
                      backgroundColor: line.highlight ? '#FEF3C7' : '#F1F5F9',
                      color: line.highlight ? '#92400E' : '#334155',
                    }}
                  >
                    {line.label}
                  </span>
                )}
                <span
                  className={`font-marker text-base sm:text-[18px] leading-snug tracking-wide ${
                    line.strikethrough ? 'line-through decoration-[#DC2626] decoration-2 opacity-65' : ''
                  }`}
                  style={{ color: lineColor }}
                >
                  {line.text}
                </span>
                {line.strikethrough && (
                  <span className="ml-auto inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-red-100 text-red-800">
                    Crossed out
                  </span>
                )}
                {line.highlight && !line.strikethrough && (
                  <span
                    className="ml-auto inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase text-white"
                    style={{ backgroundColor: primary }}
                  >
                    ★ Winner
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Optional Footnote Annotation */}
        {footnote && (
          <p className="relative z-10 mt-3 pt-2.5 border-t border-dashed border-slate-200 text-xs sm:text-[13px] font-semibold text-[#475569] flex items-start gap-1.5">
            <span style={{ color: primary }} aria-hidden="true">
              ✦
            </span>
            <span>{footnote}</span>
          </p>
        )}
      </div>

      {/* Tactile Bottom Aluminum Marker Tray with Mini Dry-Erase Markers & Felt Eraser */}
      <div
        aria-hidden="true"
        className="relative mx-4 sm:mx-8 -mt-1 pt-1.5 pb-1 px-3 rounded-b-xl bg-gradient-to-b from-[#94A3B8] to-[#64748B] flex items-center justify-between gap-3 shadow-inner"
      >
        <svg viewBox="0 0 260 18" className="w-full max-w-[260px] h-4 block">
          {/* Marker 1 (primary color) */}
          <g transform="translate(6, 3)">
            <rect x="0" y="2" width="76" height="10" rx="4" fill="#FFFFFF" stroke="#334155" strokeWidth="1.2" />
            <rect x="0" y="2" width="22" height="10" rx="3" fill={primary} stroke="#334155" strokeWidth="1.2" />
            <rect x="30" y="4.5" width="34" height="5" rx="2" fill={primary} opacity="0.25" />
            <rect x="74" y="4" width="6" height="6" rx="1.5" fill={primary} />
          </g>
          {/* Marker 2 (accent color) */}
          <g transform="translate(98, 4)">
            <rect x="0" y="2" width="68" height="9" rx="3.5" fill="#FFFFFF" stroke="#334155" strokeWidth="1.2" />
            <rect x="48" y="2" width="20" height="9" rx="3" fill={accent} stroke="#334155" strokeWidth="1.2" />
            <rect x="12" y="4.5" width="28" height="4" rx="1.5" fill={accent} opacity="0.4" />
          </g>
          {/* Mini Felt Eraser */}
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
 * Illustrated "Tabletop Setup Kit" strip showing cute bespoke SVG icons for
 * Dry-Erase Whiteboards, Colored Markers, and Extras (or Companion App Ready badge).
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
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {/* Item 1: Dry-Erase Whiteboards */}
      <div
        className="rounded-xl p-3 flex items-center gap-3 transition-transform hover:-translate-y-0.5"
        style={{ backgroundColor: surface, border: `1.5px solid ${border}` }}
      >
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
          style={{ backgroundColor: '#FFFFFF', border: `1.5px solid ${border}` }}
        >
          <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
            {/* Back stacked board */}
            <rect x="8" y="5" width="26" height="22" rx="4" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" transform="rotate(5 21 16)" />
            {/* Front dry-erase board */}
            <rect x="5" y="9" width="26" height="22" rx="4" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
            {/* Marker squiggle & star */}
            <path d="M10 18 Q15 13 20 18 T26 17" fill="none" stroke={primary} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="13" cy="24" r="1.8" fill="#F59E0B" />
            <line x1="17" y1="24" x2="25" y2="24" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
            {/* Tiny tray */}
            <rect x="10" y="31" width="16" height="3" rx="1.5" fill="#64748B" />
          </svg>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5C5249]">
            Whiteboards
          </p>
          <p className="text-xs sm:text-[13px] font-bold leading-snug mt-0.5" style={{ color: ink }}>
            {whiteboards}
          </p>
        </div>
      </div>

      {/* Item 2: Colored Dry-Erase Markers */}
      <div
        className="rounded-xl p-3 flex items-center gap-3 transition-transform hover:-translate-y-0.5"
        style={{ backgroundColor: surface, border: `1.5px solid ${border}` }}
      >
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
          style={{ backgroundColor: '#FFFFFF', border: `1.5px solid ${border}` }}
        >
          <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
            {/* Three fanned dry-erase markers */}
            <g transform="translate(11, 20) rotate(-22)">
              <rect x="-3" y="-12" width="6" height="24" rx="2.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.3" />
              <rect x="-3" y="-12" width="6" height="8" rx="2" fill="#2563EB" />
            </g>
            <g transform="translate(20, 20)">
              <rect x="-3.5" y="-14" width="7" height="26" rx="2.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.4" />
              <rect x="-3.5" y="-14" width="7" height="9" rx="2" fill={primary} />
            </g>
            <g transform="translate(29, 20) rotate(22)">
              <rect x="-3" y="-12" width="6" height="24" rx="2.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.3" />
              <rect x="-3" y="-12" width="6" height="8" rx="2" fill="#F59E0B" />
            </g>
          </svg>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5C5249]">
            Dry-Erase Markers
          </p>
          <p className="text-xs sm:text-[13px] font-bold leading-snug mt-0.5" style={{ color: ink }}>
            {markers}
          </p>
        </div>
      </div>

      {/* Item 3: Extras OR Zero-Extra Companion Phone Kit */}
      <div
        className="rounded-xl p-3 flex items-center gap-3 transition-transform hover:-translate-y-0.5"
        style={{ backgroundColor: surface, border: `1.5px solid ${border}` }}
      >
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
          style={{ backgroundColor: '#FFFFFF', border: `1.5px solid ${border}` }}
        >
          {hasExtras ? (
            <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
              {/* Cute tabletop props: star coin + cup + die */}
              <circle cx="13" cy="24" r="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
              <text x="13" y="27.5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#B45309">
                ★
              </text>
              <rect x="20" y="9" width="14" height="14" rx="3.5" fill="#FFFFFF" stroke={primary} strokeWidth="1.8" transform="rotate(10 27 16)" />
              <circle cx="24" cy="13" r="1.4" fill={ink} />
              <circle cx="30" cy="19" r="1.4" fill={ink} />
              <circle cx="27" cy="16" r="1.4" fill={ink} />
            </svg>
          ) : (
            <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
              {/* Companion App Phone + Sparkle */}
              <rect x="11" y="5" width="18" height="30" rx="4" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
              <rect x="13.5" y="9.5" width="13" height="19" rx="2" fill={primary} opacity="0.18" />
              <circle cx="20" cy="31.5" r="1.5" fill={ink} />
              <path d="M20 14 L21.5 18 L25.5 19.5 L21.5 21 L20 25 L18.5 21 L14.5 19.5 L18.5 18 Z" fill={primary} />
            </svg>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5C5249]">
            {hasExtras ? 'Optional Props' : 'Companion App'}
          </p>
          {hasExtras ? (
            <div className="flex flex-wrap gap-1 mt-0.5">
              {extras.map((extra) => (
                <span
                  key={extra}
                  className="inline-block text-xs font-bold leading-snug"
                  style={{ color: ink }}
                >
                  {extra}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs sm:text-[13px] font-bold leading-snug mt-0.5" style={{ color: ink }}>
              Decks, timer &amp; scores built in!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export interface TurnFlowStripProps {
  mode: GameMode;
  hasCoopMode?: boolean;
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
  ink: string;
}

interface FlowStepDef {
  title: string;
  subtitle: string;
  icon: 'setup' | 'secret' | 'action' | 'score';
}

const MODE_FLOW_STEPS: Record<GameMode, FlowStepDef[]> = {
  Cooperative: [
    { title: 'Team Up', subtitle: 'Grab boards together', icon: 'setup' },
    { title: 'Reveal Cue', subtitle: 'Draw secret or card', icon: 'secret' },
    { title: 'Sync Minds', subtitle: 'Write, draw, or deduce', icon: 'action' },
    { title: 'Rank Up!', subtitle: 'Beat the shared goal', icon: 'score' },
  ],
  Teams: [
    { title: 'Split Teams', subtitle: 'Pick starting clue-giver', icon: 'setup' },
    { title: 'Peek Prompt', subtitle: 'App deals the card', icon: 'secret' },
    { title: 'Beat Clock', subtitle: 'Clue, sketch, or pass!', icon: 'action' },
    { title: 'Score & Swap', subtitle: 'Tally pts & rotate', icon: 'score' },
  ],
  'Hidden Role': [
    { title: 'Deal Roles', subtitle: 'Secret peek on phone', icon: 'setup' },
    { title: 'Drop Clues', subtitle: 'Prove you know—or bluff!', icon: 'secret' },
    { title: 'Debate', subtitle: 'Spot the sneaky player', icon: 'action' },
    { title: 'Unmask!', subtitle: 'Vote & award points', icon: 'score' },
  ],
  Competitive: [
    { title: 'Deal / Roll', subtitle: 'Fresh prompt or dice', icon: 'setup' },
    { title: 'Play Secretly', subtitle: 'Write, draw, or bid', icon: 'secret' },
    { title: 'Big Reveal', subtitle: 'Flip boards on 3-2-1!', icon: 'action' },
    { title: 'Score Points', subtitle: 'Tally & next round', icon: 'score' },
  ],
};

function FlowStepIcon({
  icon,
  color,
}: {
  icon: FlowStepDef['icon'];
  color: string;
}) {
  switch (icon) {
    case 'setup':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="3" y="4" width="14" height="12" rx="2.5" fill="none" stroke={color} strokeWidth="2" />
          <path d="M7 19 H17 M18 8 L21 11 L18 14" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'secret':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <path d="M2.5 12 C5 7 9 5.5 12 5.5 C15 5.5 19 7 21.5 12 C19 17 15 18.5 12 18.5 C9 18.5 5 17 2.5 12 Z" fill="none" stroke={color} strokeWidth="2" />
          <circle cx="12" cy="12" r="3" fill={color} />
        </svg>
      );
    case 'action':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <path d="M13 3 L5 14 H11.5 L10.5 21 L19 10 H12.5 Z" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'score':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <path d="M12 3 L14.8 8.7 L21 9.6 L16.5 14 L17.6 20.2 L12 17.2 L6.4 20.2 L7.5 14 L3 9.6 L9.2 8.7 Z" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );
  }
}

/**
 * Compact horizontal 4-step turn-loop visual diagram customized to the game's mode
 * (Cooperative / Teams / Hidden Role / Competitive) with playful connecting arrows.
 */
export function TurnFlowStrip({
  mode,
  hasCoopMode,
  primary,
  secondary,
  accent,
  surface,
  ink,
}: TurnFlowStripProps) {
  const steps = MODE_FLOW_STEPS[mode] || MODE_FLOW_STEPS.Competitive;
  const stepColors = [primary, secondary, '#D97706', primary];

  return (
    <div
      className="rounded-2xl p-3.5 sm:p-4"
      style={{
        backgroundColor: surface,
        border: `1.5px solid color-mix(in srgb, ${primary} 22%, #E5D9C5)`,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span
            className="inline-block w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: primary }}
            aria-hidden="true"
          />
          <span className="font-playful text-xs font-bold uppercase tracking-wider" style={{ color: ink }}>
            Round Rhythm · {mode}
          </span>
        </div>

        {hasCoopMode && (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
            style={{
              backgroundColor: '#DCFCE7',
              color: '#166534',
              border: '1px solid #86EFAC',
            }}
          >
            ★ Co-op Mode Included
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 relative">
        {steps.map((step, idx) => {
          const badgeColor = stepColors[idx % stepColors.length];
          return (
            <div key={step.title} className="relative flex items-stretch">
              <div
                className="w-full rounded-xl bg-[#FFFFFF] px-3 py-2.5 flex flex-col items-start gap-1 shadow-2xs"
                style={{ border: `1.5px solid color-mix(in srgb, ${badgeColor} 28%, #E5D9C5)` }}
              >
                <div className="w-full flex items-center justify-between gap-1">
                  <span
                    className="w-5 h-5 rounded-full text-[11px] font-extrabold text-white flex items-center justify-center tabular-nums"
                    style={{ backgroundColor: badgeColor }}
                  >
                    {idx + 1}
                  </span>
                  <FlowStepIcon icon={step.icon} color={badgeColor} />
                </div>
                <p className="font-playful text-xs sm:text-[13px] font-bold leading-tight mt-0.5" style={{ color: ink }}>
                  {step.title}
                </p>
                <p className="text-[11px] text-[#5C5249] leading-snug">{step.subtitle}</p>
              </div>

              {/* Playful horizontal connector arrow on sm+ between steps */}
              {idx < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className="hidden sm:flex items-center justify-center absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 w-3 h-5 pointer-events-none"
                >
                  <svg viewBox="0 0 12 16" className="w-3 h-4">
                    <path
                      d="M2 3 L9 8 L2 13"
                      fill="none"
                      stroke={accent}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </div>
          );
        })}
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
 * Warm paper sticky-note callout pinned with a translucent torn-edge washi tape SVG
 * at the top—ideal for Pro Tips, Golden Rules, Co-op Twists, and Companion App hints.
 */
export function TapedStickyNote({
  title,
  body,
  variant = 'tip',
  tapeColor,
  tilt = 'left',
}: TapedStickyNoteProps) {
  const palette = STICKY_VARIANTS[variant];
  const resolvedTape = tapeColor || palette.defaultTape;

  const tiltClass =
    tilt === 'left'
      ? '-rotate-[0.6deg] hover:rotate-0'
      : tilt === 'right'
        ? 'rotate-[0.6deg] hover:rotate-0'
        : '';

  return (
    <aside
      className={`relative pt-3 transition-transform duration-200 ${tiltClass}`}
    >
      {/* Translucent Torn-Edge Washi Tape SVG pinned across top center */}
      <svg
        viewBox="0 0 110 26"
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 z-20 drop-shadow-2xs"
      >
        <polygon
          points="4,4 106,2 103,8 107,14 104,22 2,24 6,17 2,11"
          fill={resolvedTape}
          fillOpacity="0.34"
        />
        <line x1="14" y1="7" x2="96" y2="5.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.45" strokeDasharray="6 6" />
        <line x1="12" y1="18" x2="94" y2="16.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.35" strokeDasharray="4 7" />
      </svg>

      {/* Warm Sticky Note Paper Card */}
      <div
        className="relative overflow-hidden rounded-xl px-4 py-3.5 sm:px-5 sm:py-4"
        style={{
          backgroundColor: palette.bg,
          border: `1.5px solid ${palette.border}`,
          boxShadow:
            '0 2px 4px rgba(34, 29, 26, 0.05), 0 10px 18px -10px rgba(34, 29, 26, 0.16)',
        }}
      >
        {/* Subtle horizontal notebook rules */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'repeating-linear-gradient(transparent, transparent 23px, rgba(120, 108, 97, 0.35) 24px)',
          }}
        />

        {/* Folded bottom-right sticky note corner */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 w-4 h-4"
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
              className="font-marker text-base sm:text-[17px] font-bold tracking-wide leading-tight"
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
