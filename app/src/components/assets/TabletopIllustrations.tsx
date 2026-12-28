import { useId } from 'react';

export interface IllustrationProps {
  /** Optional Tailwind / CSS classes for sizing and layout. */
  className?: string;
  /**
   * Accessible label. When provided, renders `role="img"` with `aria-label` and `<title>`.
   * When omitted, marks the SVG as decorative (`aria-hidden="true"`).
   */
  title?: string;
}

export interface TabletopMarkerDividerProps extends IllustrationProps {
  /** Optional primary marker accent hex for the center star and stroke. */
  accentColor?: string;
}

function getSvgA11yProps(title?: string) {
  const trimmed = title?.trim();
  if (trimmed) {
    return {
      role: 'img' as const,
      'aria-label': trimmed,
    };
  }
  return {
    'aria-hidden': true as const,
  };
}

/**
 * Mid-century Risograph illustration of a dry-erase whiteboard, magnifying glass,
 * markers, and tumbling dice for GameLibrary empty-filter states.
 */
export function EmptyShelfIllustration({
  className = 'w-48 h-36',
  title,
}: IllustrationProps) {
  const uid = useId().replace(/:/g, '');
  const dotPatternId = `shelf-dots-${uid}`;
  const glassClipId = `shelf-lens-${uid}`;
  const a11yProps = getSvgA11yProps(title);

  return (
    <svg
      viewBox="0 0 220 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...a11yProps}
    >
      {title?.trim() ? <title>{title.trim()}</title> : null}
      <defs>
        <pattern
          id={dotPatternId}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1" fill="#D97706" fillOpacity="0.18" />
        </pattern>
        <clipPath id={glassClipId}>
          <circle cx="138" cy="68" r="19" />
        </clipPath>
      </defs>

      {/* Soft warm Risograph backdrop blob */}
      <ellipse cx="110" cy="84" rx="88" ry="54" fill="#FBF6EC" />
      <ellipse cx="110" cy="84" rx="82" ry="48" fill={`url(#${dotPatternId})`} />

      {/* Tabletop shelf shadow + wooden plank */}
      <rect x="24" y="124" width="172" height="8" rx="4" fill="#E5D9C5" />
      <rect
        x="20"
        y="120"
        width="180"
        height="8"
        rx="4"
        fill="#FFFDF9"
        stroke="#221D1A"
        strokeWidth="2"
      />

      {/* Tilted whiteboard box card in background (plum marker accent) */}
      <g transform="rotate(-7 74 72)">
        <rect
          x="44"
          y="36"
          width="68"
          height="78"
          rx="10"
          fill="#EDE9FE"
          stroke="#221D1A"
          strokeWidth="2"
        />
        <rect
          x="48"
          y="40"
          width="60"
          height="70"
          rx="7"
          fill="#FFFDF9"
          stroke="#7C3AED"
          strokeWidth="1.5"
        />
        <line
          x1="58"
          y1="56"
          x2="96"
          y2="56"
          stroke="#CEBFA7"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="58"
          y1="68"
          x2="86"
          y2="68"
          stroke="#CEBFA7"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>

      {/* Main glossy dry-erase whiteboard */}
      <rect
        x="68"
        y="30"
        width="92"
        height="86"
        rx="12"
        fill="#E5D9C5"
        transform="translate(3 4)"
      />
      <rect
        x="68"
        y="30"
        width="92"
        height="86"
        rx="12"
        fill="#FFFDF9"
        stroke="#221D1A"
        strokeWidth="2.4"
      />
      {/* Whiteboard header strip */}
      <path
        d="M70 42C70 36.477 74.477 32 80 32H148C153.523 32 158 36.477 158 42V46H70V42Z"
        fill="#FBF6EC"
      />
      <line x1="69" y1="46" x2="159" y2="46" stroke="#E5D9C5" strokeWidth="1.8" />
      <circle cx="80" cy="39" r="2.2" fill="#E11D48" />
      <circle cx="88" cy="39" r="2.2" fill="#D97706" />
      <circle cx="96" cy="39" r="2.2" fill="#059669" />

      {/* Dashed "missing card" slot on the whiteboard */}
      <rect
        x="80"
        y="56"
        width="68"
        height="42"
        rx="7"
        fill="#FBF6EC"
        stroke="#CEBFA7"
        strokeWidth="1.8"
        strokeDasharray="4 4"
      />
      <path
        d="M98 71C98 67.686 100.686 65 104 65C107.314 65 110 67.686 110 71C110 73.8 107.6 75 105.6 76.4C104.6 77.1 104 78 104 79.5"
        stroke="#5C5249"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="104" cy="85" r="1.6" fill="#5C5249" />

      {/* Whiteboard bottom marker tray */}
      <rect
        x="80"
        y="112"
        width="68"
        height="7"
        rx="3.5"
        fill="#E5D9C5"
        stroke="#221D1A"
        strokeWidth="2"
      />

      {/* Coral dry-erase marker resting left */}
      <g transform="rotate(-14 48 112)">
        <rect
          x="22"
          y="108"
          width="36"
          height="10"
          rx="3"
          fill="#FFFDF9"
          stroke="#221D1A"
          strokeWidth="2"
        />
        <rect
          x="46"
          y="108"
          width="14"
          height="10"
          rx="2.5"
          fill="#E11D48"
          stroke="#221D1A"
          strokeWidth="2"
        />
        <path
          d="M22 111L16 113L22 115Z"
          fill="#E11D48"
          stroke="#221D1A"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </g>

      {/* Emerald dry-erase marker resting right */}
      <g transform="rotate(10 176 112)">
        <rect
          x="158"
          y="106"
          width="34"
          height="10"
          rx="3"
          fill="#FFFDF9"
          stroke="#221D1A"
          strokeWidth="2"
        />
        <rect
          x="156"
          y="106"
          width="13"
          height="10"
          rx="2.5"
          fill="#059669"
          stroke="#221D1A"
          strokeWidth="2"
        />
        <path
          d="M192 109L198 111L192 113Z"
          fill="#059669"
          stroke="#221D1A"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </g>

      {/* Tumbling die left (Marigold) */}
      <g transform="rotate(-16 40 76)">
        <rect
          x="27"
          y="63"
          width="24"
          height="24"
          rx="6"
          fill="#FEF3C7"
          stroke="#221D1A"
          strokeWidth="2.2"
        />
        <circle cx="34" cy="70" r="2" fill="#D97706" />
        <circle cx="44" cy="80" r="2" fill="#D97706" />
        <circle cx="39" cy="75" r="2" fill="#221D1A" />
      </g>

      {/* Tumbling die right (Teal) */}
      <g transform="rotate(18 182 54)">
        <rect
          x="170"
          y="42"
          width="22"
          height="22"
          rx="5.5"
          fill="#CCFBF1"
          stroke="#221D1A"
          strokeWidth="2.2"
        />
        <circle cx="176.5" cy="48.5" r="1.8" fill="#0D9488" />
        <circle cx="185.5" cy="48.5" r="1.8" fill="#0D9488" />
        <circle cx="176.5" cy="57.5" r="1.8" fill="#0D9488" />
        <circle cx="185.5" cy="57.5" r="1.8" fill="#0D9488" />
      </g>

      {/* Magnifying glass inspecting the whiteboard */}
      <g>
        {/* Handle */}
        <path
          d="M153 82L173 98"
          stroke="#221D1A"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M153 82L173 98"
          stroke="#D97706"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Lens rim */}
        <circle
          cx="138"
          cy="68"
          r="21"
          fill="#EFF6FF"
          stroke="#221D1A"
          strokeWidth="2.8"
        />
        <circle
          cx="138"
          cy="68"
          r="17.5"
          fill="#FFFFFF"
          stroke="#2563EB"
          strokeWidth="2"
        />
        {/* Subtle zoomed grid & reflection inside lens */}
        <g clipPath={`url(#${glassClipId})`}>
          <path
            d="M118 68H158M138 48V88"
            stroke="#BFDBFE"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <path
            d="M126 58C130 53 136 51 142 52"
            stroke="#2563EB"
            strokeOpacity="0.45"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="138" cy="68" r="4" fill="#2563EB" fillOpacity="0.18" />
        </g>
      </g>

      {/* Risograph 4-point sparkle stars */}
      <path
        d="M52 24L54 29L59 31L54 33L52 38L50 33L45 31L50 29Z"
        fill="#D97706"
      />
      <path
        d="M168 20L169.5 23.5L173 25L169.5 26.5L168 30L166.5 26.5L163 25L166.5 23.5Z"
        fill="#E11D48"
      />
      <circle cx="32" cy="46" r="2.2" fill="#2563EB" />
      <circle cx="188" cy="86" r="2.4" fill="#7C3AED" />
    </svg>
  );
}

/**
 * Warm mid-century tabletop trophy & ribbon crest with dry-erase marker sparkles
 * for HallOfFameModal and LeaderboardPanel empty states.
 */
export function TrophyCrestIllustration({
  className = 'w-44 h-36',
  title,
}: IllustrationProps) {
  const uid = useId().replace(/:/g, '');
  const dotPatternId = `trophy-dots-${uid}`;
  const a11yProps = getSvgA11yProps(title);

  return (
    <svg
      viewBox="0 0 200 152"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...a11yProps}
    >
      {title?.trim() ? <title>{title.trim()}</title> : null}
      <defs>
        <pattern
          id={dotPatternId}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1" fill="#E11D48" fillOpacity="0.14" />
        </pattern>
      </defs>

      {/* Warm sunburst crest halo */}
      <circle cx="100" cy="72" r="56" fill="#FBF6EC" />
      <circle cx="100" cy="72" r="48" fill={`url(#${dotPatternId})`} />
      <circle
        cx="100"
        cy="72"
        r="52"
        stroke="#E5D9C5"
        strokeWidth="1.8"
        strokeDasharray="5 5"
      />

      {/* Emerald & Teal mid-century laurel leaves */}
      <g stroke="#221D1A" strokeWidth="1.8" strokeLinejoin="round">
        <path
          d="M52 92C44 82 44 68 52 58C58 66 58 80 52 92Z"
          fill="#059669"
        />
        <path
          d="M46 74C38 66 39 52 48 44C52 54 52 66 46 74Z"
          fill="#0D9488"
        />
        <path
          d="M148 92C156 82 156 68 148 58C142 66 142 80 148 92Z"
          fill="#059669"
        />
        <path
          d="M154 74C162 66 161 52 152 44C148 54 148 66 154 74Z"
          fill="#0D9488"
        />
      </g>

      {/* Decorative ribbon banner tails */}
      <path
        d="M54 106L34 114L42 122L36 130L64 122Z"
        fill="#E11D48"
        stroke="#221D1A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M146 106L166 114L158 122L164 130L136 122Z"
        fill="#E11D48"
        stroke="#221D1A"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Trophy handles */}
      <path
        d="M72 44H58C53 44 50 49 51 56C52 66 60 72 72 73"
        stroke="#221D1A"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M72 44H58C53 44 50 49 51 56C52 66 60 72 72 73"
        stroke="#F59E0B"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M128 44H142C147 44 150 49 149 56C148 66 140 72 128 73"
        stroke="#221D1A"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M128 44H142C147 44 150 49 149 56C148 66 140 72 128 73"
        stroke="#F59E0B"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Trophy cup body (gold/marigold Risograph shading) */}
      <path
        d="M70 34H130V58C130 76 116.5 89 100 89C83.5 89 70 76 70 58V34Z"
        fill="#F59E0B"
        stroke="#221D1A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Highlight crescent on cup */}
      <path
        d="M77 41H86V58C86 68 89 76 94 82C83 79 77 69 77 58V41Z"
        fill="#FEF3C7"
      />
      {/* Cup top rim */}
      <rect
        x="65"
        y="29"
        width="70"
        height="8"
        rx="4"
        fill="#FDE68A"
        stroke="#221D1A"
        strokeWidth="2.4"
      />
      {/* Center emblem star on cup */}
      <path
        d="M100 45L103.5 52.5L111.5 53.5L105.5 59L107 67L100 63L93 67L94.5 59L88.5 53.5L96.5 52.5Z"
        fill="#FFFDF9"
        stroke="#221D1A"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Trophy stem & collar */}
      <rect
        x="93"
        y="89"
        width="14"
        height="14"
        fill="#D97706"
        stroke="#221D1A"
        strokeWidth="2.2"
      />
      <ellipse
        cx="100"
        cy="96"
        rx="10"
        ry="3.5"
        fill="#FDE68A"
        stroke="#221D1A"
        strokeWidth="1.8"
      />

      {/* Pedestal base */}
      <path
        d="M72 103H128L134 128H66L72 103Z"
        fill="#2563EB"
        stroke="#221D1A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Ivory nameplate on pedestal */}
      <rect
        x="79"
        y="109"
        width="42"
        height="13"
        rx="3"
        fill="#FFFDF9"
        stroke="#221D1A"
        strokeWidth="1.8"
      />
      <line
        x1="87"
        y1="115.5"
        x2="113"
        y2="115.5"
        stroke="#CEBFA7"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Tabletop ground line */}
      <line
        x1="44"
        y1="133"
        x2="156"
        y2="133"
        stroke="#CEBFA7"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Marker sparkles */}
      <path
        d="M42 28L44.5 34L50.5 36.5L44.5 39L42 45L39.5 39L33.5 36.5L39.5 34Z"
        fill="#D97706"
      />
      <path
        d="M158 24L160 29L165 31L160 33L158 38L156 33L151 31L156 29Z"
        fill="#7C3AED"
      />
      <path
        d="M100 11L101.6 15L105.6 16.6L101.6 18.2L100 22.2L98.4 18.2L94.4 16.6L98.4 15Z"
        fill="#2563EB"
      />
      <circle cx="62" cy="20" r="2.2" fill="#E11D48" />
      <circle cx="140" cy="18" r="2" fill="#059669" />
    </svg>
  );
}

/**
 * Compact bespoke gift-box & dry-erase marker ribbon emblem for HolidayBanner / RoundEndCard.
 */
export function GiftCoverBadgeSvg({
  className = 'w-10 h-10',
  title,
}: IllustrationProps) {
  const a11yProps = getSvgA11yProps(title);

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...a11yProps}
    >
      {title?.trim() ? <title>{title.trim()}</title> : null}

      {/* Soft cream badge backing */}
      <circle cx="32" cy="34" r="26" fill="#FBF6EC" />

      {/* Tucked cobalt dry-erase marker behind gift */}
      <g transform="rotate(32 46 22)">
        <rect
          x="42"
          y="4"
          width="8.5"
          height="26"
          rx="2.5"
          fill="#FFFDF9"
          stroke="#221D1A"
          strokeWidth="2"
        />
        <rect
          x="42"
          y="4"
          width="8.5"
          height="9"
          rx="2"
          fill="#2563EB"
          stroke="#221D1A"
          strokeWidth="2"
        />
      </g>

      {/* Gift box base shadow + body */}
      <rect
        x="12"
        y="28"
        width="40"
        height="26"
        rx="5"
        fill="#E5D9C5"
        transform="translate(2 2)"
      />
      <rect
        x="12"
        y="28"
        width="40"
        height="26"
        rx="5"
        fill="#FFFDF9"
        stroke="#221D1A"
        strokeWidth="2.4"
      />

      {/* Horizontal ribbon band */}
      <rect
        x="12"
        y="38"
        width="40"
        height="6"
        fill="#E11D48"
        stroke="#221D1A"
        strokeWidth="1.8"
      />

      {/* Gift box lid */}
      <rect
        x="9"
        y="20"
        width="46"
        height="10"
        rx="3.5"
        fill="#FEF3C7"
        stroke="#221D1A"
        strokeWidth="2.4"
      />

      {/* Vertical emerald ribbon */}
      <rect
        x="28"
        y="20"
        width="8"
        height="34"
        fill="#059669"
        stroke="#221D1A"
        strokeWidth="2"
      />

      {/* Marigold ribbon bow loops */}
      <path
        d="M32 20C27 11 17 12.5 19.5 18.5C21 21 27.5 20.5 32 20Z"
        fill="#D97706"
        stroke="#221D1A"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M32 20C37 11 47 12.5 44.5 18.5C43 21 36.5 20.5 32 20Z"
        fill="#D97706"
        stroke="#221D1A"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle
        cx="32"
        cy="20"
        r="3.2"
        fill="#F59E0B"
        stroke="#221D1A"
        strokeWidth="2"
      />

      {/* Risograph stars */}
      <path
        d="M11 8L12.5 11.5L16 13L12.5 14.5L11 18L9.5 14.5L6 13L9.5 11.5Z"
        fill="#D97706"
      />
      <path
        d="M55 15L56 17.5L58.5 18.5L56 19.5L55 22L54 19.5L51.5 18.5L54 17.5Z"
        fill="#7C3AED"
      />
      <circle cx="55" cy="48" r="2" fill="#0D9488" />
    </svg>
  );
}

/**
 * Subtle decorative dry-erase marker stroke & star divider for headers and cards.
 */
export function TabletopMarkerDivider({
  className = 'w-full max-w-xs h-6',
  title,
  accentColor = '#D97706',
}: TabletopMarkerDividerProps) {
  const a11yProps = getSvgA11yProps(title);

  return (
    <svg
      viewBox="0 0 320 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...a11yProps}
    >
      {title?.trim() ? <title>{title.trim()}</title> : null}

      {/* Left hand-drawn dry-erase stroke */}
      <path
        d="M14 13C48 10 86 14 126 12"
        stroke="#E5D9C5"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M18 12.5C52 10.5 88 13.5 124 12"
        stroke={accentColor}
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="10 6"
      />

      {/* Right hand-drawn dry-erase stroke */}
      <path
        d="M194 12C234 14 272 10 306 13"
        stroke="#E5D9C5"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M196 12C232 13.5 268 10.5 302 12.5"
        stroke={accentColor}
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="10 6"
      />

      {/* Flanking marker pips */}
      <circle cx="137" cy="12" r="2.2" fill="#2563EB" />
      <circle cx="147" cy="12" r="2.2" fill="#059669" />

      {/* Center 4-point Risograph star */}
      <path
        d="M160 3L162.4 9.6L169 12L162.4 14.4L160 21L157.6 14.4L151 12L157.6 9.6Z"
        fill={accentColor}
        stroke="#221D1A"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      <circle cx="173" cy="12" r="2.2" fill="#E11D48" />
      <circle cx="183" cy="12" r="2.2" fill="#7C3AED" />
    </svg>
  );
}
