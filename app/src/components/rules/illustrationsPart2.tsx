import type { ComponentType } from 'react';

export interface RuleIllustrationProps {
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
  ink: string;
}

const SANS = "var(--font-sans, 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif)";
const DISPLAY = "var(--font-display, 'Fraunces', 'Playfair Display', Georgia, serif)";
const HAND = "var(--font-hand, 'Caveat', 'Patrick Hand', 'Comic Sans MS', cursive)";

/**
 * #18 Master Word — Narrowing 7-round deduction funnel, Guide count badges,
 * Guide Joker highlight, and Red Solution Seal.
 */
function MasterWordIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Master Word diagram showing narrowing clue rows, Guide Hot Clue counts, and a red Solution seal guessing WHALE"
    >
      <defs>
        <pattern id="mw-dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.2" fill={primary} opacity="0.12" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />
      <rect x="0" y="0" width="480" height="240" rx="16" fill="url(#mw-dots)" />

      {/* Funnel backdrop trapezoid */}
      <polygon
        points="26,22 292,22 240,174 78,174"
        fill={primary}
        opacity="0.07"
      />

      {/* Round 1 row (wide) */}
      <g transform="translate(24, 24)">
        <rect x="0" y="0" width="268" height="36" rx="10" fill="#FFFFFF" stroke={primary} strokeWidth="1.8" />
        <text x="12" y="13" fontSize="8.5" fontWeight="800" fill={primary} fontFamily={SANS} letterSpacing="0.8">
          ROUND 1
        </text>
        <rect x="12" y="17" width="54" height="14" rx="5" fill="#EEF2FF" />
        <text x="39" y="27" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          Animal
        </text>
        <rect x="72" y="17" width="54" height="14" rx="5" fill="#EEF2FF" />
        <text x="99" y="27" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          Ocean
        </text>
        <rect x="132" y="17" width="46" height="14" rx="5" fill="#EEF2FF" />
        <text x="155" y="27" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          Green
        </text>
        {/* Guide count pill */}
        <rect x="194" y="6" width="66" height="24" rx="12" fill="#047857" />
        <text x="227" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          2 ✓  ?
        </text>
      </g>

      {/* Arrow 1->2 */}
      <path d="M158 62 L158 72" stroke={primary} strokeWidth="2" strokeDasharray="3 2" />
      <polygon points="153,70 163,70 158,76" fill={primary} />

      {/* Round 2 row (narrower) */}
      <g transform="translate(42, 76)">
        <rect x="0" y="0" width="232" height="36" rx="10" fill="#FFFFFF" stroke={primary} strokeWidth="1.8" />
        <text x="12" y="13" fontSize="8.5" fontWeight="800" fill={primary} fontFamily={SANS} letterSpacing="0.8">
          ROUND 2
        </text>
        <rect x="12" y="17" width="52" height="14" rx="5" fill="#EEF2FF" />
        <text x="38" y="27" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          Mammal
        </text>
        <rect x="69" y="17" width="42" height="14" rx="5" fill="#EEF2FF" />
        <text x="90" y="27" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          Giant
        </text>
        <rect x="116" y="17" width="40" height="14" rx="5" fill="#EEF2FF" />
        <text x="136" y="27" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          Tail
        </text>
        <rect x="166" y="6" width="58" height="24" rx="12" fill="#047857" />
        <text x="195" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          3 ✓ !
        </text>
      </g>

      {/* Arrow 2->3 */}
      <path d="M158 114 L158 124" stroke={primary} strokeWidth="2" strokeDasharray="3 2" />
      <polygon points="153,122 163,122 158,128" fill={primary} />

      {/* Round 3 row with Guide Joker circle */}
      <g transform="translate(58, 128)">
        <rect x="0" y="0" width="200" height="36" rx="10" fill="#FFFFFF" stroke={primary} strokeWidth="1.8" />
        <text x="12" y="13" fontSize="8.5" fontWeight="800" fill={primary} fontFamily={SANS} letterSpacing="0.8">
          ROUND 3
        </text>
        {/* Joker-circled clue */}
        <rect x="12" y="16" width="66" height="16" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" />
        <text x="45" y="27.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#92400E" fontFamily={SANS}>
          ★ Blowhole
        </text>
        <rect x="84" y="17" width="44" height="14" rx="5" fill="#EEF2FF" />
        <text x="106" y="27" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          Song
        </text>
        <rect x="136" y="6" width="56" height="24" rx="12" fill="#047857" />
        <text x="164" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          2 ✓ !
        </text>
      </g>

      {/* Funnel final arrow into Red Solution Seal */}
      <path d="M158 166 L158 179" stroke="#DC2626" strokeWidth="2.5" />
      <polygon points="152,176 164,176 158,184" fill="#DC2626" />

      {/* Red Solution Banner */}
      <g transform="translate(68, 184)">
        <rect x="0" y="0" width="180" height="40" rx="20" fill="#DC2626" />
        <rect x="4" y="4" width="172" height="32" rx="16" fill="none" stroke="#FECACA" strokeWidth="1.2" strokeDasharray="4 3" />
        <text x="90" y="17" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#FEE2E2" fontFamily={SANS} letterSpacing="1">
          RED SOLUTION GUESS
        </text>
        <text x="90" y="32" textAnchor="middle" fontSize="14" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          &ldquo;WHALE!&rdquo; ✓
        </text>
      </g>

      {/* Right Panel: Guide's Secret Card + 3 Red Solution Seals */}
      <g transform="translate(310, 24)">
        <rect x="0" y="0" width="148" height="196" rx="14" fill="#FFFFFF" stroke={secondary} strokeWidth="2" />
        <rect x="0" y="0" width="148" height="32" rx="14" fill={primary} />
        <rect x="0" y="18" width="148" height="14" fill={primary} />
        <text x="74" y="21" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#FFFFFF" fontFamily={SANS} letterSpacing="0.8">
          THE SILENT GUIDE
        </text>

        {/* Stylized magnifying glass icon */}
        <circle cx="74" cy="64" r="18" fill="#FEF3C7" stroke={accent} strokeWidth="2.5" />
        <line x1="87" y1="77" x2="98" y2="88" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        <text x="74" y="69" textAnchor="middle" fontSize="12" fontWeight="900" fill={ink} fontFamily={SANS}>
          ?
        </text>

        <text x="74" y="102" textAnchor="middle" fontSize="9.8" fontWeight="800" fill={ink} fontFamily={SANS}>
          Hot Clues count only—
        </text>
        <text x="74" y="116" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#525B6E" fontFamily={SANS}>
          never WHICH clues!
        </text>

        {/* Divider */}
        <line x1="16" y1="128" x2="132" y2="128" stroke="#E5DFD3" strokeWidth="1.5" strokeDasharray="3 3" />

        <text x="74" y="145" textAnchor="middle" fontSize="9" fontWeight="800" fill="#991B1B" fontFamily={SANS} letterSpacing="0.6">
          3 SOLUTION SEALS
        </text>
        {/* 3 seals */}
        <g transform="translate(22, 154)">
          <circle cx="18" cy="14" r="14" fill="#DC2626" />
          <text x="18" y="18" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
            ✓
          </text>
          <circle cx="52" cy="14" r="14" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.8" />
          <text x="52" y="18" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991B1B" fontFamily={SANS}>
            2
          </text>
          <circle cx="86" cy="14" r="14" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.8" />
          <text x="86" y="18" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991B1B" fontFamily={SANS}>
            3
          </text>
        </g>
      </g>
    </svg>
  );
}

/**
 * #19 Minute to Win It — Dramatic 60-second game-show stopwatch + cup pyramid
 * & bouncing ping-pong stunt blueprint under studio spotlight.
 */
function MinuteToWinItIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Minute to Win It diagram showing a 60-second studio stopwatch and a cup-stacking ping-pong stunt blueprint"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />
      {/* Studio spotlight beams */}
      <polygon points="120,0 32,240 208,240" fill={accent} opacity="0.11" />
      <polygon points="340,0 240,240 450,240" fill={primary} opacity="0.08" />

      {/* Festive sparkles */}
      <circle cx="38" cy="36" r="4" fill={accent} />
      <circle cx="204" cy="40" r="3" fill={secondary} />
      <circle cx="446" cy="34" r="4.5" fill={accent} />
      <circle cx="44" cy="208" r="3.5" fill={primary} opacity="0.5" />

      {/* Left: Giant 60s Studio Stopwatch */}
      <g transform="translate(114, 128)">
        {/* Top plunger & neck */}
        <rect x="-12" y="-88" width="24" height="10" rx="4" fill={ink} />
        <rect x="-20" y="-96" width="40" height="11" rx="5" fill={accent} stroke={ink} strokeWidth="2" />
        {/* Side button */}
        <rect x="48" y="-64" width="16" height="10" rx="4" transform="rotate(35 56 -59)" fill={secondary} stroke={ink} strokeWidth="1.8" />
        {/* Outer rim */}
        <circle cx="0" cy="0" r="76" fill={primary} stroke={ink} strokeWidth="2.5" />
        <circle cx="0" cy="0" r="65" fill="#FFFFFF" stroke={ink} strokeWidth="1.5" />
        {/* Urgent red/coral final-15s wedge */}
        <path d="M 0 0 L 0 -58 A 58 58 0 0 1 58 0 Z" fill="#FDE68A" opacity="0.7" />
        <path d="M 0 0 L -52 -26 A 58 58 0 0 1 0 -58 Z" fill="#FECDD3" opacity="0.85" />
        {/* Tick marks */}
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
          <line
            key={deg}
            x1="0"
            y1="-58"
            x2="0"
            y2={deg % 90 === 0 ? '-48' : '-53'}
            stroke={ink}
            strokeWidth={deg % 90 === 0 ? '2.5' : '1.4'}
            transform={`rotate(${deg})`}
          />
        ))}
        {/* Stopwatch hand */}
        <line x1="0" y1="8" x2="26" y2="-40" stroke="#DC2626" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="0" cy="0" r="5.5" fill={ink} />
        {/* Digital readout pill */}
        <rect x="-36" y="16" width="72" height="24" rx="8" fill={ink} />
        <text x="0" y="33" textAnchor="middle" fontSize="14" fontWeight="900" fill="#FEF3C7" fontFamily={SANS}>
          0:60
        </text>
        <text x="0" y="-20" textAnchor="middle" fontSize="9" fontWeight="900" fill={primary} fontFamily={SANS} letterSpacing="0.8">
          SECONDS
        </text>
      </g>

      {/* Right: Stunt Blueprint Card */}
      <g transform="translate(222, 24)">
        <rect x="0" y="0" width="234" height="192" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2.2" />
        {/* Blueprint header strip */}
        <rect x="0" y="0" width="234" height="34" rx="14" fill={primary} />
        <rect x="0" y="18" width="234" height="16" fill={primary} />
        <text x="16" y="22" fontSize="10.5" fontWeight="800" fill="#FFFFFF" fontFamily={SANS} letterSpacing="0.9">
          STUNT BLUEPRINT #14
        </text>
        <rect x="172" y="8" width="50" height="18" rx="9" fill="#FEF3C7" />
        <text x="197" y="20.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          +1 PT
        </text>

        {/* Table surface line */}
        <line x1="20" y1="146" x2="214" y2="146" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />

        {/* 3-2-1 Pyramid of Coral Party Cups */}
        {/* Bottom row (3 cups) */}
        {[82, 120, 158].map((cx) => (
          <g key={`b-${cx}`} transform={`translate(${cx}, 116)`}>
            <polygon points="-14,0 14,0 11,30 -11,30" fill="#E11D48" stroke={ink} strokeWidth="1.8" />
            <rect x="-15" y="-3" width="30" height="5" rx="2.5" fill="#FFF1F2" stroke={ink} strokeWidth="1.4" />
          </g>
        ))}
        {/* Middle row (2 cups) */}
        {[101, 139].map((cx) => (
          <g key={`m-${cx}`} transform={`translate(${cx}, 86)`}>
            <polygon points="-14,0 14,0 11,30 -11,30" fill="#F43F5E" stroke={ink} strokeWidth="1.8" />
            <rect x="-15" y="-3" width="30" height="5" rx="2.5" fill="#FFF1F2" stroke={ink} strokeWidth="1.4" />
          </g>
        ))}
        {/* Top cup */}
        <g transform="translate(120, 56)">
          <polygon points="-14,0 14,0 11,30 -11,30" fill="#FB7185" stroke={ink} strokeWidth="1.8" />
          <rect x="-15" y="-3" width="30" height="5" rx="2.5" fill="#FFF1F2" stroke={ink} strokeWidth="1.4" />
        </g>

        {/* Bouncing Ping-Pong Ball Arc */}
        <path
          d="M 28 118 Q 52 44 74 140 Q 94 26 119 48"
          fill="none"
          stroke={accent}
          strokeWidth="2.5"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
        <circle cx="119" cy="46" r="8.5" fill="#FEF3C7" stroke="#B45309" strokeWidth="2" />
        {/* Impact burst */}
        <path d="M135 42 L143 38 M137 49 L146 50" stroke={accent} strokeWidth="2" strokeLinecap="round" />

        {/* Footer instruction */}
        <rect x="14" y="156" width="206" height="24" rx="8" fill="#F0FDFA" stroke={primary} strokeWidth="1.2" />
        <text x="117" y="172" textAnchor="middle" fontSize="10" fontWeight="800" fill={ink} fontFamily={SANS}>
          Beat the clock or race head-to-head!
        </text>
      </g>
    </svg>
  );
}

/**
 * #20 MonsDRAWsity — Witness memorizes a goofy 3-eyed monster for 20s,
 * describes it with words only, and 3 players sketch wildly different boards!
 */
function MonsdrawsityIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="MonsDRAWsity diagram showing a 20-second goofy three-eyed monster card and three player sketch whiteboards"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Left: Witness Monster Card */}
      <g transform="translate(20, 22)">
        <rect x="0" y="0" width="152" height="196" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2.4" />
        <rect x="0" y="0" width="152" height="28" rx="14" fill={primary} />
        <rect x="0" y="14" width="152" height="14" fill={primary} />
        <text x="12" y="19" fontSize="9.5" fontWeight="800" fill="#FFFFFF" fontFamily={SANS} letterSpacing="0.7">
          WITNESS CARD
        </text>
        {/* 20s badge */}
        <rect x="108" y="5" width="36" height="18" rx="9" fill="#FEF3C7" />
        <text x="126" y="17.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          20s!
        </text>

        {/* Goofy Monster Drawing */}
        <g transform="translate(76, 112)">
          {/* Antennae */}
          <path d="M-14 -38 Q-24 -56 -30 -52" fill="none" stroke={ink} strokeWidth="2.2" />
          <circle cx="-32" cy="-52" r="5" fill={accent} stroke={ink} strokeWidth="1.5" />
          <path d="M14 -38 Q24 -56 30 -52" fill="none" stroke={ink} strokeWidth="2.2" />
          <circle cx="32" cy="-52" r="5" fill="#10B981" stroke={ink} strokeWidth="1.5" />
          {/* Four waving arms */}
          <path d="M-32 -8 Q-52 -18 -54 -6" fill="none" stroke={primary} strokeWidth="5" strokeLinecap="round" />
          <path d="M-30 14 Q-48 22 -52 14" fill="none" stroke={primary} strokeWidth="5" strokeLinecap="round" />
          <path d="M32 -8 Q52 -18 54 -6" fill="none" stroke={primary} strokeWidth="5" strokeLinecap="round" />
          <path d="M30 14 Q48 20 50 10" fill="none" stroke={primary} strokeWidth="5" strokeLinecap="round" />
          {/* Tiny teacup in right hand */}
          <rect x="44" y="-13" width="12" height="9" rx="2" fill="#FFFFFF" stroke={ink} strokeWidth="1.4" />
          <path d="M56 -11 Q60 -9 56 -6" fill="none" stroke={ink} strokeWidth="1.3" />
          {/* Legs */}
          <line x1="-14" y1="34" x2="-16" y2="52" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="14" y1="34" x2="16" y2="52" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="-19" cy="54" rx="9" ry="4.5" fill="#E11D48" stroke={ink} strokeWidth="1.5" />
          <ellipse cx="19" cy="54" rx="9" ry="4.5" fill="#E11D48" stroke={ink} strokeWidth="1.5" />
          {/* Fuzzy purple body */}
          <ellipse cx="0" cy="0" rx="34" ry="38" fill={primary} opacity="0.88" stroke={ink} strokeWidth="2.2" />
          {/* Belly spots */}
          <circle cx="-14" cy="18" r="4" fill="#DDD6FE" />
          <circle cx="15" cy="20" r="3.5" fill="#DDD6FE" />
          <circle cx="2" cy="26" r="3" fill="#DDD6FE" />
          {/* 3 Mismatched Googly Eyes */}
          <circle cx="-15" cy="-14" r="8.5" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
          <circle cx="-13" cy="-14" r="3.5" fill={ink} />
          <circle cx="0" cy="-22" r="6.5" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
          <circle cx="1" cy="-21" r="2.8" fill={ink} />
          <circle cx="15" cy="-12" r="9.5" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
          <circle cx="13" cy="-12" r="4" fill={ink} />
          {/* Goofy smile with 1 tooth */}
          <path d="M-12 2 Q0 12 12 2" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="-3" y="4" width="5" height="5" rx="1" fill="#FFFFFF" />
          {/* Sunny Marigold Bowtie */}
          <polygon points="-13,13 0,18 -13,23" fill="#F59E0B" stroke={ink} strokeWidth="1.3" />
          <polygon points="13,13 0,18 13,23" fill="#F59E0B" stroke={ink} strokeWidth="1.3" />
          <circle cx="0" cy="18" r="3.2" fill="#FEF3C7" stroke={ink} strokeWidth="1.2" />
        </g>

        <text x="76" y="186" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={ink} fontFamily={SANS}>
          Memorize, then hide!
        </text>
      </g>

      {/* Center Speech Callout Arrow */}
      <g transform="translate(178, 86)">
        <rect x="0" y="0" width="66" height="56" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" />
        <text x="33" y="16" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          WORDS ONLY
        </text>
        <text x="33" y="31" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={HAND}>
          &ldquo;3 eyes!
        </text>
        <text x="33" y="44" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={HAND}>
          Bowtie!&rdquo;
        </text>
        <path d="M20 62 L52 62" stroke={primary} strokeWidth="2.5" strokeLinecap="round" />
        <polygon points="49,56 61,62 49,68" fill={primary} />
      </g>

      {/* Right: 3 Sketch Artist Whiteboards */}
      {/* Board 1 (Top-left — Winner) */}
      <g transform="translate(254, 18)">
        <rect x="0" y="0" width="98" height="92" rx="9" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2.2" />
        {/* Close sketch */}
        <ellipse cx="49" cy="44" rx="20" ry="22" fill="none" stroke={primary} strokeWidth="2" />
        <circle cx="40" cy="36" r="4" fill="none" stroke={ink} strokeWidth="1.5" />
        <circle cx="49" cy="30" r="3.5" fill="none" stroke={ink} strokeWidth="1.5" />
        <circle cx="58" cy="36" r="4.5" fill="none" stroke={ink} strokeWidth="1.5" />
        <polygon points="41,54 49,57 41,60" fill="#F59E0B" />
        <polygon points="57,54 49,57 57,60" fill="#F59E0B" />
        <path d="M29 42 L18 36 M69 42 L80 36" stroke={primary} strokeWidth="2" strokeLinecap="round" />
        {/* Witness Pick Ribbon */}
        <rect x="6" y="70" width="86" height="17" rx="8.5" fill="#047857" />
        <text x="49" y="81.5" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          ★ WITNESS +1 PT
        </text>
      </g>

      {/* Board 2 (Top-right — Chaotic Misinterpretation) */}
      <g transform="translate(362, 26)">
        <rect x="0" y="0" width="98" height="92" rx="9" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2.2" />
        {/* Hilarious boxy spider-creature */}
        <rect x="30" y="24" width="38" height="32" rx="4" fill="none" stroke="#E11D48" strokeWidth="2" />
        <circle cx="38" cy="34" r="3" fill={ink} />
        <circle cx="49" cy="34" r="3" fill={ink} />
        <circle cx="60" cy="34" r="3" fill={ink} />
        <circle cx="44" cy="43" r="2.5" fill={ink} />
        <circle cx="54" cy="43" r="2.5" fill={ink} />
        <path d="M30 34 L16 28 M68 34 L82 28 M36 56 L32 66 M62 56 L66 66" stroke="#E11D48" strokeWidth="2" strokeLinecap="round" />
        <rect x="14" y="70" width="70" height="16" rx="8" fill="#F1F5F9" />
        <text x="49" y="81" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#475569" fontFamily={SANS}>
          &ldquo;Wait, 5 eyes?&rdquo;
        </text>
      </g>

      {/* Board 3 (Bottom-center — Group Vote) */}
      <g transform="translate(296, 126)">
        <rect x="0" y="0" width="128" height="94" rx="9" fill="#FFFFFF" stroke={secondary} strokeWidth="2.2" />
        <ellipse cx="64" cy="42" rx="22" ry="20" fill="none" stroke="#2563EB" strokeWidth="2" />
        <circle cx="54" cy="36" r="4" fill="none" stroke={ink} strokeWidth="1.5" />
        <circle cx="64" cy="31" r="3" fill="none" stroke={ink} strokeWidth="1.5" />
        <circle cx="74" cy="36" r="4" fill="none" stroke={ink} strokeWidth="1.5" />
        <path d="M56 47 Q64 53 72 47" fill="none" stroke={ink} strokeWidth="1.8" />
        {/* Big bowtie */}
        <polygon points="52,55 64,60 52,65" fill="#F59E0B" />
        <polygon points="76,55 64,60 76,65" fill="#F59E0B" />
        <rect x="12" y="72" width="104" height="17" rx="8.5" fill={primary} />
        <text x="64" y="83.5" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          GROUP VOTE +1 PT
        </text>
      </g>
    </svg>
  );
}

/**
 * #21 Pictionary — Bold dry-erase marker sketching a visual pun clue
 * (Sun + Flower = Sunflower!) with teammates shouting guesses & 60s sandglass.
 */
function PictionaryIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Pictionary diagram showing a dry-erase marker sketching a sun and flower while teammates shout Sunflower"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Left: Framed Dry-Erase Whiteboard */}
      <g transform="translate(22, 22)">
        {/* Metallic board border */}
        <rect x="0" y="0" width="246" height="184" rx="12" fill="#CBD5E1" stroke="#64748B" strokeWidth="2" />
        <rect x="7" y="7" width="232" height="164" rx="8" fill="#FFFFFF" />
        {/* Bottom marker ledge */}
        <rect x="28" y="177" width="190" height="11" rx="4" fill="#94A3B8" stroke="#475569" strokeWidth="1.2" />

        {/* No-letters crossed badge */}
        <rect x="150" y="14" width="82" height="20" rx="10" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.3" />
        <text x="191" y="27.5" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#B91C1C" fontFamily={SANS}>
          ✕ NO WORDS
        </text>

        {/* Sun Doodle (left half of whiteboard) */}
        <g transform="translate(62, 92)">
          <circle cx="0" cy="0" r="20" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.8" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line
              key={a}
              x1="0"
              y1="-25"
              x2="0"
              y2="-34"
              stroke="#D97706"
              strokeWidth="2.8"
              strokeLinecap="round"
              transform={`rotate(${a})`}
            />
          ))}
        </g>

        {/* Plus sign */}
        <text x="114" y="100" textAnchor="middle" fontSize="24" fontWeight="900" fill="#2563EB" fontFamily={HAND}>
          +
        </text>

        {/* Flower Doodle (right half of whiteboard) */}
        <g transform="translate(166, 86)">
          {/* Stem & leaves */}
          <path d="M0 16 Q-4 42 2 62" fill="none" stroke="#059669" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M0 44 Q-18 36 -14 52 Q-4 54 0 44" fill="#D1FAE5" stroke="#059669" strokeWidth="2" />
          <path d="M1 38 Q18 30 15 46 Q6 48 1 38" fill="#D1FAE5" stroke="#059669" strokeWidth="2" />
          {/* Petals */}
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse
              key={a}
              cx="0"
              cy="-19"
              rx="8"
              ry="12"
              fill="#FFE4E6"
              stroke={primary}
              strokeWidth="2.2"
              transform={`rotate(${a})`}
            />
          ))}
          <circle cx="0" cy="0" r="10" fill="#FDE68A" stroke={ink} strokeWidth="2" />
        </g>

        {/* Angled Dry-Erase Marker mid-sketch */}
        <g transform="translate(194, 52) rotate(-32)">
          <rect x="0" y="0" width="58" height="14" rx="4" fill={primary} stroke={ink} strokeWidth="1.6" />
          <rect x="12" y="2" width="26" height="10" rx="2" fill="#FFFFFF" opacity="0.88" />
          <polygon points="0,3 -10,7 0,11" fill={ink} />
        </g>
      </g>

      {/* Right: Shouting Teammates Bubbles */}
      <g transform="translate(284, 20)">
        {/* Guess 1 */}
        <rect x="18" y="0" width="136" height="32" rx="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.8" />
        <polygon points="18,18 6,24 22,26" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        <text x="86" y="20" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#525B6E" fontFamily={SANS}>
          &ldquo;Summer daisy?!&rdquo;
        </text>

        {/* Guess 2 */}
        <rect x="34" y="42" width="138" height="32" rx="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.8" />
        <polygon points="34,60 22,66 38,68" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        <text x="103" y="62" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#525B6E" fontFamily={SANS}>
          &ldquo;Hot garden?!&rdquo;
        </text>

        {/* Winning Shout Burst */}
        <rect x="4" y="86" width="172" height="44" rx="14" fill={primary} stroke={ink} strokeWidth="2" />
        <text x="90" y="104" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FEF3C7" fontFamily={SANS} letterSpacing="0.8">
          TEAMMATE SHOUTS:
        </text>
        <text x="90" y="122" textAnchor="middle" fontSize="15" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          &ldquo;SUNFLOWER!&rdquo; ★
        </text>

        {/* Bottom-right: 60s Sandglass + Roll Die */}
        <g transform="translate(6, 144)">
          <rect x="0" y="0" width="78" height="54" rx="10" fill="#FFFFFF" stroke={secondary} strokeWidth="1.8" />
          {/* Mini hourglass */}
          <path d="M16 12 L34 12 L25 27 L34 42 L16 42 L25 27 Z" fill="#FEF3C7" stroke={ink} strokeWidth="1.6" />
          <text x="54" y="25" textAnchor="middle" fontSize="12" fontWeight="900" fill={primary} fontFamily={SANS}>
            60s
          </text>
          <text x="54" y="39" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#525B6E" fontFamily={SANS}>
            TIMER
          </text>

          {/* Roll & Move Die */}
          <rect x="88" y="0" width="84" height="54" rx="10" fill="#FFFFFF" stroke={accent} strokeWidth="1.8" />
          <rect x="98" y="13" width="26" height="26" rx="5" fill="#FEF3C7" stroke={ink} strokeWidth="1.6" />
          <circle cx="105" cy="20" r="2.2" fill={ink} />
          <circle cx="117" cy="20" r="2.2" fill={ink} />
          <circle cx="111" cy="26" r="2.2" fill={ink} />
          <circle cx="105" cy="32" r="2.2" fill={ink} />
          <circle cx="117" cy="32" r="2.2" fill={ink} />
          <text x="148" y="25" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={ink} fontFamily={SANS}>
            ROLL &amp;
          </text>
          <text x="148" y="38" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={primary} fontFamily={SANS}>
            MOVE!
          </text>
        </g>
      </g>
    </svg>
  );
}

/**
 * #22 Prove It! — Countable stunt dare card with simultaneous Secret High Bid ("I can name 14!")
 * and YES / ×2 Bold Boost / NO crowd backing paddles.
 */
function ProveItIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Prove It diagram showing a stunt dare card with a simultaneous Secret High Bid of 14 and YES, NO, or times-2 Bold Boost crowd backing paddles"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Left: Stunt Dare Card + Highest Bid Whiteboard */}
      <g transform="translate(18, 18)">
        <rect x="0" y="0" width="198" height="106" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2.2" />
        <rect x="0" y="0" width="198" height="28" rx="14" fill={primary} />
        <rect x="0" y="14" width="198" height="14" fill={primary} />
        <text x="99" y="19" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#FFFFFF" fontFamily={SANS} letterSpacing="0.9">
          COUNTABLE STUNT CARD
        </text>
        <text x="99" y="54" textAnchor="middle" fontSize="11.2" fontWeight="800" fill={ink} fontFamily={SANS}>
          &ldquo;Name countries while
        </text>
        <text x="99" y="71" textAnchor="middle" fontSize="11.2" fontWeight="800" fill={ink} fontFamily={SANS}>
          balancing on 1 foot!&rdquo;
        </text>
        <rect x="48" y="80" width="102" height="18" rx="9" fill="#FEF3C7" />
        <text x="99" y="92.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#92400E" fontFamily={SANS}>
          ⏱ 60 SECONDS
        </text>
      </g>

      {/* Highest Bid Whiteboard below card */}
      <g transform="translate(20, 134)">
        <rect x="0" y="0" width="194" height="86" rx="12" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2.4" />
        <rect x="10" y="-11" width="128" height="20" rx="10" fill={accent} stroke={ink} strokeWidth="1.4" />
        <text x="74" y="2.5" textAnchor="middle" fontSize="8.5" fontWeight="900" fill={ink} fontFamily={SANS}>
          ★ SECRET HIGH BID
        </text>
        <text x="97" y="38" textAnchor="middle" fontSize="14" fontWeight="800" fill={ink} fontFamily={HAND}>
          &ldquo;I can name
        </text>
        <text x="97" y="64" textAnchor="middle" fontSize="22" fontWeight="900" fill={primary} fontFamily={DISPLAY}>
          14!&rdquo;
        </text>
        <rect x="136" y="56" width="50" height="20" rx="8" fill="#047857" />
        <text x="161" y="69.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          +3 PTS
        </text>
      </g>

      {/* Right: Well-Spaced Crowd Backing Paddles (zero overlap) */}
      <text x="348" y="32" textAnchor="middle" fontSize="10.5" fontWeight="900" fill={ink} fontFamily={SANS} letterSpacing="0.8">
        CROWD BACKS YES OR NO!
      </text>

      {/* Paddle 1: YES (Emerald) */}
      <g transform="translate(264, 114) rotate(-5)">
        <rect x="-5.5" y="32" width="11" height="42" rx="5" fill="#D97706" stroke={ink} strokeWidth="1.8" />
        <rect x="-34" y="-44" width="68" height="80" rx="13" fill="#047857" stroke={ink} strokeWidth="2.2" />
        <text x="0" y="-8" textAnchor="middle" fontSize="19" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          YES
        </text>
        <text x="0" y="12" textAnchor="middle" fontSize="9" fontWeight="800" fill="#A7F3D0" fontFamily={SANS}>
          CAN DO!
        </text>
        <text x="0" y="26" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          +1 YES
        </text>
      </g>

      {/* Paddle 2: Center Bold Boost x2 */}
      <g transform="translate(348, 110)">
        <rect x="-5.5" y="36" width="11" height="44" rx="5" fill="#B45309" stroke={ink} strokeWidth="1.8" />
        <rect x="-40" y="-48" width="80" height="88" rx="14" fill="#FEF3C7" stroke={ink} strokeWidth="2.2" />
        <rect x="-33" y="-41" width="66" height="19" rx="9.5" fill={secondary} />
        <text x="0" y="-28.5" textAnchor="middle" fontSize="8.2" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          BOLD BOOST
        </text>
        <text x="0" y="-1" textAnchor="middle" fontSize="22" fontWeight="900" fill={ink} fontFamily={DISPLAY}>
          ×2
        </text>
        <text x="0" y="16" textAnchor="middle" fontSize="8" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          ×2 BOOST:
        </text>
        <text x="0" y="29" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#B91C1C" fontFamily={SANS}>
          +2 / −1
        </text>
      </g>

      {/* Paddle 3: NO (Crimson) */}
      <g transform="translate(432, 114) rotate(5)">
        <rect x="-5.5" y="32" width="11" height="42" rx="5" fill="#D97706" stroke={ink} strokeWidth="1.8" />
        <rect x="-34" y="-44" width="68" height="80" rx="13" fill="#BE123C" stroke={ink} strokeWidth="2.2" />
        <text x="0" y="-8" textAnchor="middle" fontSize="19" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          NO
        </text>
        <text x="0" y="12" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FECDD3" fontFamily={SANS}>
          TOO BOLD!
        </text>
        <text x="0" y="26" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          +1 NO
        </text>
      </g>

      {/* Bottom payout summary pill */}
      <rect x="228" y="196" width="236" height="26" rx="13" fill="#FFFFFF" stroke={primary} strokeWidth="1.5" />
      <text x="346" y="213" textAnchor="middle" fontSize="9.2" fontWeight="800" fill={ink} fontFamily={SANS}>
        Nail 14 → Star +3 · YES +1 (+2 w/ ×2)!
      </text>
    </svg>
  );
}

/**
 * #23 Qwixx — 6 colorful dice (2 White + 4 Colored) above 4 colored lock-track rows.
 */
function QwixxIllustration({ primary, surface, ink }: RuleIllustrationProps) {
  const rows = [
    { label: 'RED', bg: '#FEE2E2', stroke: '#DC2626', pill: '#DC2626', nums: ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], crossed: [1, 3, 5] },
    { label: 'YEL', bg: '#FEF3C7', stroke: '#D97706', pill: '#B45309', nums: ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], crossed: [0, 4, 5] },
    { label: 'GRN', bg: '#D1FAE5', stroke: '#059669', pill: '#047857', nums: ['12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2'], crossed: [2, 5] },
    { label: 'BLU', bg: '#DBEAFE', stroke: '#2563EB', pill: '#1D4ED8', nums: ['12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2'], crossed: [1, 3, 6, 8, 10] },
  ];

  const dice = [
    { x: 30, fill: '#FFFFFF', text: ink, val: '4', ring: ink },
    { x: 70, fill: '#FFFFFF', text: ink, val: '3', ring: ink },
    { x: 184, fill: '#DC2626', text: '#FFFFFF', val: '5', ring: '#991B1B' },
    { x: 226, fill: '#F59E0B', text: ink, val: '2', ring: '#92400E' },
    { x: 268, fill: '#059669', text: '#FFFFFF', val: '6', ring: '#065F46' },
    { x: 310, fill: '#2563EB', text: '#FFFFFF', val: '4', ring: '#1E40AF' },
  ];

  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Qwixx diagram showing six dice and four colored left-to-right number rows with lock icons"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Top Dice Tray */}
      <g transform="translate(0, 14)">
        {/* White dice bracket */}
        <rect x="22" y="2" width="148" height="48" rx="11" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
        <text x="136" y="22" textAnchor="middle" fontSize="11" fontWeight="900" fill={primary} fontFamily={SANS}>
          = 7
        </text>
        <text x="136" y="37" textAnchor="middle" fontSize="8" fontWeight="800" fill="#525B6E" fontFamily={SANS}>
          EVERYONE!
        </text>

        {/* Colored dice bracket */}
        <rect x="176" y="2" width="282" height="48" rx="11" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.6" />
        <text x="404" y="22" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={ink} fontFamily={SANS}>
          WHITE + COLOR
        </text>
        <text x="404" y="37" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#525B6E" fontFamily={SANS}>
          Active Roller only
        </text>

        {dice.map((d, i) => (
          <g key={i} transform={`translate(${d.x}, 10)`}>
            <rect x="0" y="0" width="32" height="32" rx="7" fill={d.fill} stroke={d.ring} strokeWidth="2" />
            <text x="16" y="22" textAnchor="middle" fontSize="16" fontWeight="900" fill={d.text} fontFamily={SANS}>
              {d.val}
            </text>
          </g>
        ))}
      </g>

      {/* 4 Colored Lock-Track Rows */}
      <g transform="translate(22, 74)">
        {rows.map((row, rIdx) => {
          const y = rIdx * 34;
          const isLocked = rIdx === 3;
          return (
            <g key={row.label} transform={`translate(0, ${y})`}>
              <rect x="0" y="0" width="436" height="29" rx="7" fill={row.bg} stroke={row.stroke} strokeWidth="1.6" />
              {/* Row color tag */}
              <rect x="4" y="4" width="34" height="21" rx="5" fill={row.pill} />
              <text x="21" y="18" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
                {row.label}
              </text>
              {/* 11 Numbers */}
              {row.nums.map((n, nIdx) => {
                const bx = 43 + nIdx * 32;
                const isX = row.crossed.includes(nIdx);
                return (
                  <g key={n} transform={`translate(${bx}, 3.5)`}>
                    <rect x="0" y="0" width="28" height="22" rx="5" fill="#FFFFFF" stroke={row.stroke} strokeWidth="1" opacity="0.95" />
                    <text x="14" y="15" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ink} fontFamily={SANS}>
                      {n}
                    </text>
                    {isX && (
                      <>
                        <line x1="5" y1="4" x2="23" y2="18" stroke={row.stroke} strokeWidth="2.6" strokeLinecap="round" />
                        <line x1="23" y1="4" x2="5" y2="18" stroke={row.stroke} strokeWidth="2.6" strokeLinecap="round" />
                      </>
                    )}
                  </g>
                );
              })}
              {/* Lock box */}
              <g transform="translate(398, 3.5)">
                <rect
                  x="0"
                  y="0"
                  width="32"
                  height="22"
                  rx="5"
                  fill={isLocked ? '#F59E0B' : '#FFFFFF'}
                  stroke={row.stroke}
                  strokeWidth="1.4"
                />
                {/* Tiny padlock SVG */}
                <path
                  d="M12 10 V7.5 A4 4 0 0 1 20 7.5 V10"
                  fill="none"
                  stroke={isLocked ? ink : row.stroke}
                  strokeWidth="1.6"
                />
                <rect x="10" y="10" width="12" height="8.5" rx="2" fill={isLocked ? ink : row.stroke} />
              </g>
            </g>
          );
        })}
      </g>

      {/* Bottom Rule Strip */}
      <g transform="translate(22, 212)">
        <rect x="0" y="0" width="222" height="20" rx="10" fill={ink} />
        <text x="111" y="13.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          CROSS LEFT → RIGHT ONLY (NO GOING BACK!)
        </text>
        <rect x="232" y="0" width="204" height="20" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.2" />
        <text x="334" y="13.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#92400E" fontFamily={SANS}>
          5+ X&rsquo;s + End = LOCK ROW! (+1 X)
        </text>
      </g>
    </svg>
  );
}

/**
 * #24 Railroad Ink — Blueprint drafting board with connected Highway & Railway
 * tracks, Overpass, Station switch, Exits, and 4 rolled Route Dice.
 */
function RailroadInkIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Railroad Ink diagram showing a blueprint grid with connecting highway and railway tiles, an overpass, a station, and four route dice"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Left: Blueprint 5x5 Network Board */}
      <g transform="translate(36, 26)">
        <rect x="0" y="0" width="230" height="190" rx="10" fill="#EFF6FF" stroke={primary} strokeWidth="2.4" />
        {/* Grid lines (5 cols x 4 rows of 46x46-ish -> 5x4 = 230x184) */}
        {[46, 92, 138, 184].map((x) => (
          <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="190" stroke={primary} strokeWidth="1" opacity="0.22" />
        ))}
        {[47.5, 95, 142.5].map((y) => (
          <line key={`h-${y}`} x1="0" y1={y} x2="230" y2={y} stroke={primary} strokeWidth="1" opacity="0.22" />
        ))}

        {/* Center bonus zone tint */}
        <rect x="46" y="47.5" width="138" height="95" fill="#DBEAFE" opacity="0.55" stroke={primary} strokeWidth="1.2" strokeDasharray="4 3" />

        {/* EXIT markers */}
        <rect x="98" y="-12" width="34" height="14" rx="4" fill="#DC2626" />
        <text x="115" y="-2" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          EXIT
        </text>
        <rect x="-24" y="64" width="28" height="14" rx="4" fill={ink} />
        <text x="-10" y="74" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          EXIT
        </text>
        <rect x="98" y="188" width="34" height="14" rx="4" fill={ink} />
        <text x="115" y="198" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          EXIT
        </text>
        <rect x="224" y="112" width="28" height="14" rx="4" fill="#DC2626" />
        <text x="238" y="122" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          EXIT
        </text>

        {/* RAILWAY Track: Left Exit (0,71) -> Overpass (115,71) -> Station (161,71) -> Down to (161,166) -> Left to Bottom Exit (115,190) */}
        <path
          d="M 0 71 L 161 71 Q 161 166 115 166 L 115 190"
          fill="none"
          stroke={ink}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M 0 71 L 161 71 Q 161 166 115 166 L 115 190"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeDasharray="3 5"
        />

        {/* HIGHWAY Track: Top Exit (115,0) -> Overpass (115,71) -> Down to (115,119) -> Right to Right Exit (230,119) */}
        {/* White bridge casing over railway at (115, 71) */}
        <line x1="115" y1="54" x2="115" y2="88" stroke="#FFFFFF" strokeWidth="14" />
        <path
          d="M 115 0 L 115 119 L 230 119"
          fill="none"
          stroke="#DC2626"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 115 0 L 115 119 L 230 119"
          fill="none"
          stroke="#FEF3C7"
          strokeWidth="2"
          strokeDasharray="6 5"
        />

        {/* Station Hub square at (161, 71) */}
        <rect x="148" y="58" width="26" height="26" rx="5" fill="#F59E0B" stroke={ink} strokeWidth="2" />
        <text x="161" y="75" textAnchor="middle" fontSize="10" fontWeight="900" fill={ink} fontFamily={SANS}>
          STN
        </text>

        {/* Callout label for Overpass */}
        <rect x="8" y="146" width="84" height="34" rx="7" fill="#FFFFFF" stroke={primary} strokeWidth="1.4" />
        <text x="50" y="160" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#DC2626" fontFamily={SANS}>
          ══ Highway
        </text>
        <text x="50" y="173" textAnchor="middle" fontSize="8.5" fontWeight="900" fill={ink} fontFamily={SANS}>
          ┼┼ Railway
        </text>
      </g>

      {/* Right: 4 Rolled Route Dice Showcase */}
      <g transform="translate(298, 22)">
        <rect x="0" y="0" width="162" height="196" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
        <rect x="0" y="0" width="162" height="30" rx="14" fill={primary} />
        <rect x="0" y="16" width="162" height="14" fill={primary} />
        <text x="81" y="20" textAnchor="middle" fontSize="9.8" fontWeight="800" fill="#FFFFFF" fontFamily={SANS} letterSpacing="0.8">
          4 ROLLED ROUTE DICE
        </text>

        {/* 2x2 Route Dice */}
        {/* Die 1: Highway straight */}
        <g transform="translate(18, 42)">
          <rect x="0" y="0" width="54" height="54" rx="10" fill="#FFFDF9" stroke={ink} strokeWidth="2" />
          <line x1="27" y1="4" x2="27" y2="50" stroke="#DC2626" strokeWidth="9" />
          <line x1="27" y1="6" x2="27" y2="48" stroke="#FEF3C7" strokeWidth="1.8" strokeDasharray="5 4" />
        </g>
        {/* Die 2: Curved Rail */}
        <g transform="translate(88, 42)">
          <rect x="0" y="0" width="54" height="54" rx="10" fill="#FFFDF9" stroke={ink} strokeWidth="2" />
          <path d="M4 27 Q27 27 27 50" fill="none" stroke={ink} strokeWidth="6" />
          <path d="M4 27 Q27 27 27 50" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="3 4" />
        </g>
        {/* Die 3: Station Switch */}
        <g transform="translate(18, 108)">
          <rect x="0" y="0" width="54" height="54" rx="10" fill="#FFFDF9" stroke={ink} strokeWidth="2" />
          <line x1="27" y1="4" x2="27" y2="27" stroke="#DC2626" strokeWidth="8" />
          <line x1="27" y1="27" x2="27" y2="50" stroke={ink} strokeWidth="6" />
          <rect x="17" y="17" width="20" height="20" rx="4" fill={accent} stroke={ink} strokeWidth="1.8" />
        </g>
        {/* Die 4: Overpass */}
        <g transform="translate(88, 108)">
          <rect x="0" y="0" width="54" height="54" rx="10" fill="#FFFDF9" stroke={secondary} strokeWidth="2" />
          <line x1="4" y1="27" x2="50" y2="27" stroke={ink} strokeWidth="5.5" />
          <line x1="27" y1="16" x2="27" y2="38" stroke="#FFFFFF" strokeWidth="12" />
          <line x1="27" y1="4" x2="27" y2="50" stroke="#DC2626" strokeWidth="8" />
          <line x1="27" y1="6" x2="27" y2="48" stroke="#FEF3C7" strokeWidth="1.6" strokeDasharray="4 4" />
        </g>

        <text x="81" y="182" textAnchor="middle" fontSize="9.2" fontWeight="800" fill={ink} fontFamily={SANS}>
          Draw all 4 tiles • 7 Rounds!
        </text>
      </g>
    </svg>
  );
}

/**
 * #25 Say Anything — Prompt card + 3 witty handwritten whiteboards
 * + Judge's favorite star tokens!
 */
function SayAnythingIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Say Anything diagram showing a prompt card, three witty handwritten whiteboards, and golden star tokens on the Judge's favorite"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Top Judge Prompt Card */}
      <g transform="translate(88, 14)">
        <rect x="0" y="0" width="304" height="50" rx="14" fill={primary} stroke={ink} strokeWidth="2" />
        <text x="152" y="18" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FEF3C7" fontFamily={SANS} letterSpacing="1">
          JUDGE READS A PERSONAL PROMPT
        </text>
        <text x="152" y="38" textAnchor="middle" fontSize="14.5" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          &ldquo;What is the best midnight snack?&rdquo;
        </text>
      </g>

      {/* 3 Handwritten Whiteboards */}
      {/* Board 1 */}
      <g transform="translate(22, 82) rotate(-2)">
        <rect x="0" y="0" width="132" height="92" rx="10" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2.2" />
        <text x="66" y="20" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#64748B" fontFamily={SANS}>
          MAYA WROTE:
        </text>
        <text x="66" y="52" textAnchor="middle" fontSize="16" fontWeight="800" fill="#2563EB" fontFamily={HAND}>
          Cold Pizza
        </text>
        {/* 1 star token */}
        <circle cx="110" cy="74" r="11" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" />
        <text x="110" y="78" textAnchor="middle" fontSize="11" fontWeight="900" fill="#B45309" fontFamily={SANS}>
          ★
        </text>
      </g>

      {/* Board 2 (Center — Judge's Secret Favorite!) */}
      <g transform="translate(170, 74)">
        <rect x="-4" y="-4" width="148" height="106" rx="14" fill={accent} opacity="0.25" />
        <rect x="0" y="0" width="140" height="98" rx="11" fill="#FFFFFF" stroke={primary} strokeWidth="2.8" />
        <rect x="18" y="-11" width="104" height="20" rx="10" fill="#047857" />
        <text x="70" y="2.5" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          ★ JUDGE&rsquo;S PICK!
        </text>
        <text x="70" y="26" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#64748B" fontFamily={SANS}>
          SAM WROTE:
        </text>
        <text x="70" y="54" textAnchor="middle" fontSize="16.5" fontWeight="900" fill={primary} fontFamily={HAND}>
          Cereal at 2AM!
        </text>
        {/* 2 stacked golden Star Tokens */}
        <g transform="translate(88, 76)">
          <circle cx="0" cy="0" r="12" fill="#F59E0B" stroke={ink} strokeWidth="1.6" />
          <text x="0" y="4" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
            ★
          </text>
          <circle cx="20" cy="-2" r="12" fill="#FBBF24" stroke={ink} strokeWidth="1.6" />
          <text x="20" y="2" textAnchor="middle" fontSize="12" fontWeight="900" fill={ink} fontFamily={SANS}>
            ★
          </text>
        </g>
        <text x="38" y="81" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#047857" fontFamily={SANS}>
          +2 PTS!
        </text>
      </g>

      {/* Board 3 */}
      <g transform="translate(326, 82) rotate(2)">
        <rect x="0" y="0" width="132" height="92" rx="10" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2.2" />
        <text x="66" y="20" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#64748B" fontFamily={SANS}>
          LEO WROTE:
        </text>
        <text x="66" y="48" textAnchor="middle" fontSize="14.5" fontWeight="800" fill="#7C3AED" fontFamily={HAND}>
          Peanut Butter
        </text>
        <text x="66" y="65" textAnchor="middle" fontSize="14.5" fontWeight="800" fill="#7C3AED" fontFamily={HAND}>
          on a Spoon
        </text>
      </g>

      {/* Bottom Scoring Strip */}
      <g transform="translate(22, 194)">
        <rect x="0" y="0" width="136" height="28" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="1.5" />
        <text x="68" y="18" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={ink} fontFamily={SANS}>
          Winning Author: +1
        </text>
        <rect x="148" y="0" width="144" height="28" rx="14" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
        <text x="220" y="18" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          Each ★ on Pick: +1
        </text>
        <rect x="304" y="0" width="132" height="28" rx="14" fill={secondary} />
        <text x="370" y="18" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#FFFFFF" fontFamily={SANS}>
          Judge: +1/★ (max 3)
        </text>
      </g>
    </svg>
  );
}

/**
 * #26 Scattergories — 20-sided Letter Die ("S"), 3:00 timer, and numbered
 * category list with unique checkmarks, crossed-out duplicate, and alliteration bonus!
 */
function ScattergoriesIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Scattergories diagram showing a 20-sided letter S die, 3-minute timer, and a numbered category checklist"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Left: 20-Sided Letter Die ("S") */}
      <g transform="translate(96, 94)">
        {/* Sparkles around die */}
        <path d="M-64 -44 L-56 -36 M64 -44 L56 -36 M-68 20 L-58 18" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        {/* Outer icosahedron hexagon */}
        <polygon
          points="0,-64 56,-32 56,32 0,64 -56,32 -56,-32"
          fill={primary}
          stroke={ink}
          strokeWidth="2.4"
        />
        {/* Inner triangle facets */}
        <polygon points="0,-38 40,24 -40,24" fill={secondary} opacity="0.55" stroke="#FFFFFF" strokeWidth="1.4" />
        <line x1="0" y1="-64" x2="0" y2="-38" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.7" />
        <line x1="56" y1="-32" x2="0" y2="-38" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.7" />
        <line x1="-56" y1="-32" x2="0" y2="-38" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.7" />
        <line x1="56" y1="32" x2="40" y2="24" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.7" />
        <line x1="-56" y1="32" x2="-40" y2="24" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.7" />
        <line x1="0" y1="64" x2="40" y2="24" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.7" />
        <line x1="0" y1="64" x2="-40" y2="24" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.7" />
        {/* Center letter S */}
        <text x="0" y="16" textAnchor="middle" fontSize="36" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          S
        </text>
      </g>

      {/* Bottom-left: 3:00 Sand Timer Pill */}
      <g transform="translate(28, 174)">
        <rect x="0" y="0" width="136" height="44" rx="12" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
        <path d="M18 10 L34 10 L26 22 L34 34 L18 34 L26 22 Z" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.6" />
        <text x="86" y="21" textAnchor="middle" fontSize="14" fontWeight="900" fill={ink} fontFamily={SANS}>
          3:00 MIN
        </text>
        <text x="86" y="35" textAnchor="middle" fontSize="8.5" fontWeight="800" fill={primary} fontFamily={SANS}>
          12 CATEGORIES
        </text>
      </g>

      {/* Right: Numbered Category List Card */}
      <g transform="translate(184, 20)">
        <rect x="0" y="0" width="274" height="200" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
        {/* Card header */}
        <rect x="0" y="0" width="274" height="32" rx="14" fill={primary} />
        <rect x="0" y="16" width="274" height="16" fill={primary} />
        <text x="16" y="21" fontSize="10.5" fontWeight="900" fill="#FFFFFF" fontFamily={SANS} letterSpacing="0.8">
          LIST #1 • LETTER &ldquo;S&rdquo;
        </text>
        <rect x="196" y="6" width="66" height="20" rx="10" fill="#FEF3C7" />
        <text x="229" y="19.5" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          UNIQUE = +1
        </text>

        {/* Row 1 */}
        <g transform="translate(14, 44)">
          <text x="0" y="14" fontSize="10" fontWeight="800" fill="#64748B" fontFamily={SANS}>
            1. Breakfast:
          </text>
          <text x="82" y="15" fontSize="14" fontWeight="800" fill={ink} fontFamily={HAND}>
            Scones
          </text>
          <rect x="206" y="0" width="42" height="20" rx="10" fill="#D1FAE5" />
          <text x="227" y="13.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#065F46" fontFamily={SANS}>
            ✓ +1
          </text>
          <line x1="0" y1="26" x2="246" y2="26" stroke="#E5DFD3" strokeWidth="1" />
        </g>

        {/* Row 2 (Crossed out Duplicate!) */}
        <g transform="translate(14, 80)">
          <text x="0" y="14" fontSize="10" fontWeight="800" fill="#64748B" fontFamily={SANS}>
            2. Movie:
          </text>
          <text x="82" y="15" fontSize="14" fontWeight="800" fill="#94A3B8" fontFamily={HAND}>
            Shrek
          </text>
          <line x1="78" y1="11" x2="128" y2="11" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="184" y="0" width="64" height="20" rx="10" fill="#FEE2E2" />
          <text x="216" y="13.5" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#991B1B" fontFamily={SANS}>
            DUPE • 0
          </text>
          <line x1="0" y1="26" x2="246" y2="26" stroke="#E5DFD3" strokeWidth="1" />
        </g>

        {/* Row 3 */}
        <g transform="translate(14, 116)">
          <text x="0" y="14" fontSize="10" fontWeight="800" fill="#64748B" fontFamily={SANS}>
            3. Cold Thing:
          </text>
          <text x="82" y="15" fontSize="14" fontWeight="800" fill={ink} fontFamily={HAND}>
            Snowflake
          </text>
          <rect x="206" y="0" width="42" height="20" rx="10" fill="#D1FAE5" />
          <text x="227" y="13.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#065F46" fontFamily={SANS}>
            ✓ +1
          </text>
          <line x1="0" y1="26" x2="246" y2="26" stroke="#E5DFD3" strokeWidth="1" />
        </g>

        {/* Row 4 (Alliteration Bonus!) */}
        <g transform="translate(14, 152)">
          <text x="0" y="14" fontSize="10" fontWeight="800" fill="#64748B" fontFamily={SANS}>
            4. Famous Duo:
          </text>
          <text x="82" y="15" fontSize="13.5" fontWeight="800" fill={primary} fontFamily={HAND}>
            Scooby &amp; Shaggy
          </text>
          <rect x="192" y="0" width="56" height="20" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.2" />
          <text x="220" y="13.5" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#92400E" fontFamily={SANS}>
            ★ +2!
          </text>
        </g>
      </g>
    </svg>
  );
}

/**
 * #27 Smug Owls — 5-card riddle assembly ("What" + Blue Left Riddle +
 * Orange Conjunction + Blue Right Riddle + "?"), silent table-slap race,
 * Smug Owl judge standee, and 3-card award!
 */
function SmugOwlsIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Smug Owls diagram showing What, Left Riddle, Conjunction, Right Riddle, and Question Mark cards, the silent slap race for the Smug Owl standee, and awarding 3 round cards"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Top Row: 5-Card Riddle Assembly */}
      <g transform="translate(16, 16)">
        {/* Anchor: WHAT */}
        <rect x="0" y="8" width="54" height="62" rx="10" fill="#FFFDF9" stroke={ink} strokeWidth="2.2" />
        <rect x="5" y="13" width="44" height="52" rx="6" fill="none" stroke={primary} strokeWidth="1.2" strokeDasharray="3 2" />
        <text x="27" y="44" textAnchor="middle" fontSize="13.5" fontWeight="900" fill={ink} fontFamily={DISPLAY}>
          What
        </text>

        {/* Left Riddle Card (Blue) */}
        <g transform="translate(62, 0)">
          <rect x="0" y="0" width="102" height="78" rx="11" fill="#2563EB" stroke={ink} strokeWidth="2" />
          <rect x="5" y="5" width="92" height="68" rx="7" fill="#FFFFFF" />
          <rect x="11" y="10" width="80" height="16" rx="8" fill="#DBEAFE" />
          <text x="51" y="21" textAnchor="middle" fontSize="7.8" fontWeight="900" fill="#1E40AF" fontFamily={SANS} letterSpacing="0.5">
            LEFT RIDDLE
          </text>
          <text x="51" y="48" textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ink} fontFamily={DISPLAY}>
            has wings
          </text>
          <text x="51" y="64" textAnchor="middle" fontSize="7.8" fontWeight="700" fill="#64748B" fontFamily={SANS}>
            Blue Deck
          </text>
        </g>

        {/* Center Conjunction Card (Orange) */}
        <g transform="translate(172, 0)">
          <rect x="0" y="0" width="104" height="78" rx="11" fill={secondary} stroke={ink} strokeWidth="2" />
          <rect x="5" y="5" width="94" height="68" rx="7" fill="#FFFDF9" />
          <rect x="10" y="10" width="84" height="16" rx="8" fill="#FFEDD5" />
          <text x="52" y="21" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#9A3412" fontFamily={SANS} letterSpacing="0.4">
            CONJUNCTION
          </text>
          <text x="52" y="48" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#9A3412" fontFamily={DISPLAY}>
            yet never
          </text>
          <text x="52" y="64" textAnchor="middle" fontSize="7.8" fontWeight="700" fill="#B45309" fontFamily={SANS}>
            8-Round Deck
          </text>
        </g>

        {/* Right Riddle Card (Blue) */}
        <g transform="translate(284, 0)">
          <rect x="0" y="0" width="102" height="78" rx="11" fill="#2563EB" stroke={ink} strokeWidth="2" />
          <rect x="5" y="5" width="92" height="68" rx="7" fill="#FFFFFF" />
          <rect x="11" y="10" width="80" height="16" rx="8" fill="#DBEAFE" />
          <text x="51" y="21" textAnchor="middle" fontSize="7.8" fontWeight="900" fill="#1E40AF" fontFamily={SANS} letterSpacing="0.5">
            RIGHT RIDDLE
          </text>
          <text x="51" y="48" textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ink} fontFamily={DISPLAY}>
            flies
          </text>
          <text x="51" y="64" textAnchor="middle" fontSize="7.8" fontWeight="700" fill="#64748B" fontFamily={SANS}>
            Blue Deck
          </text>
        </g>

        {/* Anchor: ? */}
        <g transform="translate(394, 8)">
          <rect x="0" y="0" width="54" height="62" rx="10" fill="#FFFDF9" stroke={ink} strokeWidth="2.2" />
          <rect x="5" y="5" width="44" height="52" rx="6" fill="none" stroke={secondary} strokeWidth="1.2" strokeDasharray="3 2" />
          <text x="27" y="43" textAnchor="middle" fontSize="30" fontWeight="900" fill={secondary} fontFamily={DISPLAY}>
            ?
          </text>
        </g>
      </g>

      {/* Bottom Left: Slap Race & Smug Owl Standee */}
      <g transform="translate(16, 108)">
        <rect x="0" y="0" width="224" height="114" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
        <rect x="0" y="0" width="224" height="26" rx="14" fill={primary} />
        <rect x="0" y="13" width="224" height="13" fill={primary} />
        <text x="112" y="17.5" textAnchor="middle" fontSize="9.2" fontWeight="900" fill="#FFFFFF" fontFamily={SANS} letterSpacing="0.7">
          1. THINK &amp; SLAP TABLE
        </text>

        {/* Mini Wise & Friendly Owl Standee */}
        <g transform="translate(46, 72)">
          <ellipse cx="0" cy="30" rx="22" ry="5" fill="#E0E7FF" />
          {/* Ear tufts */}
          <polygon points="-16,-10 -19,-21 -7,-14" fill="#1E3A8A" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="16,-10 19,-21 7,-14" fill="#1E3A8A" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="0" cy="6" rx="20" ry="22" fill="#1E3A8A" stroke={ink} strokeWidth="1.8" />
          <ellipse cx="0" cy="13" rx="13" ry="13" fill="#FFFDF9" />
          {/* Warm friendly cheeks */}
          <circle cx="-13" cy="2" r="2.6" fill="#FDBA74" opacity="0.8" />
          <circle cx="13" cy="2" r="2.6" fill="#FDBA74" opacity="0.8" />
          {/* Bright wise & happy eyes with golden spectacles */}
          <circle cx="-7" cy="-4" r="7.5" fill="#FFFDF9" stroke="#D97706" strokeWidth="1.8" />
          <circle cx="7" cy="-4" r="7.5" fill="#FFFDF9" stroke="#D97706" strokeWidth="1.8" />
          <line x1="-0.5" y1="-4" x2="0.5" y2="-4" stroke="#D97706" strokeWidth="1.8" />
          <circle cx="-7" cy="-4" r="3.4" fill={ink} />
          <circle cx="7" cy="-4" r="3.4" fill={ink} />
          <circle cx="-8.2" cy="-5.3" r="1.2" fill="#FFFFFF" />
          <circle cx="5.8" cy="-5.3" r="1.2" fill="#FFFFFF" />
          {/* Gentle uplifted eyebrows */}
          <path d="M -13 -12 Q -7 -15 -2 -12" fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 2 -12 Q 7 -15 13 -12" fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round" />
          {/* Cheerful golden beak */}
          <polygon points="-3.2,0.5 3.2,0.5 0,6.5" fill={accent} stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
        </g>

        <text x="144" y="52" textAnchor="middle" fontSize="10.5" fontWeight="900" fill={ink} fontFamily={SANS}>
          Slap silently ASAP!
        </text>
        <text x="144" y="68" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#525B6E" fontFamily={SANS}>
          Last player left becomes
        </text>
        <rect x="86" y="77" width="118" height="24" rx="12" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.4" />
        <text x="145" y="92.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          SMUG OWL (Judge)
        </text>
      </g>

      {/* Bottom Right: Share & Award 3 Cards */}
      <g transform="translate(252, 108)">
        <rect x="0" y="0" width="212" height="114" rx="14" fill="#FFFFFF" stroke={secondary} strokeWidth="2" />
        <rect x="0" y="0" width="212" height="26" rx="14" fill={secondary} />
        <rect x="0" y="13" width="212" height="13" fill={secondary} />
        <text x="106" y="17.5" textAnchor="middle" fontSize="9.2" fontWeight="900" fill="#FFFFFF" fontFamily={SANS} letterSpacing="0.7">
          2. SHARE &amp; AWARD 3 CARDS
        </text>

        <text x="106" y="47" textAnchor="middle" fontSize="13.5" fontWeight="800" fill={ink} fontFamily={HAND}>
          &ldquo;A Penguin!&rdquo; / &ldquo;A Tuxedo Duck!&rdquo;
        </text>

        {/* 3 Card Tokens (1 pt each) */}
        <g transform="translate(24, 57)">
          <rect x="0" y="0" width="22" height="28" rx="4" fill="#2563EB" stroke={ink} strokeWidth="1.5" />
          <text x="11" y="18" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
            +1
          </text>
          <rect x="28" y="0" width="22" height="28" rx="4" fill={secondary} stroke={ink} strokeWidth="1.5" />
          <text x="39" y="18" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
            +1
          </text>
          <rect x="56" y="0" width="22" height="28" rx="4" fill="#2563EB" stroke={ink} strokeWidth="1.5" />
          <text x="67" y="18" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
            +1
          </text>
          <text x="128" y="12" textAnchor="middle" fontSize="9.2" fontWeight="900" fill={ink} fontFamily={SANS}>
            3–0, 2–1, or 1–1–1
          </text>
          <text x="128" y="25" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#525B6E" fontFamily={SANS}>
            Split 3 pts any way!
          </text>
        </g>

        <rect x="18" y="92" width="176" height="16" rx="8" fill="#E0E7FF" />
        <text x="106" y="103" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#312E81" fontFamily={SANS}>
          8 ROUNDS • MOST CARDS WINS!
        </text>
      </g>
    </svg>
  );
}

/**
 * #28 Taboo — Target Word card with 5 forbidden red-slashed words + coral Watchdog buzzer!
 */
function TabooIllustration({ primary, accent, surface, ink }: RuleIllustrationProps) {
  const forbidden = ['Wood', "S'mores", 'Tent', 'Smoke', 'Hot'];
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Taboo diagram showing a target card CAMPFIRE with five red-slashed forbidden words and a watchdog buzzer"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Left: Classic Taboo Card */}
      <g transform="translate(30, 18)">
        <rect x="4" y="4" width="198" height="204" rx="14" fill={primary} opacity="0.18" />
        <rect x="0" y="0" width="198" height="204" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2.4" />
        {/* Target Word Header */}
        <rect x="0" y="0" width="198" height="52" rx="14" fill={primary} />
        <rect x="0" y="34" width="198" height="18" fill={primary} />
        <text x="99" y="17" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#E9D5FF" fontFamily={SANS} letterSpacing="1">
          GET TEAM TO SAY:
        </text>
        <text x="99" y="40" textAnchor="middle" fontSize="19" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          CAMPFIRE
        </text>

        <text x="99" y="68" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#B91C1C" fontFamily={SANS} letterSpacing="0.8">
          ✕ 5 FORBIDDEN WORDS ✕
        </text>

        {/* 5 Forbidden Word Rows */}
        {forbidden.map((word, idx) => {
          const y = 76 + idx * 24;
          return (
            <g key={word} transform={`translate(16, ${y})`}>
              <rect x="0" y="0" width="166" height="20" rx="6" fill="#FEF2F2" stroke="#FECACA" strokeWidth="1" />
              <circle cx="14" cy="10" r="6" fill="#DC2626" />
              <text x="14" y="13" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
                ✕
              </text>
              <text x="90" y="14" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#7F1D1D" fontFamily={SANS}>
                {word}
              </text>
              <line x1="46" y1="10" x2="134" y2="10" stroke="#DC2626" strokeWidth="1.6" opacity="0.65" />
            </g>
          );
        })}
      </g>

      {/* Right Top: Legal Clue Speech Bubble */}
      <g transform="translate(248, 22)">
        <rect x="0" y="0" width="208" height="72" rx="14" fill="#FFFFFF" stroke="#059669" strokeWidth="2" />
        <rect x="12" y="-10" width="94" height="20" rx="10" fill="#047857" />
        <text x="59" y="3" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          ✓ CLEVER CLUE
        </text>
        <text x="104" y="30" textAnchor="middle" fontSize="11" fontWeight="800" fill={ink} fontFamily={SANS}>
          &ldquo;You roast marshmallows
        </text>
        <text x="104" y="46" textAnchor="middle" fontSize="11" fontWeight="800" fill={ink} fontFamily={SANS}>
          around this outdoors!&rdquo;
        </text>
        <text x="104" y="63" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#047857" fontFamily={SANS}>
          Guessed cleanly → Your Team +1!
        </text>
      </g>

      {/* Right Bottom: Glowing Watchdog Buzzer */}
      <g transform="translate(248, 114)">
        <rect x="0" y="0" width="208" height="106" rx="14" fill="#FFF1F2" stroke="#E11D48" strokeWidth="2" />
        {/* Buzzer Dome */}
        <g transform="translate(64, 62)">
          {/* Shockwaves */}
          <path d="M-38 -20 Q-48 -30 -38 -40" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M38 -20 Q48 -30 38 -40" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          {/* Base */}
          <rect x="-40" y="8" width="80" height="16" rx="6" fill={ink} />
          {/* Red dome */}
          <path d="M-32 8 A 32 30 0 0 1 32 8 Z" fill="#E11D48" stroke={ink} strokeWidth="2" />
          <ellipse cx="-10" cy="-12" rx="8" ry="4" transform="rotate(-24 -10 -12)" fill="#FDA4AF" opacity="0.8" />
          <text x="0" y="1" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
            BUZZ!
          </text>
        </g>

        <text x="152" y="38" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#9F1239" fontFamily={SANS}>
          WATCHDOG
        </text>
        <text x="152" y="54" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          Slip a banned
        </text>
        <text x="152" y="68" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink} fontFamily={SANS}>
          word or Pass?
        </text>
        <rect x="114" y="76" width="80" height="20" rx="10" fill="#BE123C" />
        <text x="154" y="89.5" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          RIVALS +1 PT
        </text>
      </g>
    </svg>
  );
}

/**
 * #28 Taskmaster — Antique cream envelope sealed with a crimson wax seal
 * next to a theatrical 5-4-3-2-1 podium and Golden Crown.
 */
function TaskmasterIllustration({ primary, accent, surface, ink }: RuleIllustrationProps) {
  const podium = [
    { pts: '5', h: 92, x: 0, fill: '#B45309', text: '#FFFFFF' },
    { pts: '4', h: 74, x: 40, fill: primary, text: '#FFFFFF' },
    { pts: '3', h: 58, x: 80, fill: '#DC2626', text: '#FFFFFF' },
    { pts: '2', h: 44, x: 120, fill: '#F59E0B', text: ink },
    { pts: '1', h: 30, x: 160, fill: '#E5DFD3', text: ink },
  ];

  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Taskmaster diagram showing a cream wax-sealed task envelope and a 5-4-3-2-1 judgment podium with a golden crown"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Left: Peeking Task Letter + Cream Wax-Sealed Envelope */}
      <g transform="translate(26, 26)">
        {/* Peeking letter slip behind envelope */}
        <rect x="18" y="-6" width="164" height="72" rx="6" fill="#FFFFFF" stroke="#D6CFC2" strokeWidth="1.8" />
        <text x="100" y="14" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={ink} fontFamily={DISPLAY}>
          &ldquo;Build the tallest tower.
        </text>
        <text x="100" y="29" textAnchor="middle" fontSize="9" fontWeight="700" fill="#525B6E" fontFamily={SANS}>
          Your time starts now!&rdquo;
        </text>

        {/* Cream Envelope body */}
        <g transform="translate(0, 44) rotate(-2)">
          <rect x="0" y="0" width="200" height="122" rx="10" fill="#FFF8EB" stroke="#B45309" strokeWidth="2.2" />
          {/* Bottom fold lines */}
          <path d="M4 118 L100 54 L196 118" fill="none" stroke="#E5D5B5" strokeWidth="1.8" />
          {/* Top triangular flap */}
          <polygon points="2,2 100,72 198,2" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
          {/* Dramatic Crimson Wax Seal */}
          <g transform="translate(100, 68)">
            <path
              d="M0,-24 C10,-26 22,-18 24,-6 C26,8 18,22 4,24 C-10,26 -22,18 -24,6 C-26,-8 -16,-22 0,-24 Z"
              fill="#991B1B"
              stroke="#7F1D1D"
              strokeWidth="2"
            />
            <circle cx="0" cy="0" r="16" fill="#B91C1C" stroke="#FCA5A5" strokeWidth="1.2" />
            <text x="0" y="6" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#FEF3C7" fontFamily={DISPLAY}>
              TM
            </text>
          </g>
        </g>

        {/* Loophole caption pill */}
        <rect x="8" y="176" width="186" height="24" rx="12" fill={ink} />
        <text x="101" y="192" textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#FEF3C7" fontFamily={SANS}>
          Break seal • Clever loopholes legal!
        </text>
      </g>

      {/* Right: Theatrical 5-4-3-2-1 Judgment Podium */}
      <g transform="translate(254, 24)">
        <rect x="0" y="0" width="206" height="196" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
        <text x="103" y="22" textAnchor="middle" fontSize="10" fontWeight="900" fill={primary} fontFamily={SANS} letterSpacing="0.8">
          TASKMASTER&rsquo;S JUDGMENT
        </text>

        {/* Golden Crown above #1 pillar */}
        <g transform="translate(23, 48)">
          <polygon
            points="-16,12 -18,-6 -7,3 0,-10 7,3 18,-6 16,12"
            fill="#F59E0B"
            stroke={ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-10" r="2.5" fill={accent} />
          <circle cx="-18" cy="-6" r="2.2" fill={accent} />
          <circle cx="18" cy="-6" r="2.2" fill={accent} />
        </g>

        {/* 5 Stepped Podium Bars */}
        <g transform="translate(6, 162)">
          {podium.map((bar) => (
            <g key={bar.pts}>
              <rect
                x={bar.x}
                y={-bar.h}
                width="34"
                height={bar.h}
                rx="6"
                fill={bar.fill}
                stroke={ink}
                strokeWidth="1.5"
              />
              <text
                x={bar.x + 17}
                y={-bar.h + 20}
                textAnchor="middle"
                fontSize="14"
                fontWeight="900"
                fill={bar.text}
                fontFamily={DISPLAY}
              >
                {bar.pts}
              </text>
            </g>
          ))}
          <line x1="-2" y1="2" x2="196" y2="2" stroke={ink} strokeWidth="2" strokeLinecap="round" />
        </g>

        <text x="103" y="184" textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#525B6E" fontFamily={SANS}>
          5 Tasks • Top Total Wins Crown!
        </text>
      </g>
    </svg>
  );
}

/**
 * #29 Telestrations — Comic sketchbook chain:
 * Word ("Banana") -> Doodle -> Guess ("Moon?") -> Silly Doodle (Pirate Boat!).
 */
function TelestrationsIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Telestrations diagram showing a four-step drawing telephone chain from Banana to a doodle to Moon to a Pirate Boat"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Dashed curved connector arrows */}
      <path d="M 114 70 Q 130 56 138 82" fill="none" stroke={primary} strokeWidth="2.4" strokeDasharray="4 3" />
      <polygon points="133,81 143,80 139,90" fill={primary} />

      <path d="M 232 108 Q 246 118 254 92" fill="none" stroke={secondary} strokeWidth="2.4" strokeDasharray="4 3" />
      <polygon points="249,92 259,94 256,84" fill={secondary} />

      <path d="M 350 70 Q 366 56 374 82" fill="none" stroke="#7C3AED" strokeWidth="2.4" strokeDasharray="4 3" />
      <polygon points="369,81 379,80 375,90" fill="#7C3AED" />

      {/* Panel 1: SECRET WORD */}
      <g transform="translate(16, 20)">
        <rect x="0" y="0" width="98" height="120" rx="12" fill="#FFFFFF" stroke={primary} strokeWidth="2.2" />
        <rect x="0" y="0" width="98" height="24" rx="12" fill={primary} />
        <rect x="0" y="12" width="98" height="12" fill={primary} />
        <text x="49" y="16" textAnchor="middle" fontSize="9" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          1. WORD
        </text>
        <text x="49" y="72" textAnchor="middle" fontSize="17" fontWeight="900" fill={ink} fontFamily={HAND}>
          &ldquo;Banana&rdquo;
        </text>
        <text x="49" y="106" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#64748B" fontFamily={SANS}>
          Secret prompt
        </text>
      </g>

      {/* Panel 2: DOODLE */}
      <g transform="translate(134, 62)">
        <rect x="0" y="0" width="98" height="120" rx="12" fill="#FFFFFF" stroke={accent} strokeWidth="2.2" />
        <rect x="0" y="0" width="98" height="24" rx="12" fill="#D97706" />
        <rect x="0" y="12" width="98" height="12" fill="#D97706" />
        <text x="49" y="16" textAnchor="middle" fontSize="9" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          2. DRAW (60s)
        </text>
        {/* Wobbly banana doodle */}
        <path
          d="M 28 84 Q 54 96 74 52 Q 56 72 32 72 Z"
          fill="#FDE047"
          stroke={ink}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <line x1="74" y1="52" x2="78" y2="46" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
        <text x="49" y="108" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#64748B" fontFamily={SANS}>
          Pass left!
        </text>
      </g>

      {/* Panel 3: GUESS */}
      <g transform="translate(252, 20)">
        <rect x="0" y="0" width="98" height="120" rx="12" fill="#FFFFFF" stroke={secondary} strokeWidth="2.2" />
        <rect x="0" y="0" width="98" height="24" rx="12" fill={secondary} />
        <rect x="0" y="12" width="98" height="12" fill={secondary} />
        <text x="49" y="16" textAnchor="middle" fontSize="9" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          3. GUESS
        </text>
        <text x="49" y="64" textAnchor="middle" fontSize="15.5" fontWeight="900" fill="#2563EB" fontFamily={HAND}>
          &ldquo;Crescent
        </text>
        <text x="49" y="84" textAnchor="middle" fontSize="15.5" fontWeight="900" fill="#2563EB" fontFamily={HAND}>
          Moon?!&rdquo;
        </text>
        <text x="49" y="108" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#64748B" fontFamily={SANS}>
          Erase &amp; write!
        </text>
      </g>

      {/* Panel 4: SILLY DOODLE */}
      <g transform="translate(368, 62)">
        <rect x="0" y="0" width="98" height="120" rx="12" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="2.4" />
        <rect x="0" y="0" width="98" height="24" rx="12" fill="#7C3AED" />
        <rect x="0" y="12" width="98" height="12" fill="#7C3AED" />
        <text x="49" y="16" textAnchor="middle" fontSize="9" fontWeight="900" fill="#FFFFFF" fontFamily={SANS}>
          4. CHAOS!
        </text>
        {/* Silly Moon-Shaped Pirate Boat */}
        <path d="M 22 76 Q 49 96 76 76 Z" fill="#92400E" stroke={ink} strokeWidth="2" />
        <line x1="49" y1="76" x2="49" y2="38" stroke={ink} strokeWidth="2.2" />
        <polygon points="49,40 72,50 49,60" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
        <text x="57" y="53" textAnchor="middle" fontSize="9" fontWeight="900" fill={ink} fontFamily={SANS}>
          ☠
        </text>
        {/* Water squiggle */}
        <path d="M18 92 Q28 87 38 92 T58 92 T78 92" fill="none" stroke="#0EA5E9" strokeWidth="2" />
        <text x="49" y="110" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#7C3AED" fontFamily={SANS}>
          Grand Reveal!
        </text>
      </g>

      {/* Bottom Rule Strip */}
      <rect x="46" y="198" width="388" height="26" rx="13" fill={ink} />
      <text x="240" y="215" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FEF3C7" fontFamily={SANS}>
        Alternate DRAW → ERASE → GUESS until your board returns home!
      </text>
    </svg>
  );
}

/**
 * #30 Top Ten — 1-to-10 intensity thermometer meter with funny scenario cards
 * and Unicorn lives.
 */
function TopTenIllustration({ primary, surface, ink }: RuleIllustrationProps) {
  const segColors = ['#059669', '#10B981', '#34D399', '#84CC16', '#EAB308', '#F59E0B', '#F97316', '#EA580C', '#EF4444', '#BE123C'];
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Top Ten diagram showing a 1-to-10 intensity meter from mild to total chaos with example scenario cards and unicorn lives"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Top Theme Banner */}
      <rect x="30" y="14" width="420" height="32" rx="16" fill={ink} />
      <text x="240" y="34" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#FEF3C7" fontFamily={SANS}>
        THEME: Excuses for being late  (1 = Mild  →  10 = Total Chaos!)
      </text>

      {/* 3 Funny Scenario Callout Cards pinned above the 1-10 meter */}
      {/* #2 Mild */}
      <g transform="translate(26, 56)">
        <rect x="0" y="0" width="122" height="44" rx="10" fill="#ECFDF5" stroke="#059669" strokeWidth="1.8" />
        <text x="61" y="17" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#047857" fontFamily={SANS}>
          SECRET #2
        </text>
        <text x="61" y="33" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ink} fontFamily={SANS}>
          &ldquo;Missed the bus&rdquo;
        </text>
        <line x1="61" y1="44" x2="68" y2="62" stroke="#059669" strokeWidth="2" strokeDasharray="3 2" />
      </g>

      {/* #6 Medium-Wild */}
      <g transform="translate(178, 56)">
        <rect x="0" y="0" width="124" height="44" rx="10" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.8" />
        <text x="62" y="17" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#B45309" fontFamily={SANS}>
          SECRET #6
        </text>
        <text x="62" y="33" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ink} fontFamily={SANS}>
          &ldquo;Dog hid my keys&rdquo;
        </text>
        <line x1="62" y1="44" x2="82" y2="62" stroke="#D97706" strokeWidth="2" strokeDasharray="3 2" />
      </g>

      {/* #10 Chaos */}
      <g transform="translate(328, 56)">
        <rect x="0" y="0" width="128" height="44" rx="10" fill="#FFF1F2" stroke="#BE123C" strokeWidth="1.8" />
        <text x="64" y="17" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#BE123C" fontFamily={SANS}>
          SECRET #10
        </text>
        <text x="64" y="33" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ink} fontFamily={SANS}>
          &ldquo;Chased by geese!&rdquo;
        </text>
        <line x1="64" y1="44" x2="96" y2="62" stroke="#BE123C" strokeWidth="2" strokeDasharray="3 2" />
      </g>

      {/* 1-to-10 Segmented Intensity Meter */}
      <g transform="translate(30, 118)">
        <rect x="-4" y="-4" width="428" height="42" rx="12" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
        {segColors.map((col, idx) => (
          <g key={idx} transform={`translate(${idx * 42}, 0)`}>
            <rect x="2" y="2" width="38" height="30" rx="6" fill={col} />
            <text
              x="21"
              y="22"
              textAnchor="middle"
              fontSize="13"
              fontWeight="900"
              fill={idx === 3 || idx === 4 ? ink : '#FFFFFF'}
              fontFamily={SANS}
            >
              {idx + 1}
            </text>
          </g>
        ))}
      </g>

      {/* Bottom: Cap'ten Order Check + Unicorn Lives */}
      <g transform="translate(30, 174)">
        <rect x="0" y="0" width="212" height="48" rx="12" fill="#FFFFFF" stroke={primary} strokeWidth="1.8" />
        <text x="106" y="18" textAnchor="middle" fontSize="9.2" fontWeight="900" fill={primary} fontFamily={SANS}>
          CAP&rsquo;TEN RANKS LOW → HIGH
        </text>
        <text x="106" y="37" textAnchor="middle" fontSize="11" fontWeight="800" fill="#047857" fontFamily={SANS}>
          2 → 6 → 10  ✓ SAFE!
        </text>

        <rect x="224" y="0" width="196" height="48" rx="12" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
        <text x="322" y="18" textAnchor="middle" fontSize="9" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          SHARED TEAM LIVES (5 ROUNDS)
        </text>
        {/* 4 Life Tokens: 3 safe stars/unicorns + 1 flipped warning */}
        {[260, 294, 328].map((cx) => (
          <g key={cx} transform={`translate(${cx}, 34)`}>
            <circle cx="0" cy="0" r="10" fill="#FFFFFF" stroke="#059669" strokeWidth="1.8" />
            <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="#059669" fontFamily={SANS}>
              ★
            </text>
          </g>
        ))}
        <g transform="translate(362, 34)">
          <circle cx="0" cy="0" r="10" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.8" />
          <text x="0" y="3.5" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#DC2626" fontFamily={SANS}>
            ✕
          </text>
        </g>
        <text x="394" y="37" textAnchor="middle" fontSize="8" fontWeight="800" fill="#92400E" fontFamily={SANS}>
          DROP
        </text>
      </g>
    </svg>
  );
}

/**
 * #31 Wavelength — Iconic semicircular color-banded spectrum dial with movable
 * crimson needle, 4-3-2 target wedges, Cold<->Hot poles, and clue bubble!
 */
function WavelengthIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  // Helper for semicircular wedge paths centered at (240, 186) with radius R=118
  const cx = 240;
  const cy = 186;
  const r = 118;
  const polar = (deg: number, rad = r) => {
    const rads = ((180 - deg) * Math.PI) / 180;
    return [cx + rad * Math.cos(rads), cy - rad * Math.sin(rads)];
  };
  const wedge = (startDeg: number, endDeg: number) => {
    const [x1, y1] = polar(startDeg);
    const [x2, y2] = polar(endDeg);
    return `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
  };
  // Needle pointing right into the 4-pt bullseye (~122 deg from left -> 58 deg right of vertical)
  const [nx, ny] = polar(122, 112);

  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Wavelength diagram showing a semicircular spectrum dial with 2-3-4-3-2 target wedges, a red needle, Cold to Hot spectrum, and clue Sauna"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Top Clue Bubble */}
      <g transform="translate(96, 12)">
        <rect x="0" y="0" width="288" height="32" rx="16" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
        <text x="144" y="20" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ink} fontFamily={SANS}>
          Broadcaster Clue: <tspan fill={primary} fontWeight="900">&ldquo;SAUNA&rdquo;</tspan>  •  Rivals call L / R
        </text>
      </g>

      {/* Semicircular Dial Housing */}
      <path
        d={`M ${cx - r - 12} ${cy} A ${r + 12} ${r + 12} 0 0 1 ${cx + r + 12} ${cy} Z`}
        fill="#FFFDF8"
        stroke={ink}
        strokeWidth="2.6"
      />
      {/* Deep teal dial interior */}
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy} Z`}
        fill={primary}
        opacity="0.92"
      />

      {/* Target Scoring Wedges (2 - 3 - 4 - 3 - 2) centered around 124° */}
      <path d={wedge(96, 108)} fill="#F59E0B" stroke="#FFFDF8" strokeWidth="1" />
      <path d={wedge(108, 118)} fill="#EA580C" stroke="#FFFDF8" strokeWidth="1" />
      <path d={wedge(118, 130)} fill="#E11D48" stroke="#FFFDF8" strokeWidth="1.2" />
      <path d={wedge(130, 140)} fill="#EA580C" stroke="#FFFDF8" strokeWidth="1" />
      <path d={wedge(140, 152)} fill="#F59E0B" stroke="#FFFDF8" strokeWidth="1" />

      {/* Wedge pt labels */}
      {(() => {
        const labels = [
          { deg: 102, txt: '2', fill: ink },
          { deg: 113, txt: '3', fill: '#FFFFFF' },
          { deg: 124, txt: '4', fill: '#FFFFFF' },
          { deg: 135, txt: '3', fill: '#FFFFFF' },
          { deg: 146, txt: '2', fill: ink },
        ];
        return labels.map((l) => {
          const [lx, ly] = polar(l.deg, 96);
          return (
            <text
              key={l.deg}
              x={lx}
              y={ly + 4}
              textAnchor="middle"
              fontSize="12"
              fontWeight="900"
              fill={l.fill}
              fontFamily={SANS}
            >
              {l.txt}
            </text>
          );
        });
      })()}

      {/* Oscillating radio wave arcs on left side of dial */}
      <path d="M 162 152 Q 170 132 186 124" fill="none" stroke={accent} strokeWidth="2.2" opacity="0.72" strokeDasharray="3 3" />
      <path d="M 148 158 Q 160 122 184 110" fill="none" stroke={accent} strokeWidth="2" opacity="0.52" strokeDasharray="3 3" />

      {/* Movable Crimson Needle */}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#DC2626" strokeWidth="4.2" strokeLinecap="round" />
      {/* Center Pivot Hub */}
      <circle cx={cx} cy={cy} r="15" fill="#DC2626" stroke={ink} strokeWidth="2.4" />
      <circle cx={cx} cy={cy} r="5" fill="#FFFFFF" />

      {/* Base Frame Bar */}
      <rect x="104" y="186" width="272" height="14" rx="7" fill={ink} />

      {/* Left & Right Spectrum Pole Cards */}
      <g transform="translate(18, 152)">
        <rect x="0" y="0" width="84" height="50" rx="10" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="2" />
        <text x="42" y="21" textAnchor="middle" fontSize="9" fontWeight="800" fill="#1E40AF" fontFamily={SANS}>
          ◀ LEFT
        </text>
        <text x="42" y="39" textAnchor="middle" fontSize="13.5" fontWeight="900" fill={ink} fontFamily={DISPLAY}>
          COLD
        </text>
      </g>

      <g transform="translate(378, 152)">
        <rect x="0" y="0" width="84" height="50" rx="10" fill="#FFE4E6" stroke="#E11D48" strokeWidth="2" />
        <text x="42" y="21" textAnchor="middle" fontSize="9" fontWeight="800" fill="#9F1239" fontFamily={SANS}>
          RIGHT ▶
        </text>
        <text x="42" y="39" textAnchor="middle" fontSize="13.5" fontWeight="900" fill={ink} fontFamily={DISPLAY}>
          HOT
        </text>
      </g>

      {/* Bottom Legend */}
      <text x="240" y="224" textAnchor="middle" fontSize="9.8" fontWeight="800" fill={secondary} fontFamily={SANS}>
        Bullseye = 4 pts  •  Inner = 3 pts  •  Outer = 2 pts  •  First to 10 wins!
      </text>
    </svg>
  );
}

/**
 * #32 Wits & Ventures — Ordered numerical guess cards on an emerald/gold
 * Market Board (6×, 4×, 3×, 3×, 4×) with stacked Angel Tokens & coins.
 */
function WitsAndVenturesIllustration({ primary, accent, surface, ink }: RuleIllustrationProps) {
  const slots = [
    { mult: '6×', num: 'ALL TOO', sub: 'HIGH', win: false, over: false, coins: 0 },
    { mult: '4×', num: '1895', sub: 'Maya', win: false, over: false, coins: 1 },
    { mult: '3×', num: '1910', sub: 'Sam ★', win: true, over: false, coins: 2 },
    { mult: '3×', num: '1925', sub: 'OVER!', win: false, over: true, coins: 1 },
    { mult: '4×', num: '1950', sub: 'OVER!', win: false, over: true, coins: 0 },
  ];

  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Wits and Ventures diagram showing numerical estimates lined up low to high on a symmetric 6x-4x-3x-3x-4x Market Board with Angel Tokens and coins"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Top Question Banner */}
      <rect x="26" y="14" width="428" height="32" rx="16" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
      <text x="240" y="34" textAnchor="middle" fontSize="10.2" fontWeight="800" fill={ink} fontFamily={SANS}>
        Q: Year of the first newspaper crossword?  <tspan fill={primary} fontWeight="900">(Answer: 1913)</tspan>
      </text>

      {/* Emerald Market Board Mat */}
      <rect x="18" y="56" width="444" height="132" rx="16" fill={primary} stroke={ink} strokeWidth="2.2" />
      <rect x="24" y="62" width="432" height="120" rx="12" fill="none" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="5 4" opacity="0.7" />

      {/* 5 Ordered Slots */}
      {slots.map((s, idx) => {
        const sx = 32 + idx * 84;
        return (
          <g key={idx} transform={`translate(${sx}, 70)`}>
            {/* Multiplier Pill */}
            <rect
              x="12"
              y="0"
              width="54"
              height="20"
              rx="10"
              fill={s.win ? '#F59E0B' : '#FEF3C7'}
              stroke={ink}
              strokeWidth="1.3"
            />
            <text x="39" y="13.5" textAnchor="middle" fontSize="10.5" fontWeight="900" fill={ink} fontFamily={SANS}>
              {s.mult}
            </text>

            {/* Guess Whiteboard Card */}
            <rect
              x="2"
              y="26"
              width="74"
              height="68"
              rx="9"
              fill={s.over ? '#F1F5F9' : '#FFFFFF'}
              stroke={s.win ? '#FBBF24' : '#CBD5E1'}
              strokeWidth={s.win ? '3' : '1.6'}
            />
            <text
              x="39"
              y="55"
              textAnchor="middle"
              fontSize={idx === 0 ? '10.5' : '15.5'}
              fontWeight="900"
              fill={s.over ? '#94A3B8' : ink}
              fontFamily={idx === 0 ? SANS : DISPLAY}
            >
              {s.num}
            </text>
            <text
              x="39"
              y="72"
              textAnchor="middle"
              fontSize="8.8"
              fontWeight="800"
              fill={s.win ? '#047857' : s.over ? '#DC2626' : '#64748B'}
              fontFamily={SANS}
            >
              {s.sub}
            </text>

            {/* Stacked Golden Coins */}
            {s.coins > 0 && (
              <g transform="translate(39, 94)">
                <ellipse cx="0" cy="4" rx="13" ry="6" fill="#D97706" stroke={ink} strokeWidth="1.4" />
                <ellipse cx="0" cy="0" rx="13" ry="6" fill="#FBBF24" stroke={ink} strokeWidth="1.4" />
                {s.coins > 1 && (
                  <>
                    <ellipse cx="0" cy="-6" rx="13" ry="6" fill="#FDE047" stroke={ink} strokeWidth="1.4" />
                    <text x="0" y="-3" textAnchor="middle" fontSize="8" fontWeight="900" fill={ink} fontFamily={SANS}>
                      ★
                    </text>
                  </>
                )}
              </g>
            )}
          </g>
        );
      })}

      {/* Winner tag */}
      <rect x="174" y="176" width="132" height="20" rx="10" fill={accent} stroke={ink} strokeWidth="1.4" />
      <text x="240" y="189.5" textAnchor="middle" fontSize="8.8" fontWeight="900" fill={ink} fontFamily={SANS}>
        ★ CLOSEST WITHOUT OVER!
      </text>

      {/* Bottom rule strip */}
      <text x="240" y="220" textAnchor="middle" fontSize="9.4" fontWeight="800" fill={ink} fontFamily={SANS}>
        Sort Low → High  •  Invest Angel Tokens &amp; Coins  •  Payout × Multiplier (+3 Founder!)
      </text>
    </svg>
  );
}

/**
 * #33 Word Bridges — Two end-words ("TACO" + "BEACH") converging on "3-2-1!"
 * to a glowing Bridge Word ("SHELL!") in the middle of an arched bridge.
 */
function WordBridgesIllustration({ primary, secondary, accent, surface, ink }: RuleIllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Word Bridges diagram showing two starting words TACO and BEACH converging across an arched bridge to the glowing Bridge Word SHELL"
    >
      <rect x="0" y="0" width="480" height="240" rx="16" fill={surface} />

      {/* Rippling Teal River at bottom behind arch */}
      <rect x="16" y="148" width="448" height="36" rx="8" fill="#CCFBF1" />
      <path d="M40 162 Q60 156 80 162 T120 162 T160 162 M300 172 Q320 166 340 172 T380 172 T420 172" fill="none" stroke="#0D9488" strokeWidth="2" opacity="0.6" />

      {/* Geometric Stone Arch Bridge */}
      <path
        d="M 24 176 L 24 122 Q 240 62 456 122 L 456 176 L 352 176 A 112 68 0 0 0 128 176 Z"
        fill="#FFFDF8"
        stroke={primary}
        strokeWidth="2.4"
      />
      {/* Bridge stonework arch highlight */}
      <path d="M 122 176 A 118 74 0 0 1 358 176" fill="none" stroke={secondary} strokeWidth="2" strokeDasharray="6 4" opacity="0.6" />

      {/* Left Starting Word Pillar ("TACO") */}
      <g transform="translate(24, 24)">
        <rect x="0" y="0" width="116" height="58" rx="12" fill={primary} stroke={ink} strokeWidth="2" />
        <text x="58" y="20" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#DDD6FE" fontFamily={SANS} letterSpacing="0.8">
          WORD A
        </text>
        <text x="58" y="44" textAnchor="middle" fontSize="19" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          TACO
        </text>
      </g>

      {/* Right Starting Word Pillar ("BEACH") */}
      <g transform="translate(340, 24)">
        <rect x="0" y="0" width="116" height="58" rx="12" fill={primary} stroke={ink} strokeWidth="2" />
        <text x="58" y="20" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#DDD6FE" fontFamily={SANS} letterSpacing="0.8">
          WORD B
        </text>
        <text x="58" y="44" textAnchor="middle" fontSize="19" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          BEACH
        </text>
      </g>

      {/* Converging Partner Arrows ("3-2-1!") */}
      <path d="M 144 54 Q 176 54 188 80" fill="none" stroke="#0D9488" strokeWidth="3" strokeDasharray="5 3" strokeLinecap="round" />
      <polygon points="182,81 193,76 191,88" fill="#0D9488" />
      <path d="M 336 54 Q 304 54 292 80" fill="none" stroke="#E11D48" strokeWidth="3" strokeDasharray="5 3" strokeLinecap="round" />
      <polygon points="298,81 287,76 289,88" fill="#E11D48" />

      {/* "3 - 2 - 1 FLIP!" pill at top center */}
      <rect x="184" y="18" width="112" height="24" rx="12" fill={ink} />
      <text x="240" y="34" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FEF3C7" fontFamily={SANS}>
        3… 2… 1… FLIP!
      </text>

      {/* Glowing Bridge Match Centerpiece */}
      <g transform="translate(240, 100)">
        <circle cx="0" cy="0" r="46" fill={accent} opacity="0.22" />
        {/* Trapezoidal center arch block */}
        <polygon
          points="-50,-32 50,-32 38,34 -38,34"
          fill="#F59E0B"
          stroke={ink}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <text x="0" y="-12" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#78350F" fontFamily={SANS} letterSpacing="0.3">
          ★ BRIDGE MATCH! ★
        </text>
        <text x="0" y="14" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FFFFFF" fontFamily={DISPLAY}>
          SHELL!
        </text>
      </g>

      {/* Bottom 3-Try Scoring Ladder */}
      <g transform="translate(24, 194)">
        <rect x="0" y="0" width="138" height="30" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" />
        <text x="69" y="19" textAnchor="middle" fontSize="9.8" fontWeight="900" fill="#92400E" fontFamily={SANS}>
          Try 1 Match: 5–6 pts
        </text>
        <rect x="148" y="0" width="146" height="30" rx="10" fill="#FFFFFF" stroke={primary} strokeWidth="1.5" />
        <text x="221" y="19" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={ink} fontFamily={SANS}>
          Try 2 (bridge): 3–4 pts
        </text>
        <rect x="304" y="0" width="128" height="30" rx="10" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
        <text x="368" y="19" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#525B6E" fontFamily={SANS}>
          Try 3: 1–2 pts
        </text>
      </g>
    </svg>
  );
}

export const ILLUSTRATIONS_PART_2: Record<string, ComponentType<RuleIllustrationProps>> = {
  'master-word': MasterWordIllustration,
  'minute-to-win-it': MinuteToWinItIllustration,
  monsdrawsity: MonsdrawsityIllustration,
  pictionary: PictionaryIllustration,
  'prove-it': ProveItIllustration,
  qwixx: QwixxIllustration,
  'railroad-ink': RailroadInkIllustration,
  'say-anything': SayAnythingIllustration,
  scattergories: ScattergoriesIllustration,
  'smug-owls': SmugOwlsIllustration,
  taboo: TabooIllustration,
  taskmaster: TaskmasterIllustration,
  telestrations: TelestrationsIllustration,
  'top-ten': TopTenIllustration,
  wavelength: WavelengthIllustration,
  'wits-and-ventures': WitsAndVenturesIllustration,
  'word-bridges': WordBridgesIllustration,
};
