import React from 'react';

export interface RuleIllustrationProps {
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
  ink: string;
}

const FONT_SANS = '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';

/** Shared warm Risograph tabletop frame background for every 480x240 illustration */
function TabletopMat({
  idPrefix,
  surface,
  primary,
  ink,
}: {
  idPrefix: string;
  surface: string;
  primary: string;
  ink: string;
}) {
  return (
    <>
      <defs>
        <pattern
          id={`${idPrefix}-dots`}
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="8" cy="8" r="1.15" fill={ink} opacity="0.09" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="480" height="240" rx="18" fill={surface} />
      <rect
        x="0"
        y="0"
        width="480"
        height="240"
        rx="18"
        fill={`url(#${idPrefix}-dots)`}
      />
      <rect
        x="8"
        y="8"
        width="464"
        height="224"
        rx="13"
        fill="none"
        stroke={primary}
        strokeOpacity="0.22"
        strokeWidth="1.5"
        strokeDasharray="6 5"
      />
    </>
  );
}

/* 1. Back to Back — 5 shuffled clue whiteboards (2 revealed, 3 hidden) + Back-to-Back bonus */
const BackToBackIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Back to Back diagram showing five clue whiteboards, two flipped face-up and three face-down for a bonus guess"
  >
    <TabletopMat idPrefix="btb" surface={surface} primary={primary} ink={ink} />

    {/* Top title ribbon */}
    <rect x="24" y="20" width="166" height="26" rx="13" fill={primary} />
    <text
      x="107"
      y="37"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="11"
      fontWeight="800"
      fontFamily={FONT_SANS}
      letterSpacing="0.6"
    >
      5 SHUFFLED CLUE BOARDS
    </text>

    {/* Team Guess bubble top right */}
    <g transform="translate(274, 18)">
      <rect x="3" y="3" width="180" height="44" rx="12" fill={ink} opacity="0.12" />
      <rect
        x="0"
        y="0"
        width="180"
        height="44"
        rx="12"
        fill="#FFFFFF"
        stroke={ink}
        strokeWidth="2"
      />
      <text
        x="14"
        y="17"
        fill={primary}
        fontSize="9.5"
        fontWeight="800"
        fontFamily={FONT_SANS}
        letterSpacing="0.5"
      >
        TEAM GUESSES WORD:
      </text>
      <text
        x="14"
        y="35"
        fill={ink}
        fontSize="16"
        fontWeight="800"
        fontFamily={FONT_SANS}
      >
        &ldquo;CAMPFIRE!&rdquo;
      </text>
      <rect x="132" y="11" width="40" height="22" rx="11" fill="#047857" />
      <text
        x="152"
        y="26"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="11"
        fontWeight="800"
        fontFamily={FONT_SANS}
      >
        +1 PT
      </text>
    </g>

    {/* 5 Whiteboards row */}
    {[
      { x: 26, y: 78, rot: -4, flipped: true, label: "S'MORES", num: '1' },
      { x: 112, y: 74, rot: 2, flipped: true, label: 'TENT', num: '2' },
      { x: 200, y: 76, rot: -2, flipped: false, label: '?', num: '3' },
      { x: 286, y: 74, rot: 3, flipped: false, label: '?', num: '4' },
      { x: 372, y: 78, rot: -3, flipped: false, label: '?', num: '5' },
    ].map((b, idx) => (
      <g
        key={idx}
        transform={`translate(${b.x}, ${b.y}) rotate(${b.rot} 39 48)`}
      >
        <rect x="4" y="5" width="76" height="90" rx="10" fill={ink} opacity="0.14" />
        <rect
          x="0"
          y="0"
          width="76"
          height="90"
          rx="10"
          fill={b.flipped ? '#FFFFFF' : primary}
          stroke={ink}
          strokeWidth="2.2"
        />
        {b.flipped ? (
          <>
            <rect x="6" y="6" width="64" height="72" rx="6" fill="#FFFDF9" stroke={primary} strokeOpacity="0.25" strokeWidth="1" />
            <circle cx="15" cy="15" r="8" fill={primary} />
            <text x="15" y="19" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>
              {b.num}
            </text>
            <text
              x="38"
              y="52"
              textAnchor="middle"
              fill={ink}
              fontSize="13"
              fontWeight="800"
              fontFamily={FONT_SANS}
            >
              {b.label}
            </text>
            <rect x="20" y="64" width="36" height="4" rx="2" fill={secondary} opacity="0.7" />
            <text x="38" y="85" textAnchor="middle" fill="#047857" fontSize="8.5" fontWeight="800" fontFamily={FONT_SANS}>
              REVEALED
            </text>
          </>
        ) : (
          <>
            <rect
              x="7"
              y="7"
              width="62"
              height="76"
              rx="6"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x="38"
              y="52"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="28"
              fontWeight="800"
              fontFamily={FONT_SANS}
            >
              ?
            </text>
            <text
              x="38"
              y="74"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="8.5"
              fontWeight="800"
              fontFamily={FONT_SANS}
              opacity="0.92"
            >
              FACE-DOWN
            </text>
          </>
        )}
      </g>
    ))}

    {/* Back-to-Back Bonus Callout Banner */}
    <path
      d="M 238 172 L 238 186"
      stroke={accent}
      strokeWidth="2.5"
      strokeDasharray="4 3"
    />
    <g transform="translate(24, 184)">
      <rect x="3" y="3" width="432" height="36" rx="12" fill={ink} opacity="0.12" />
      <rect
        x="0"
        y="0"
        width="432"
        height="36"
        rx="12"
        fill="#FFFBEB"
        stroke="#B45309"
        strokeWidth="2"
      />
      <rect x="8" y="7" width="96" height="22" rx="8" fill="#B45309" />
      <text
        x="56"
        y="22"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="10"
        fontWeight="800"
        fontFamily={FONT_SANS}
      >
        BONUS SHOT
      </text>
      <text
        x="116"
        y="22"
        fill={ink}
        fontSize="11.5"
        fontWeight="700"
        fontFamily={FONT_SANS}
      >
        Name 1 hidden clue (&ldquo;SMOKE?&rdquo;) →
      </text>
      <rect x="352" y="7" width="72" height="22" rx="11" fill="#B45309" />
      <text
        x="388"
        y="22"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="11"
        fontWeight="900"
        fontFamily={FONT_SANS}
      >
        +2 PTS!
      </text>
    </g>
  </svg>
);

/* 2. Balderdash — Vintage dictionary prompt + shuffled uniform bluffs & real truth + voting whiteboard */
const BalderdashIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Balderdash diagram showing an obscure word prompt, three shuffled definitions mixing bluffs with the real truth, and a voting whiteboard"
  >
    <TabletopMat idPrefix="bld" surface={surface} primary={primary} ink={ink} />

    {/* Left: Obscure Word Card */}
    <g transform="translate(22, 34) rotate(-3 64 78)">
      <rect x="4" y="5" width="128" height="162" rx="12" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="128" height="162" rx="12" fill="#FFFBF0" stroke={ink} strokeWidth="2.2" />
      <rect x="0" y="0" width="128" height="32" rx="12" fill={primary} />
      <rect x="0" y="20" width="128" height="12" fill={primary} />
      <text x="64" y="21" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.8">
        WEIRD WORD
      </text>
      <text x="64" y="72" textAnchor="middle" fill={ink} fontSize="22" fontWeight="900" fontFamily={FONT_SANS}>
        AGLET
      </text>
      <line x1="20" y1="86" x2="108" y2="86" stroke={primary} strokeWidth="1.5" strokeDasharray="3 3" />
      <text x="64" y="108" textAnchor="middle" fill={ink} fontSize="11" fontWeight="700" fontFamily={FONT_SANS} opacity="0.75">
        Invent a fake
      </text>
      <text x="64" y="124" textAnchor="middle" fill={ink} fontSize="11" fontWeight="700" fontFamily={FONT_SANS} opacity="0.75">
        definition!
      </text>
      {/* Cute monocle doodle */}
      <circle cx="64" cy="144" r="10" fill="none" stroke="#B45309" strokeWidth="2" />
      <path d="M 74 146 Q 88 156 80 162" fill="none" stroke="#B45309" strokeWidth="1.8" />
    </g>

    {/* Arrow */}
    <path d="M 156 116 L 176 116" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
    <path d="M 171 110 L 178 116 L 171 122" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

    {/* Center: Shuffled Uniform List */}
    <g transform="translate(184, 24)">
      <text x="0" y="14" fill={primary} fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.5">
        SHUFFLED IN APP (UNIFORM FONT!)
      </text>

      {/* Option 1: Bluff */}
      <g transform="translate(0, 24)">
        <rect x="3" y="3" width="186" height="48" rx="10" fill={ink} opacity="0.1" />
        <rect x="0" y="0" width="186" height="48" rx="10" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
        <circle cx="20" cy="24" r="11" fill={secondary} />
        <text x="20" y="28" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily={FONT_SANS}>1</text>
        <text x="38" y="21" fill={ink} fontSize="11.5" fontWeight="700" fontFamily={FONT_SANS}>A tiny cheese fork</text>
        <rect x="38" y="28" width="96" height="15" rx="7" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1" />
        <text x="86" y="39" textAnchor="middle" fill="#9F1239" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>BLUFF · +1/VOTE</text>
      </g>

      {/* Option 2: Real Truth */}
      <g transform="translate(0, 82)">
        <rect x="3" y="3" width="186" height="52" rx="10" fill={ink} opacity="0.12" />
        <rect x="0" y="0" width="186" height="52" rx="10" fill="#ECFDF5" stroke="#047857" strokeWidth="2.4" />
        <circle cx="20" cy="26" r="11" fill="#047857" />
        <text x="20" y="30" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily={FONT_SANS}>2</text>
        <text x="38" y="21" fill={ink} fontSize="11.5" fontWeight="800" fontFamily={FONT_SANS}>Tip of a shoelace</text>
        <rect x="38" y="29" width="104" height="16" rx="8" fill="#047857" />
        <text x="90" y="40" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>REAL TRUTH · +2</text>
      </g>

      {/* Option 3: Bluff */}
      <g transform="translate(0, 144)">
        <rect x="3" y="3" width="186" height="48" rx="10" fill={ink} opacity="0.1" />
        <rect x="0" y="0" width="186" height="48" rx="10" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
        <circle cx="20" cy="24" r="11" fill={accent} />
        <text x="20" y="28" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily={FONT_SANS}>3</text>
        <text x="38" y="21" fill={ink} fontSize="11.5" fontWeight="700" fontFamily={FONT_SANS}>A baby mountain owl</text>
        <rect x="38" y="28" width="96" height="15" rx="7" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1" />
        <text x="86" y="39" textAnchor="middle" fill="#9F1239" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>BLUFF · +1/VOTE</text>
      </g>
    </g>

    {/* Right: Player Voting Whiteboard */}
    <g transform="translate(384, 58) rotate(4 38 60)">
      <rect x="4" y="4" width="76" height="114" rx="10" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="76" height="114" rx="10" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
      <rect x="6" y="6" width="64" height="86" rx="6" fill="#FAF7F2" stroke="#D3C9B8" strokeWidth="1" />
      <text x="38" y="25" textAnchor="middle" fill={primary} fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>MY VOTE</text>
      <text x="38" y="68" textAnchor="middle" fill={ink} fontSize="34" fontWeight="900" fontFamily={FONT_SANS}>#2</text>
      <rect x="14" y="99" width="48" height="6" rx="3" fill={primary} />
      <text x="38" y="132" textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>FLIP ON 3!</text>
    </g>
  </svg>
);

/* 3. Blank Slate — Cue card + 2 matching whiteboards (+3 pts) vs 1 solo board (0 pts) */
const BlankSlateIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Blank Slate diagram showing the prompt SNOW blank, two matching BALL whiteboards scoring 3 pts each, and one unmatched CONE whiteboard scoring 0 pts"
  >
    <TabletopMat idPrefix="bsl" surface={surface} primary={primary} ink={ink} />

    {/* Top Word Cue Card */}
    <g transform="translate(132, 18)">
      <rect x="3" y="4" width="216" height="50" rx="12" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="216" height="50" rx="12" fill={primary} stroke={ink} strokeWidth="2.2" />
      <text x="108" y="17" textAnchor="middle" fill="#FFFFFF" opacity="0.88" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="1">
        WORD CUE CARD
      </text>
      <text x="108" y="39" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="900" fontFamily={FONT_SANS} letterSpacing="1.2">
        SNOW ______
      </text>
    </g>

    {/* Golden sync arch linking boards 1 & 2 */}
    <path
      d="M 94 102 Q 168 70 242 102"
      fill="none"
      stroke="#D97706"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
    <rect x="116" y="75" width="104" height="22" rx="11" fill="#B45309" />
    <text x="168" y="90" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>
      EXACT PAIR! +3
    </text>

    {/* Board 1: BALL */}
    <g transform="translate(34, 102) rotate(-4 58 46)">
      <rect x="4" y="4" width="116" height="92" rx="12" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="116" height="92" rx="12" fill="#FFFFFF" stroke="#047857" strokeWidth="2.6" />
      <rect x="8" y="8" width="100" height="60" rx="7" fill="#ECFDF5" />
      <text x="58" y="46" textAnchor="middle" fill={ink} fontSize="22" fontWeight="900" fontFamily={FONT_SANS}>BALL</text>
      <text x="58" y="83" textAnchor="middle" fill="#047857" fontSize="10.5" fontWeight="800" fontFamily={FONT_SANS}>PLAYER A · +3 PTS</text>
    </g>

    {/* Board 2: BALL */}
    <g transform="translate(182, 102) rotate(3 58 46)">
      <rect x="4" y="4" width="116" height="92" rx="12" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="116" height="92" rx="12" fill="#FFFFFF" stroke="#047857" strokeWidth="2.6" />
      <rect x="8" y="8" width="100" height="60" rx="7" fill="#ECFDF5" />
      <text x="58" y="46" textAnchor="middle" fill={ink} fontSize="22" fontWeight="900" fontFamily={FONT_SANS}>BALL</text>
      <text x="58" y="83" textAnchor="middle" fill="#047857" fontSize="10.5" fontWeight="800" fontFamily={FONT_SANS}>PLAYER B · +3 PTS</text>
    </g>

    {/* Board 3: CONE (Solo) */}
    <g transform="translate(334, 104) rotate(5 58 46)">
      <rect x="4" y="4" width="112" height="92" rx="12" fill={ink} opacity="0.1" />
      <rect x="0" y="0" width="112" height="92" rx="12" fill="#FFFFFF" stroke={ink} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="5 3" />
      <rect x="8" y="8" width="96" height="60" rx="7" fill="#FAF7F2" />
      <text x="56" y="46" textAnchor="middle" fill={ink} opacity="0.7" fontSize="21" fontWeight="800" fontFamily={FONT_SANS}>CONE</text>
      <text x="56" y="83" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>SOLO · 0 PTS</text>
    </g>

    {/* Footer hint */}
    <rect x="92" y="206" width="296" height="22" rx="11" fill="#FFFFFF" stroke={primary} strokeOpacity="0.3" strokeWidth="1.5" />
    <text x="240" y="221" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="700" fontFamily={FONT_SANS}>
      2 match = +3 pts each · 3+ crowd = +1 pt · First to 25!
    </text>
    <circle cx="105" cy="217" r="4" fill={secondary} />
    <circle cx="375" cy="217" r="4" fill={accent} />
  </svg>
);

/* 4. Boggle — Tilted 4x4 letter cube tray with traced word path + crossed-out duplicate word list */
const BoggleIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => {
  const letters = [
    ['S', 'P', 'O', 'T'],
    ['L', 'E', 'A', 'N'],
    ['W', 'I', 'R', 'K'],
    ['D', 'N', 'C', 'Qu'],
  ];
  const pathCells = new Set(['0-0', '0-1', '1-2', '2-2', '2-3']); // S-P-A-R-K
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Boggle diagram showing a 4 by 4 letter cube tray with SPARK traced across adjacent cubes and a player whiteboard scoring unique words"
    >
      <TabletopMat idPrefix="bog" surface={surface} primary={primary} ink={ink} />

      {/* Left: 4x4 Letter Tray */}
      <g transform="translate(34, 24) rotate(-2 94 94)">
        <rect x="5" y="6" width="188" height="188" rx="18" fill={ink} opacity="0.16" />
        <rect x="0" y="0" width="188" height="188" rx="18" fill={primary} stroke={ink} strokeWidth="2.4" />
        <rect x="10" y="10" width="168" height="168" rx="12" fill="#3B2B1E" opacity="0.28" />

        {/* Traced path polyline behind letters */}
        <polyline
          points="33,33 74,33 115,74 115,115 156,115"
          fill="none"
          stroke="#FDE047"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.85"
        />

        {letters.map((row, r) =>
          row.map((ch, c) => {
            const onPath = pathCells.has(`${r}-${c}`);
            const x = 15 + c * 41;
            const y = 15 + r * 41;
            return (
              <g key={`${r}-${c}`} transform={`translate(${x}, ${y})`}>
                <rect
                  x="0"
                  y="0"
                  width="35"
                  height="35"
                  rx="8"
                  fill={onPath ? '#FEF08A' : '#FFFDF7'}
                  stroke={onPath ? '#B45309' : ink}
                  strokeWidth={onPath ? '2.4' : '1.6'}
                />
                <text
                  x="17.5"
                  y="23"
                  textAnchor="middle"
                  fill={ink}
                  fontSize={ch.length > 1 ? '13' : '16'}
                  fontWeight="900"
                  fontFamily={FONT_SANS}
                >
                  {ch}
                </text>
              </g>
            );
          })
        )}
      </g>

      {/* Right top: 3:00 Timer Pill */}
      <g transform="translate(248, 24)">
        <rect x="0" y="0" width="102" height="30" rx="15" fill={secondary} />
        <circle cx="18" cy="15" r="7" fill="none" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M 18 11 L 18 15 L 21 17" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <text x="62" y="19" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily={FONT_SANS}>
          3:00 RACE
        </text>
      </g>

      {/* Traced badge */}
      <g transform="translate(360, 24)">
        <rect x="0" y="0" width="96" height="30" rx="15" fill="#FEF08A" stroke="#B45309" strokeWidth="1.8" />
        <text x="48" y="19" textAnchor="middle" fill="#78350F" fontSize="11.5" fontWeight="900" fontFamily={FONT_SANS}>
          S-P-A-R-K!
        </text>
      </g>

      {/* Right: Player Whiteboard Word List */}
      <g transform="translate(248, 66)">
        <rect x="4" y="4" width="208" height="148" rx="12" fill={ink} opacity="0.12" />
        <rect x="0" y="0" width="208" height="148" rx="12" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
        <rect x="0" y="0" width="208" height="28" rx="12" fill="#FAF7F2" />
        <line x1="0" y1="28" x2="208" y2="28" stroke="#E5DFD3" strokeWidth="1.5" />
        <text x="14" y="18" fill={primary} fontSize="10" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.6">
          ONLY UNIQUE WORDS SCORE!
        </text>

        {/* Word 1: SPARK */}
        <text x="16" y="54" fill={ink} fontSize="15" fontWeight="800" fontFamily={FONT_SANS}>SPARK</text>
        <rect x="132" y="39" width="62" height="20" rx="10" fill="#ECFDF5" stroke="#047857" strokeWidth="1.4" />
        <text x="163" y="53" textAnchor="middle" fill="#047857" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>✓ +2 PTS</text>

        {/* Word 2: SPOT crossed out */}
        <text x="16" y="88" fill="#64748B" fontSize="15" fontWeight="800" fontFamily={FONT_SANS}>SPOT</text>
        <line x1="12" y1="83" x2="72" y2="83" stroke="#E11D48" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="112" y="73" width="82" height="20" rx="10" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1.4" />
        <text x="153" y="87" textAnchor="middle" fill="#9F1239" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>DUPE · 0</text>

        {/* Word 3: PEARL */}
        <text x="16" y="122" fill={ink} fontSize="15" fontWeight="800" fontFamily={FONT_SANS}>PEARL</text>
        <rect x="132" y="107" width="62" height="20" rx="10" fill="#ECFDF5" stroke="#047857" strokeWidth="1.4" />
        <text x="163" y="121" textAnchor="middle" fill="#047857" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>✓ +2 PTS</text>

        <circle cx="192" cy="138" r="3" fill={accent} />
      </g>
    </svg>
  );
};

/* 5. Cartographers — Colored marker terrain grid map (forest, river, village, mountain) + polyomino explore card */
const CartographersIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => {
  // 5x5 colorful mini-kingdom sample
  const terrain: Record<string, { bg: string; icon: string }> = {
    '0-0': { bg: '#D1FAE5', icon: 'tree' },
    '0-1': { bg: '#D1FAE5', icon: 'tree' },
    '1-0': { bg: '#D1FAE5', icon: 'tree' },
    '1-2': { bg: '#FEF3C7', icon: 'mtn' },
    '0-2': { bg: '#DBEAFE', icon: 'wave' },
    '1-1': { bg: '#FDE68A', icon: 'farm' },
    '2-2': { bg: '#FEE2E2', icon: 'house' },
    '1-3': { bg: '#FEE2E2', icon: 'house' },
    '2-1': { bg: '#DBEAFE', icon: 'wave' },
    '3-1': { bg: '#DBEAFE', icon: 'wave' },
    '3-2': { bg: '#DBEAFE', icon: 'wave' },
    '2-3': { bg: '#FEE2E2', icon: 'house' },
    '3-3': { bg: '#FDE68A', icon: 'farm' },
    '3-4': { bg: '#FDE68A', icon: 'farm' },
    '4-3': { bg: '#FDE68A', icon: 'farm' },
  };

  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Cartographers diagram showing a colored dry-erase kingdom map grid with forests, rivers, villages, and a mountain surrounded for a gold coin next to a polyomino Explore Card"
    >
      <TabletopMat idPrefix="crt" surface={surface} primary={primary} ink={ink} />

      {/* Left: Player Kingdom Map Whiteboard */}
      <g transform="translate(28, 22)">
        <rect x="4" y="5" width="212" height="196" rx="14" fill={ink} opacity="0.14" />
        <rect x="0" y="0" width="212" height="196" rx="14" fill="#FFFDF8" stroke={ink} strokeWidth="2.2" />
        <text x="16" y="21" fill={primary} fontSize="10" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.7">
          YOUR KINGDOM WHITEBOARD
        </text>

        <g transform="translate(18, 30)">
          {[0, 1, 2, 3, 4].map((r) =>
            [0, 1, 2, 3, 4].map((c) => {
              const cell = terrain[`${r}-${c}`];
              const x = c * 35;
              const y = r * 30;
              return (
                <g key={`${r}-${c}`} transform={`translate(${x}, ${y})`}>
                  <rect
                    x="0"
                    y="0"
                    width="35"
                    height="30"
                    fill={cell ? cell.bg : '#FFFFFF'}
                    stroke="#CBD5E1"
                    strokeWidth="1.2"
                  />
                  {cell?.icon === 'tree' && (
                    <path d="M 17.5 6 L 25 22 L 10 22 Z" fill="#047857" />
                  )}
                  {cell?.icon === 'mtn' && (
                    <>
                      <path d="M 17.5 5 L 28 24 L 7 24 Z" fill="#78350F" />
                      <path d="M 17.5 5 L 21 12 L 14 12 Z" fill="#FFFFFF" />
                    </>
                  )}
                  {cell?.icon === 'wave' && (
                    <path d="M 6 15 Q 12 10 17.5 15 T 29 15" fill="none" stroke="#1D4ED8" strokeWidth="2.2" strokeLinecap="round" />
                  )}
                  {cell?.icon === 'house' && (
                    <>
                      <rect x="11" y="13" width="13" height="10" fill="#DC2626" rx="1" />
                      <path d="M 9 14 L 17.5 6 L 26 14 Z" fill="#991B1B" />
                    </>
                  )}
                  {cell?.icon === 'farm' && (
                    <g stroke="#B45309" strokeWidth="1.8" strokeLinecap="round">
                      <line x1="11" y1="8" x2="11" y2="22" />
                      <line x1="17.5" y1="8" x2="17.5" y2="22" />
                      <line x1="24" y1="8" x2="24" y2="22" />
                    </g>
                  )}
                </g>
              );
            })
          )}
          {/* Surrounded mountain highlight */}
          <circle cx="87.5" cy="45" r="19" fill="none" stroke="#D97706" strokeWidth="2" strokeDasharray="3 2" />
        </g>

        <text x="106" y="190" textAnchor="middle" fill="#B45309" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>
          SURROUND ▲ MOUNTAIN = +1 GOLD COIN!
        </text>
      </g>

      {/* Right Top: Explore Shape Card */}
      <g transform="translate(262, 22)">
        <rect x="4" y="4" width="190" height="122" rx="14" fill={ink} opacity="0.13" />
        <rect x="0" y="0" width="190" height="122" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
        <rect x="0" y="0" width="190" height="28" rx="14" fill={primary} />
        <rect x="0" y="16" width="190" height="12" fill={primary} />
        <text x="14" y="18" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>EXPLORE CARD</text>
        <rect x="136" y="6" width="44" height="16" rx="8" fill="#FEF08A" />
        <text x="158" y="17" textAnchor="middle" fill="#78350F" fontSize="9" fontWeight="900" fontFamily={FONT_SANS}>⏱ +1</text>

        {/* L-shape forest polyomino */}
        <g transform="translate(26, 40)">
          {[
            [0, 0],
            [0, 26],
            [0, 52],
            [26, 52],
          ].map(([px, py], i) => (
            <rect
              key={i}
              x={px}
              y={py}
              width="24"
              height="24"
              rx="4"
              fill="#059669"
              stroke={ink}
              strokeWidth="1.8"
            />
          ))}
        </g>

        <text x="102" y="58" fill={ink} fontSize="11.5" fontWeight="800" fontFamily={FONT_SANS}>FOREST</text>
        <text x="102" y="75" fill="#475569" fontSize="10" fontWeight="600" fontFamily={FONT_SANS}>Rotate or flip</text>
        <text x="102" y="89" fill="#475569" fontSize="10" fontWeight="600" fontFamily={FONT_SANS}>freely on your</text>
        <text x="102" y="103" fill="#475569" fontSize="10" fontWeight="600" fontFamily={FONT_SANS}>own grid!</text>
      </g>

      {/* Right Bottom: 4 Seasons strip */}
      <g transform="translate(262, 158)">
        <rect x="0" y="0" width="190" height="60" rx="12" fill="#FFFFFF" stroke={primary} strokeOpacity="0.35" strokeWidth="1.8" />
        <text x="95" y="18" textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.5">
          4 SEASONS SCORE ROTATING GOALS
        </text>
        {[
          { label: 'SPR', goals: 'A+B', bg: '#DCFCE7', tx: '#166534' },
          { label: 'SUM', goals: 'B+C', bg: '#FEF3C7', tx: '#92400E' },
          { label: 'FAL', goals: 'C+D', bg: '#FFEDD5', tx: '#9A3412' },
          { label: 'WIN', goals: 'D+A', bg: '#DBEAFE', tx: '#1E40AF' },
        ].map((s, i) => (
          <g key={s.label} transform={`translate(${10 + i * 44}, 25)`}>
            <rect x="0" y="0" width="38" height="27" rx="7" fill={s.bg} />
            <text x="19" y="12" textAnchor="middle" fill={s.tx} fontSize="8.5" fontWeight="800" fontFamily={FONT_SANS}>{s.label}</text>
            <text x="19" y="23" textAnchor="middle" fill={ink} fontSize="9" fontWeight="900" fontFamily={FONT_SANS}>{s.goals}</text>
          </g>
        ))}
        <circle cx="182" cy="10" r="3" fill={secondary} />
        <circle cx="173" cy="10" r="3" fill={accent} />
      </g>
    </svg>
  );
};

/* 6. Catch Phrase — Buzzing hot-potato disc arcing between alternating teams */
const CatchPhraseIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Catch Phrase diagram showing a ticking hot-potato buzzer disc passing rapidly between Team A and Team B"
  >
    <TabletopMat idPrefix="cph" surface={surface} primary={primary} ink={ink} />

    {/* Passing motion arc */}
    <path
      d="M 106 122 Q 240 12 374 122"
      fill="none"
      stroke={primary}
      strokeWidth="3"
      strokeDasharray="7 5"
    />
    <path d="M 366 112 L 376 123 L 362 125" fill="none" stroke={primary} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

    {/* Left: Team A Player */}
    <g transform="translate(26, 76)">
      <rect x="3" y="4" width="110" height="114" rx="14" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="110" height="114" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2.4" />
      <rect x="14" y="10" width="82" height="22" rx="11" fill={primary} />
      <text x="55" y="25" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>TEAM A</text>
      <text x="55" y="54" textAnchor="middle" fill={ink} fontSize="11.5" fontWeight="800" fontFamily={FONT_SANS}>&ldquo;Cold treat</text>
      <text x="55" y="70" textAnchor="middle" fill={ink} fontSize="11.5" fontWeight="800" fontFamily={FONT_SANS}>in a cone!&rdquo;</text>
      <rect x="14" y="82" width="82" height="22" rx="8" fill="#ECFDF5" />
      <text x="55" y="96" textAnchor="middle" fill="#047857" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>GUESSED! →</text>
    </g>

    {/* Center: Iconic Hot-Potato Buzzer Disc */}
    <g transform="translate(240, 108)">
      {/* Soundwave arcs */}
      <path d="M -72 -18 Q -84 0 -72 18" fill="none" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
      <path d="M -82 -28 Q -98 0 -82 28" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
      <path d="M 72 -18 Q 84 0 72 18" fill="none" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
      <path d="M 82 -28 Q 98 0 82 28" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />

      {/* Disc body */}
      <circle cx="4" cy="6" r="60" fill={ink} opacity="0.18" />
      <circle cx="0" cy="0" r="60" fill={accent} stroke={ink} strokeWidth="2.6" />
      <circle cx="0" cy="0" r="49" fill="#FFFDF8" stroke={ink} strokeWidth="1.6" />
      {/* LCD window */}
      <rect x="-40" y="-22" width="80" height="30" rx="6" fill="#E2E8F0" stroke={ink} strokeWidth="1.8" />
      <text x="0" y="-3" textAnchor="middle" fill={ink} fontSize="11.5" fontWeight="900" fontFamily={FONT_SANS}>ICE CREAM</text>
      {/* NEXT button */}
      <rect x="-26" y="16" width="52" height="20" rx="10" fill={primary} />
      <text x="0" y="30" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="900" fontFamily={FONT_SANS}>NEXT ▸</text>
    </g>

    {/* Top tick callout */}
    <rect x="172" y="16" width="136" height="24" rx="12" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.8" />
    <text x="240" y="32" textAnchor="middle" fill="#991B1B" fontSize="10.5" fontWeight="900" fontFamily={FONT_SANS}>
      BEEP... BEEP... BEEP!
    </text>

    {/* Right: Team B Player */}
    <g transform="translate(344, 76)">
      <rect x="3" y="4" width="110" height="114" rx="14" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="110" height="114" rx="14" fill="#FFFFFF" stroke={secondary} strokeWidth="2.4" />
      <rect x="14" y="10" width="82" height="22" rx="11" fill={secondary} />
      <text x="55" y="25" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>TEAM B</text>
      <text x="55" y="54" textAnchor="middle" fill={ink} fontSize="11.5" fontWeight="800" fontFamily={FONT_SANS}>Pass left</text>
      <text x="55" y="70" textAnchor="middle" fill={ink} fontSize="11.5" fontWeight="800" fontFamily={FONT_SANS}>to rivals!</text>
      <rect x="12" y="82" width="86" height="22" rx="8" fill="#FEF2F2" />
      <text x="55" y="96" textAnchor="middle" fill="#B91C1C" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>CAUGHT = LOSE</text>
    </g>

    {/* Bottom rule strip */}
    <rect x="86" y="200" width="308" height="24" rx="12" fill="#FFFFFF" stroke={ink} strokeOpacity="0.2" strokeWidth="1.5" />
    <text x="240" y="216" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="800" fontFamily={FONT_SANS}>
      Sit alternating A · B · A · B — First team to 7 pts wins!
    </text>
  </svg>
);

/* 7. The Chameleon — 4x4 topic grid with highlighted coordinate + sneaky chameleon eye & clue boards */
const ChameleonIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => {
  const grid = [
    ['LION', 'BEAR', 'WOLF', 'FOX'],
    ['SHARK', 'WHALE', 'FROG', 'CRAB'],
    ['EAGLE', 'TIGER', 'OWL', 'SWAN'],
    ['ZEBRA', 'PANDA', 'KOALA', 'DEER'],
  ];
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="The Chameleon diagram showing a 4 by 4 animal topic grid with secret word TIGER highlighted at B3, detective clues, and a sneaky Chameleon bluffing"
    >
      <TabletopMat idPrefix="chm" surface={surface} primary={primary} ink={ink} />

      {/* Left: 4x4 Topic Grid */}
      <g transform="translate(22, 22)">
        <rect x="4" y="4" width="224" height="196" rx="14" fill={ink} opacity="0.14" />
        <rect x="0" y="0" width="224" height="196" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
        <rect x="0" y="0" width="224" height="30" rx="14" fill={primary} />
        <rect x="0" y="18" width="224" height="12" fill={primary} />
        <text x="112" y="20" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.8">
          4×4 TOPIC GRID · ANIMALS
        </text>

        {/* Column headers */}
        {['A', 'B', 'C', 'D'].map((col, idx) => (
          <text key={col} x={42 + idx * 48} y="44" textAnchor="middle" fill={primary} fontSize="9.5" fontWeight="900" fontFamily={FONT_SANS}>
            {col}
          </text>
        ))}

        {/* Grid rows */}
        {grid.map((row, r) => (
          <g key={r} transform={`translate(18, ${50 + r * 34})`}>
            <text x="-7" y="21" textAnchor="middle" fill={primary} fontSize="9.5" fontWeight="900" fontFamily={FONT_SANS}>
              {r + 1}
            </text>
            {row.map((word, c) => {
              const isSecret = r === 2 && c === 1; // B3 = TIGER
              return (
                <g key={word} transform={`translate(${c * 48}, 0)`}>
                  <rect
                    x="1"
                    y="1"
                    width="45"
                    height="30"
                    rx="6"
                    fill={isSecret ? '#FEF08A' : '#FAF7F2'}
                    stroke={isSecret ? '#B45309' : '#D8D0C2'}
                    strokeWidth={isSecret ? '2.2' : '1.1'}
                  />
                  <text
                    x="23.5"
                    y="20"
                    textAnchor="middle"
                    fill={ink}
                    fontSize="8.8"
                    fontWeight={isSecret ? '900' : '700'}
                    fontFamily={FONT_SANS}
                  >
                    {word}
                  </text>
                </g>
              );
            })}
          </g>
        ))}
      </g>

      {/* Right: 3 Player Clues + Sneaky Chameleon */}
      <g transform="translate(264, 24)">
        <text x="0" y="14" fill={primary} fontSize="10" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.6">
          1-WORD CLUES (SECRET = B3 TIGER)
        </text>

        {/* Detective 1 */}
        <g transform="translate(0, 24)">
          <rect x="0" y="0" width="192" height="36" rx="10" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          <rect x="8" y="8" width="66" height="20" rx="6" fill="#ECFDF5" />
          <text x="41" y="21" textAnchor="middle" fill="#047857" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>DETECTIVE</text>
          <text x="86" y="23" fill={ink} fontSize="13.5" fontWeight="800" fontFamily={FONT_SANS}>&ldquo;STRIPES&rdquo;</text>
        </g>

        {/* Detective 2 */}
        <g transform="translate(0, 68)">
          <rect x="0" y="0" width="192" height="36" rx="10" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          <rect x="8" y="8" width="66" height="20" rx="6" fill="#ECFDF5" />
          <text x="41" y="21" textAnchor="middle" fill="#047857" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>DETECTIVE</text>
          <text x="86" y="23" fill={ink} fontSize="13.5" fontWeight="800" fontFamily={FONT_SANS}>&ldquo;JUNGLE&rdquo;</text>
        </g>

        {/* Chameleon Bluff! */}
        <g transform="translate(0, 114)">
          <rect x="3" y="3" width="192" height="74" rx="12" fill={ink} opacity="0.12" />
          <rect x="0" y="0" width="192" height="74" rx="12" fill="#FFF1F2" stroke="#BE123C" strokeWidth="2.2" />
          <rect x="10" y="10" width="84" height="20" rx="10" fill="#BE123C" />
          <text x="52" y="23" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>CHAMELEON</text>
          <text x="104" y="25" fill={ink} fontSize="13.5" fontWeight="900" fontFamily={FONT_SANS}>&ldquo;PAWS...?&rdquo;</text>
          {/* Cute stylized chameleon eye & curling tail */}
          <circle cx="32" cy="50" r="13" fill={secondary} stroke={ink} strokeWidth="2" />
          <circle cx="32" cy="50" r="7" fill="#FFFFFF" stroke={ink} strokeWidth="1.5" />
          <circle cx="34" cy="49" r="3.5" fill={ink} />
          <text x="54" y="48" fill="#9F1239" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>
            Blend in! If caught,
          </text>
          <text x="54" y="62" fill="#9F1239" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>
            1 guess at B3 to escape!
          </text>
          <circle cx="178" cy="56" r="4" fill={accent} />
        </g>
      </g>
    </svg>
  );
};

/* 8. Codenames — 5x5 agent color grid + Spymaster clue whiteboard + Trapdoor warning */
const CodenamesIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => {
  const tileTypes = [
    ['R', 'N', 'B', 'R', 'N'],
    ['B', 'R', 'N', 'B', 'R'],
    ['N', 'B', 'X', 'R', 'B'],
    ['R', 'N', 'B', 'N', 'R'],
    ['B', 'R', 'N', 'B', 'R'],
  ];
  const colorMap: Record<string, { fill: string; stroke: string }> = {
    R: { fill: '#DC2626', stroke: '#991B1B' },
    B: { fill: '#2563EB', stroke: '#1E40AF' },
    N: { fill: '#F5EFE6', stroke: '#C7BCA9' },
    X: { fill: '#1F2430', stroke: '#000000' },
  };
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-auto block"
      role="img"
      aria-label="Codenames diagram showing a 5 by 5 grid of red, blue, neutral, and one black Trapdoor card paired with a Spymaster clue board reading OCEAN 3"
    >
      <TabletopMat idPrefix="cdn" surface={surface} primary={primary} ink={ink} />

      {/* Left: 5x5 Agent Grid */}
      <g transform="translate(24, 22)">
        <rect x="4" y="5" width="218" height="196" rx="14" fill={ink} opacity="0.14" />
        <rect x="0" y="0" width="218" height="196" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
        <text x="109" y="20" textAnchor="middle" fill={ink} fontSize="10" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.7">
          5×5 SPYMASTER KEY GRID
        </text>
        <g transform="translate(14, 30)">
          {tileTypes.map((row, r) =>
            row.map((t, c) => {
              const style = colorMap[t];
              return (
                <g key={`${r}-${c}`} transform={`translate(${c * 38}, ${r * 31})`}>
                  <rect
                    x="0"
                    y="0"
                    width="34"
                    height="27"
                    rx="6"
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth="1.6"
                  />
                  {t === 'X' ? (
                    <text x="17" y="18" textAnchor="middle" fill="#FEF08A" fontSize="13" fontWeight="900" fontFamily={FONT_SANS}>
                      ✕
                    </text>
                  ) : (
                    <rect
                      x="7"
                      y="11"
                      width="20"
                      height="5"
                      rx="2.5"
                      fill={t === 'N' ? '#94A3B8' : '#FFFFFF'}
                      opacity={t === 'N' ? '0.6' : '0.8'}
                    />
                  )}
                </g>
              );
            })
          )}
        </g>
      </g>

      {/* Right Top: Spymaster Clue Whiteboard */}
      <g transform="translate(260, 24)">
        <rect x="4" y="4" width="194" height="92" rx="14" fill={ink} opacity="0.13" />
        <rect x="0" y="0" width="194" height="92" rx="14" fill="#FFFFFF" stroke={primary} strokeWidth="2.4" />
        <rect x="0" y="0" width="194" height="26" rx="14" fill={primary} />
        <rect x="0" y="14" width="194" height="12" fill={primary} />
        <text x="97" y="17" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.7">
          SPYMASTER CLUE (1 WORD + #)
        </text>
        <text x="97" y="61" textAnchor="middle" fill={ink} fontSize="22" fontWeight="900" fontFamily={FONT_SANS}>
          OCEAN — 3
        </text>
        <text x="97" y="81" textAnchor="middle" fill="#475569" fontSize="9.5" fontWeight="700" fontFamily={FONT_SANS}>
          Team gets up to 3 + 1 guesses!
        </text>
      </g>

      {/* Right Bottom: Tile Legend */}
      <g transform="translate(260, 128)">
        <rect x="0" y="0" width="194" height="90" rx="14" fill="#FFFFFF" stroke={ink} strokeOpacity="0.22" strokeWidth="1.8" />
        {/* Red/Blue */}
        <rect x="14" y="14" width="18" height="14" rx="4" fill="#DC2626" />
        <rect x="36" y="14" width="18" height="14" rx="4" fill="#2563EB" />
        <text x="64" y="25" fill={ink} fontSize="11" fontWeight="800" fontFamily={FONT_SANS}>9 vs 8 Team Agents</text>
        {/* Neutral */}
        <rect x="14" y="38" width="40" height="14" rx="4" fill="#F5EFE6" stroke="#C7BCA9" strokeWidth="1.5" />
        <text x="64" y="49" fill={ink} fontSize="11" fontWeight="700" fontFamily={FONT_SANS}>Neutral → Turn Ends</text>
        {/* Trapdoor */}
        <rect x="14" y="62" width="40" height="16" rx="4" fill="#1F2430" />
        <text x="34" y="74" textAnchor="middle" fill="#FEF08A" fontSize="11" fontWeight="900" fontFamily={FONT_SANS}>✕</text>
        <text x="64" y="74" fill="#991B1B" fontSize="10.5" fontWeight="900" fontFamily={FONT_SANS}>TRAPDOOR = LOSS!</text>
        <circle cx="182" cy="14" r="3" fill={secondary} />
        <circle cx="182" cy="24" r="3" fill={accent} />
      </g>
    </svg>
  );
};

/* 9. Cranium — 4 playful clay-free category badges orbiting Cranium Central */
const CraniumIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Cranium diagram showing four clay-free challenge decks: Sketching, Trivia, Wordplay, and Acting orbiting Cranium Central with a 60 second timer"
  >
    <TabletopMat idPrefix="crn" surface={surface} primary={primary} ink={ink} />

    {/* Orbit ellipse connecting the 4 decks */}
    <ellipse
      cx="240"
      cy="120"
      rx="164"
      ry="76"
      fill="none"
      stroke={primary}
      strokeOpacity="0.32"
      strokeWidth="3"
      strokeDasharray="8 6"
    />

    {/* Center Hub: Cranium Central */}
    <g transform="translate(240, 120)">
      <circle cx="3" cy="4" r="46" fill={ink} opacity="0.16" />
      <circle cx="0" cy="0" r="46" fill={primary} stroke={ink} strokeWidth="2.4" />
      <circle cx="0" cy="0" r="38" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 3" />
      <text x="0" y="-10" textAnchor="middle" fill="#FEF08A" fontSize="14" fontWeight="900" fontFamily={FONT_SANS}>★</text>
      <text x="0" y="6" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="900" fontFamily={FONT_SANS}>CRANIUM</text>
      <text x="0" y="19" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="900" fontFamily={FONT_SANS}>CENTRAL</text>
      <rect x="-26" y="25" width="52" height="16" rx="8" fill="#FEF08A" />
      <text x="0" y="36" textAnchor="middle" fill="#78350F" fontSize="8.5" fontWeight="900" fontFamily={FONT_SANS}>60s RACE</text>
    </g>

    {/* Top-Left: Creative Cat (Blue Sketch) */}
    <g transform="translate(24, 24)">
      <rect x="3" y="4" width="154" height="76" rx="14" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="154" height="76" rx="14" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="2.2" />
      <rect x="10" y="10" width="36" height="36" rx="10" fill="#1D4ED8" />
      {/* Pencil doodle */}
      <path d="M 20 36 L 34 22 L 38 26 L 24 40 L 18 40 Z" fill="#FFFFFF" />
      <text x="56" y="25" fill="#1E3A8A" fontSize="11.5" fontWeight="900" fontFamily={FONT_SANS}>SKETCH IT</text>
      <text x="56" y="41" fill={ink} fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>Eyes-closed &amp;</text>
      <text x="56" y="55" fill={ink} fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>whiteboard art!</text>
    </g>

    {/* Top-Right: Data Head (Red Trivia) */}
    <g transform="translate(302, 24)">
      <rect x="3" y="4" width="154" height="76" rx="14" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="154" height="76" rx="14" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="2.2" />
      <rect x="10" y="10" width="36" height="36" rx="10" fill="#B91C1C" />
      <text x="28" y="35" textAnchor="middle" fill="#FFFFFF" fontSize="22" fontWeight="900" fontFamily={FONT_SANS}>?</text>
      <text x="56" y="25" fill="#991B1B" fontSize="11.5" fontWeight="900" fontFamily={FONT_SANS}>TRIVIA</text>
      <text x="56" y="41" fill={ink} fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>Fact or fiction</text>
      <text x="56" y="55" fill={ink} fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>&amp; brainiac Qs!</text>
    </g>

    {/* Bottom-Left: Word Worm (Yellow Spelling) */}
    <g transform="translate(24, 140)">
      <rect x="3" y="4" width="154" height="76" rx="14" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="154" height="76" rx="14" fill="#FFFBEB" stroke="#B45309" strokeWidth="2.2" />
      <rect x="10" y="10" width="36" height="36" rx="10" fill="#B45309" />
      <text x="28" y="33" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="900" fontFamily={FONT_SANS}>Z→A</text>
      <text x="56" y="25" fill="#92400E" fontSize="11.5" fontWeight="900" fontFamily={FONT_SANS}>WORDPLAY</text>
      <text x="56" y="41" fill={ink} fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>Spell backwards</text>
      <text x="56" y="55" fill={ink} fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>&amp; anagrams!</text>
    </g>

    {/* Bottom-Right: Star Performer (Green Hum/Act) */}
    <g transform="translate(302, 140)">
      <rect x="3" y="4" width="154" height="76" rx="14" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="154" height="76" rx="14" fill="#ECFDF5" stroke="#047857" strokeWidth="2.2" />
      <rect x="10" y="10" width="36" height="36" rx="10" fill="#047857" />
      <text x="28" y="35" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="900" fontFamily={FONT_SANS}>♪</text>
      <text x="56" y="25" fill="#065F46" fontSize="11.5" fontWeight="900" fontFamily={FONT_SANS}>HUM &amp; ACT</text>
      <text x="56" y="41" fill={ink} fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>Hum a tune &amp;</text>
      <text x="56" y="55" fill={ink} fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>charades!</text>
    </g>

    {/* Top Zero-Clay badge */}
    <rect x="182" y="16" width="116" height="22" rx="11" fill={secondary} />
    <text x="240" y="31" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>
      100% CLAY-FREE!
    </text>
    <circle cx="240" cy="216" r="4" fill={accent} />
  </svg>
);

/* 10. Cross Clues — Coordinate grid A-C x 1-3 with intersecting clue arrow ("VET" -> A1) */
const CrossCluesIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Cross Clues diagram showing a coordinate grid where column A BEAR and row 1 DOCTOR intersect at A1, linked by the single-word clue VET"
  >
    <TabletopMat idPrefix="ccl" surface={surface} primary={primary} ink={ink} />

    {/* Left: Coordinate Grid */}
    <g transform="translate(22, 22)">
      <rect x="4" y="4" width="270" height="196" rx="14" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="270" height="196" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />

      {/* Column headers */}
      {[
        { col: 'A', word: 'BEAR', active: true },
        { col: 'B', word: 'SPACE', active: false },
        { col: 'C', word: 'FIRE', active: false },
      ].map((h, i) => (
        <g key={h.col} transform={`translate(${76 + i * 62}, 12)`}>
          <rect
            x="0"
            y="0"
            width="56"
            height="34"
            rx="8"
            fill={h.active ? primary : '#F5EFE6'}
            stroke={h.active ? ink : '#D3C9B8'}
            strokeWidth="1.6"
          />
          <text x="28" y="13" textAnchor="middle" fill={h.active ? '#FEF08A' : primary} fontSize="9.5" fontWeight="900" fontFamily={FONT_SANS}>
            COL {h.col}
          </text>
          <text x="28" y="27" textAnchor="middle" fill={h.active ? '#FFFFFF' : ink} fontSize="10.5" fontWeight="800" fontFamily={FONT_SANS}>
            {h.word}
          </text>
        </g>
      ))}

      {/* Row headers & cells */}
      {[
        { row: '1', word: 'DOCTOR', active: true },
        { row: '2', word: 'SHIP', active: false },
        { row: '3', word: 'CAMP', active: false },
      ].map((r, rIdx) => (
        <g key={r.row} transform={`translate(10, ${54 + rIdx * 45})`}>
          <rect
            x="0"
            y="0"
            width="60"
            height="38"
            rx="8"
            fill={r.active ? secondary : '#F5EFE6'}
            stroke={r.active ? ink : '#D3C9B8'}
            strokeWidth="1.6"
          />
          <text x="30" y="14" textAnchor="middle" fill={r.active ? '#FEF08A' : secondary} fontSize="9" fontWeight="900" fontFamily={FONT_SANS}>
            ROW {r.row}
          </text>
          <text x="30" y="29" textAnchor="middle" fill={r.active ? '#FFFFFF' : ink} fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>
            {r.word}
          </text>

          {[0, 1, 2].map((cIdx) => {
            const isTarget = rIdx === 0 && cIdx === 0;
            const isSolved = rIdx === 1 && cIdx === 1;
            return (
              <g key={cIdx} transform={`translate(${66 + cIdx * 62}, 0)`}>
                <rect
                  x="0"
                  y="0"
                  width="56"
                  height="38"
                  rx="8"
                  fill={isTarget ? '#FEF08A' : isSolved ? '#ECFDF5' : '#FAF7F2'}
                  stroke={isTarget ? '#B45309' : isSolved ? '#047857' : '#D8D0C2'}
                  strokeWidth={isTarget ? '2.4' : '1.3'}
                />
                <text
                  x="28"
                  y="23"
                  textAnchor="middle"
                  fill={isTarget ? '#78350F' : isSolved ? '#047857' : '#94A3B8'}
                  fontSize="12"
                  fontWeight="900"
                  fontFamily={FONT_SANS}
                >
                  {isTarget ? 'A1 ★' : isSolved ? 'B2 ✓' : `${['A', 'B', 'C'][cIdx]}${rIdx + 1}`}
                </text>
              </g>
            );
          })}
        </g>
      ))}
    </g>

    {/* Right: Secret Coordinate + 1-Word Clue Card */}
    <g transform="translate(310, 30)">
      {/* Secret card */}
      <rect x="3" y="3" width="144" height="58" rx="12" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="144" height="58" rx="12" fill={primary} stroke={ink} strokeWidth="2" />
      <text x="72" y="18" textAnchor="middle" fill="#FEF08A" fontSize="9" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.7">
        YOUR SECRET CARD
      </text>
      <text x="72" y="44" textAnchor="middle" fill="#FFFFFF" fontSize="22" fontWeight="900" fontFamily={FONT_SANS}>
        A1
      </text>

      {/* Down arrow */}
      <path d="M 72 62 L 72 80" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M 66 75 L 72 82 L 78 75" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

      {/* 1-word clue bubble */}
      <g transform="translate(0, 86)">
        <rect x="3" y="4" width="144" height="94" rx="14" fill={ink} opacity="0.12" />
        <rect x="0" y="0" width="144" height="94" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
        <text x="72" y="20" textAnchor="middle" fill={secondary} fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>
          SAY 1 LINK WORD
        </text>
        <text x="72" y="50" textAnchor="middle" fill={ink} fontSize="24" fontWeight="900" fontFamily={FONT_SANS}>
          &ldquo;VET!&rdquo;
        </text>
        <rect x="16" y="62" width="112" height="22" rx="11" fill="#ECFDF5" stroke="#047857" strokeWidth="1.4" />
        <text x="72" y="76" textAnchor="middle" fill="#047857" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>
          BEAR + DOCTOR ✓
        </text>
      </g>
      <circle cx="136" cy="10" r="3" fill={accent} />
    </g>
  </svg>
);

/* 11. Decrypto — Retro cipher screen with 4 secret keywords + 3-digit code + Team vs Intercept */
const DecryptoIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Decrypto diagram showing a 4-keyword cipher screen, secret code 4-1-3, three spoken clues, and both your team decoding while rivals try to intercept"
  >
    <TabletopMat idPrefix="dcr" surface={surface} primary={primary} ink={ink} />

    {/* Left: Retro 4-Keyword Screen */}
    <g transform="translate(22, 22)">
      <rect x="4" y="5" width="174" height="196" rx="14" fill={ink} opacity="0.18" />
      <rect x="0" y="0" width="174" height="196" rx="14" fill="#1E293B" stroke={ink} strokeWidth="2.2" />
      <text x="87" y="21" textAnchor="middle" fill="#38BDF8" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.8">
        SECRET KEYWORD SCREEN
      </text>
      {[
        { n: '1', w: 'APPLE' },
        { n: '2', w: 'CLOUD' },
        { n: '3', w: 'TRAIN' },
        { n: '4', w: 'PIANO' },
      ].map((k, idx) => (
        <g key={k.n} transform={`translate(12, ${32 + idx * 38})`}>
          <rect x="0" y="0" width="150" height="31" rx="7" fill="#0F172A" stroke="#334155" strokeWidth="1.4" />
          <rect x="6" y="5" width="22" height="21" rx="5" fill={primary} />
          <text x="17" y="20" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="900" fontFamily={FONT_SANS}>{k.n}</text>
          <text x="40" y="20" fill="#F8FAFC" fontSize="13" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="1">{k.w}</text>
        </g>
      ))}
    </g>

    {/* Center: Secret Code Card + 3 Clues */}
    <g transform="translate(212, 24)">
      <rect x="3" y="3" width="124" height="46" rx="10" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="124" height="46" rx="10" fill={accent} stroke={ink} strokeWidth="2" />
      <text x="62" y="16" textAnchor="middle" fill="#FFFFFF" fontSize="8.8" fontWeight="800" fontFamily={FONT_SANS}>SECRET CODE</text>
      <text x="62" y="37" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="900" fontFamily={FONT_SANS} letterSpacing="2">4 · 1 · 3</text>

      {/* 3 Clues */}
      {[
        { clue: '"KEYS"', idx: '→ #4' },
        { clue: '"CIDER"', idx: '→ #1' },
        { clue: '"TRACK"', idx: '→ #3' },
      ].map((item, i) => (
        <g key={item.clue} transform={`translate(0, ${58 + i * 44})`}>
          <rect x="0" y="0" width="124" height="36" rx="9" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
          <text x="12" y="23" fill={ink} fontSize="12.5" fontWeight="900" fontFamily={FONT_SANS}>{item.clue}</text>
          <text x="112" y="22" textAnchor="end" fill={primary} fontSize="10.5" fontWeight="800" fontFamily={FONT_SANS}>{item.idx}</text>
        </g>
      ))}
    </g>

    {/* Right: Decode vs Intercept */}
    <g transform="translate(350, 28)">
      {/* Team Decode */}
      <rect x="3" y="3" width="108" height="84" rx="12" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="108" height="84" rx="12" fill="#ECFDF5" stroke="#047857" strokeWidth="2.2" />
      <rect x="10" y="10" width="88" height="20" rx="10" fill="#047857" />
      <text x="54" y="23" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>YOUR TEAM</text>
      <text x="54" y="48" textAnchor="middle" fill={ink} fontSize="12" fontWeight="900" fontFamily={FONT_SANS}>DECODE!</text>
      <text x="54" y="66" textAnchor="middle" fill="#065F46" fontSize="9.5" fontWeight="700" fontFamily={FONT_SANS}>Don&apos;t miss twice</text>

      {/* Rival Intercept */}
      <g transform="translate(0, 98)">
        <rect x="3" y="3" width="108" height="84" rx="12" fill={ink} opacity="0.12" />
        <rect x="0" y="0" width="108" height="84" rx="12" fill="#FFF1F2" stroke="#BE123C" strokeWidth="2.2" />
        <rect x="10" y="10" width="88" height="20" rx="10" fill="#BE123C" />
        <text x="54" y="23" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>RIVAL TEAM</text>
        <text x="54" y="48" textAnchor="middle" fill={ink} fontSize="12" fontWeight="900" fontFamily={FONT_SANS}>INTERCEPT!</text>
        <text x="54" y="66" textAnchor="middle" fill="#9F1239" fontSize="9.5" fontWeight="700" fontFamily={FONT_SANS}>2 intercepts = WIN</text>
      </g>
      <circle cx="96" cy="91" r="3" fill={secondary} />
    </g>
  </svg>
);

/* 12. Drawful — Goofy doodle whiteboard (cat on skateboard) + 3 fake/real title bubbles */
const DrawfulIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Drawful diagram showing a silly doodle of a cat on a skateboard on a whiteboard alongside three shuffled titles mixing fake bluffs with the real prompt"
  >
    <TabletopMat idPrefix="drw" surface={surface} primary={primary} ink={ink} />

    {/* Left: Tilted Artist Whiteboard with goofy cat-on-skateboard doodle */}
    <g transform="translate(28, 24) rotate(-3 98 92)">
      <rect x="5" y="6" width="196" height="184" rx="14" fill={ink} opacity="0.15" />
      <rect x="0" y="0" width="196" height="184" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.4" />
      <rect x="8" y="8" width="180" height="148" rx="8" fill="#FFFDF9" stroke="#E5DFD3" strokeWidth="1.2" />
      <rect x="14" y="14" width="90" height="18" rx="9" fill={primary} />
      <text x="59" y="26" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800" fontFamily={FONT_SANS}>60s DOODLE</text>

      {/* Goofy cat doodle in marker strokes */}
      <g transform="translate(46, 44)" stroke={primary} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Cat ears & head */}
        <path d="M 28 24 L 26 8 L 40 18 Q 52 14 64 18 L 78 8 L 76 24" />
        <ellipse cx="52" cy="36" rx="26" ry="20" fill="#FEF3C7" fillOpacity="0.6" />
        {/* Goofy eyes */}
        <circle cx="42" cy="34" r="3" fill={ink} stroke="none" />
        <circle cx="62" cy="32" r="4" fill={ink} stroke="none" />
        {/* Whiskers & smile */}
        <path d="M 46 44 Q 52 49 58 44" stroke={ink} strokeWidth="2.2" />
        <line x1="16" y1="36" x2="30" y2="38" stroke={ink} strokeWidth="1.8" />
        <line x1="74" y1="38" x2="88" y2="35" stroke={ink} strokeWidth="1.8" />
        {/* Body & legs */}
        <path d="M 38 56 L 34 80 M 66 56 L 70 80" stroke={secondary} strokeWidth="3.2" />
        {/* Skateboard */}
        <path d="M 14 82 Q 52 88 90 80" stroke={accent} strokeWidth="5" />
        <circle cx="30" cy="91" r="6" fill={ink} stroke="none" />
        <circle cx="74" cy="90" r="6" fill={ink} stroke="none" />
      </g>

      <text x="98" y="174" textAnchor="middle" fill="#64748B" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>
        NO LETTERS OR NUMBERS!
      </text>
    </g>

    {/* Right: 3 Title Cards */}
    <g transform="translate(248, 22)">
      <text x="0" y="14" fill={primary} fontSize="10" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.6">
        EVERYONE INVENTS A FAKE TITLE:
      </text>

      {/* Card A: Real Prompt */}
      <g transform="translate(0, 24)">
        <rect x="3" y="3" width="208" height="52" rx="12" fill={ink} opacity="0.12" />
        <rect x="0" y="0" width="208" height="52" rx="12" fill="#ECFDF5" stroke="#047857" strokeWidth="2.4" />
        <text x="14" y="22" fill={ink} fontSize="13.5" fontWeight="900" fontFamily={FONT_SANS}>&ldquo;SKATER CAT&rdquo;</text>
        <rect x="14" y="29" width="128" height="16" rx="8" fill="#047857" />
        <text x="78" y="40" textAnchor="middle" fill="#FFFFFF" fontSize="8.8" fontWeight="800" fontFamily={FONT_SANS}>REAL PROMPT · +1,000</text>
      </g>

      {/* Card B: Fake Title */}
      <g transform="translate(0, 86)">
        <rect x="3" y="3" width="208" height="50" rx="12" fill={ink} opacity="0.1" />
        <rect x="0" y="0" width="208" height="50" rx="12" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
        <text x="14" y="21" fill={ink} fontSize="13" fontWeight="800" fontFamily={FONT_SANS}>&ldquo;FELINE HAWK&rdquo;</text>
        <rect x="14" y="28" width="122" height="16" rx="8" fill="#FFFBEB" stroke="#B45309" strokeWidth="1.2" />
        <text x="75" y="39" textAnchor="middle" fill="#92400E" fontSize="8.8" fontWeight="800" fontFamily={FONT_SANS}>BLUFF · +500 / FOOL</text>
      </g>

      {/* Card C: Fake Title */}
      <g transform="translate(0, 146)">
        <rect x="3" y="3" width="208" height="50" rx="12" fill={ink} opacity="0.1" />
        <rect x="0" y="0" width="208" height="50" rx="12" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
        <text x="14" y="21" fill={ink} fontSize="13" fontWeight="800" fontFamily={FONT_SANS}>&ldquo;MONDAY MOOD&rdquo;</text>
        <rect x="14" y="28" width="122" height="16" rx="8" fill="#FFFBEB" stroke="#B45309" strokeWidth="1.2" />
        <text x="75" y="39" textAnchor="middle" fill="#92400E" fontSize="8.8" fontWeight="800" fontFamily={FONT_SANS}>BLUFF · +500 / FOOL</text>
      </g>
    </g>
  </svg>
);

/* 13. A Fake Artist Goes to New York — Shared canvas with colored strokes + one suspicious "?" stroke */
const FakeArtistIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="A Fake Artist Goes to New York diagram showing a shared whiteboard where three artists draw a pizza slice in different marker colors while one Fake Artist adds a suspicious squiggle"
  >
    <TabletopMat idPrefix="far" surface={surface} primary={primary} ink={ink} />

    {/* Top topic + secret bar */}
    <rect x="24" y="18" width="192" height="26" rx="13" fill={primary} />
    <text x="120" y="35" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>
      TOPIC: FOOD · SECRET: PIZZA
    </text>
    <rect x="230" y="18" width="226" height="26" rx="13" fill="#FFF1F2" stroke="#BE123C" strokeWidth="1.6" />
    <text x="343" y="35" textAnchor="middle" fill="#9F1239" fontSize="10" fontWeight="800" fontFamily={FONT_SANS}>
      1 STROKE PER TURN · 2 ROUNDS!
    </text>

    {/* Center Shared Whiteboard Canvas */}
    <g transform="translate(88, 56)">
      <rect x="5" y="6" width="304" height="132" rx="14" fill={ink} opacity="0.15" />
      <rect x="0" y="0" width="304" height="132" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.4" />

      {/* Stroke 1 (Cobalt): Pizza triangle outline */}
      <path
        d="M 78 106 L 146 24 L 210 106 Z"
        fill="#FEF3C7"
        fillOpacity="0.45"
        stroke="#2563EB"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Stroke 2 (Amber): Crust arc */}
      <path
        d="M 74 106 Q 144 122 214 106"
        fill="none"
        stroke="#D97706"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Stroke 3 (Emerald): Pepperoni circles */}
      <circle cx="132" cy="72" r="9" fill="none" stroke="#059669" strokeWidth="4" />
      <circle cx="164" cy="84" r="9" fill="none" stroke="#059669" strokeWidth="4" />
      <circle cx="146" cy="48" r="7" fill="none" stroke="#059669" strokeWidth="4" />

      {/* Stroke 4 (Coral - FAKE ARTIST!): weird unrelated zigzag off to the right! */}
      <path
        d="M 224 44 Q 246 22 256 54 T 282 40"
        fill="none"
        stroke="#E11D48"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="266" cy="78" r="14" fill="#FFF1F2" stroke="#E11D48" strokeWidth="2" strokeDasharray="3 2" />
      <text x="266" y="84" textAnchor="middle" fill="#BE123C" fontSize="16" fontWeight="900" fontFamily={FONT_SANS}>?</text>
    </g>

    {/* Bottom 4 Color Marker Pills */}
    {[
      { x: 26, color: '#2563EB', label: 'BLUE: CRUST', fake: false },
      { x: 138, color: '#D97706', label: 'GOLD: EDGE', fake: false },
      { x: 250, color: '#059669', label: 'GREEN: TOPPING', fake: false },
      { x: 362, color: '#E11D48', label: 'FAKE ARTIST?!', fake: true },
    ].map((m) => (
      <g key={m.label} transform={`translate(${m.x}, 200)`}>
        <rect
          x="0"
          y="0"
          width="102"
          height="24"
          rx="12"
          fill={m.fake ? '#BE123C' : '#FFFFFF'}
          stroke={m.color}
          strokeWidth="2"
        />
        <circle cx="12" cy="12" r="5" fill={m.fake ? '#FEF08A' : m.color} />
        <text
          x="58"
          y="16"
          textAnchor="middle"
          fill={m.fake ? '#FFFFFF' : ink}
          fontSize="8.8"
          fontWeight="800"
          fontFamily={FONT_SANS}
        >
          {m.label}
        </text>
      </g>
    ))}
    <circle cx="460" cy="74" r="3" fill={secondary} />
    <circle cx="460" cy="86" r="3" fill={accent} />
  </svg>
);

/* 14. Fishbowl — Glass fishbowl brimming with clue slips + 3 escalating round banners */
const FishbowlIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Fishbowl diagram showing a glass bowl full of clue slips reused across Round 1 Describe It, Round 2 Charades, and Round 3 One Word Only"
  >
    <TabletopMat idPrefix="fsh" surface={surface} primary={primary} ink={ink} />

    {/* Left: Charming Glass Fishbowl overflowing with colorful clue slips */}
    <g transform="translate(26, 26)">
      {/* Shadow */}
      <ellipse cx="92" cy="186" rx="64" ry="10" fill={ink} opacity="0.14" />
      {/* Bowl body */}
      <path
        d="M 46 36 C 10 64 10 156 54 182 L 130 182 C 174 156 174 64 138 36 Z"
        fill="#E0F2FE"
        fillOpacity="0.72"
        stroke={ink}
        strokeWidth="2.4"
      />
      {/* Water shine */}
      <path d="M 32 96 Q 92 108 152 96" fill="none" stroke="#0284C7" strokeOpacity="0.35" strokeWidth="2" />
      {/* Colorful folded clue slips inside & spilling out */}
      <rect x="44" y="108" width="44" height="24" rx="5" fill="#FEF08A" stroke={ink} strokeWidth="1.6" transform="rotate(-14 66 120)" />
      <rect x="92" y="114" width="46" height="24" rx="5" fill="#FECDD3" stroke={ink} strokeWidth="1.6" transform="rotate(11 115 126)" />
      <rect x="64" y="138" width="50" height="24" rx="5" fill="#BBF7D0" stroke={ink} strokeWidth="1.6" transform="rotate(-5 89 150)" />
      <rect x="52" y="72" width="46" height="24" rx="5" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" transform="rotate(9 75 84)" />
      <rect x="96" y="64" width="44" height="24" rx="5" fill="#DDD6FE" stroke={ink} strokeWidth="1.6" transform="rotate(-18 118 76)" />
      {/* Slip sticking out top */}
      <g transform="translate(72, 8) rotate(8 26 16)">
        <rect x="0" y="0" width="56" height="30" rx="6" fill="#FFFFFF" stroke={primary} strokeWidth="2" />
        <text x="28" y="19" textAnchor="middle" fill={ink} fontSize="10" fontWeight="900" fontFamily={FONT_SANS}>PENGUIN</text>
      </g>
      {/* Bowl rim */}
      <ellipse cx="92" cy="36" rx="48" ry="11" fill="#BAE6FD" fillOpacity="0.55" stroke={ink} strokeWidth="2.4" />
      {/* Gloss reflection */}
      <path d="M 34 78 Q 26 116 40 152" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
    </g>

    {/* Right: 3 Escalating Rounds using the SAME bowl */}
    <g transform="translate(226, 20)">
      <rect x="0" y="0" width="230" height="24" rx="12" fill={primary} />
      <text x="115" y="16" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.7">
        SAME BOWL · 3 ESCALATING ROUNDS!
      </text>

      {/* Round 1 */}
      <g transform="translate(0, 34)">
        <rect x="3" y="3" width="230" height="48" rx="12" fill={ink} opacity="0.1" />
        <rect x="0" y="0" width="230" height="48" rx="12" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.2" />
        <circle cx="26" cy="24" r="15" fill="#0284C7" />
        <text x="26" y="29" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="900" fontFamily={FONT_SANS}>1</text>
        <text x="52" y="21" fill={ink} fontSize="13" fontWeight="900" fontFamily={FONT_SANS}>DESCRIBE IT</text>
        <text x="52" y="37" fill="#475569" fontSize="10" fontWeight="600" fontFamily={FONT_SANS}>Talk freely! No saying the word.</text>
      </g>

      {/* Round 2 */}
      <g transform="translate(0, 92)">
        <rect x="3" y="3" width="230" height="48" rx="12" fill={ink} opacity="0.1" />
        <rect x="0" y="0" width="230" height="48" rx="12" fill="#FFFFFF" stroke={secondary} strokeWidth="2.2" />
        <circle cx="26" cy="24" r="15" fill={secondary} />
        <text x="26" y="29" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="900" fontFamily={FONT_SANS}>2</text>
        <text x="52" y="21" fill={ink} fontSize="13" fontWeight="900" fontFamily={FONT_SANS}>CHARADES</text>
        <text x="52" y="37" fill="#475569" fontSize="10" fontWeight="600" fontFamily={FONT_SANS}>Refill bowl! Act silently—zero words.</text>
      </g>

      {/* Round 3 */}
      <g transform="translate(0, 150)">
        <rect x="3" y="3" width="230" height="48" rx="12" fill={ink} opacity="0.1" />
        <rect x="0" y="0" width="230" height="48" rx="12" fill="#FFFBEB" stroke={accent} strokeWidth="2.2" />
        <circle cx="26" cy="24" r="15" fill={accent} />
        <text x="26" y="29" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="900" fontFamily={FONT_SANS}>3</text>
        <text x="52" y="21" fill={ink} fontSize="13" fontWeight="900" fontFamily={FONT_SANS}>ONE WORD ONLY!</text>
        <text x="52" y="37" fill="#78350F" fontSize="9.5" fontWeight="700" fontFamily={FONT_SANS}>Strictly 1 word—use inside jokes!</text>
      </g>
    </g>
  </svg>
);

/* 15. Herd Mentality — Happy cow majority cluster + lonely Pink Cow penalty */
const HerdMentalityIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Herd Mentality diagram showing three players matching PEPPERONI to win one cow each while one lone player writing ANCHOVY gets the Pink Cow penalty"
  >
    <TabletopMat idPrefix="hrd" surface={surface} primary={primary} ink={ink} />

    {/* Top Prompt */}
    <g transform="translate(106, 16)">
      <rect x="3" y="3" width="268" height="34" rx="17" fill={ink} opacity="0.12" />
      <rect x="0" y="0" width="268" height="34" rx="17" fill={primary} stroke={ink} strokeWidth="2" />
      <text x="134" y="22" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="900" fontFamily={FONT_SANS}>
        &ldquo;BEST PIZZA TOPPING?&rdquo;
      </text>
    </g>

    {/* Left: Happy Herd Pasture Cluster */}
    <g transform="translate(24, 64)">
      <rect x="0" y="0" width="276" height="154" rx="18" fill="#ECFDF5" stroke="#047857" strokeWidth="2.2" />
      <rect x="14" y="10" width="160" height="22" rx="11" fill="#047857" />
      <text x="94" y="25" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" fontFamily={FONT_SANS}>
        THE HERD · +1 COW EACH!
      </text>

      {/* 3 Matching Mini Whiteboards */}
      {[
        { x: 14, y: 44, rot: -3 },
        { x: 96, y: 40, rot: 2 },
        { x: 178, y: 45, rot: -2 },
      ].map((b, i) => (
        <g key={i} transform={`translate(${b.x}, ${b.y}) rotate(${b.rot} 42 44)`}>
          <rect x="3" y="4" width="84" height="88" rx="10" fill={ink} opacity="0.12" />
          <rect x="0" y="0" width="84" height="88" rx="10" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          {/* Cute cow spots */}
          <ellipse cx="16" cy="14" rx="8" ry="5" fill={ink} opacity="0.15" />
          <ellipse cx="68" cy="74" rx="9" ry="5" fill={ink} opacity="0.15" />
          <text x="42" y="47" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="900" fontFamily={FONT_SANS}>PEPPERONI</text>
          <rect x="14" y="60" width="56" height="18" rx="9" fill="#DCFCE7" />
          <text x="42" y="73" textAnchor="middle" fill="#166534" fontSize="9" fontWeight="800" fontFamily={FONT_SANS}>+1 COW</text>
        </g>
      ))}
    </g>

    {/* Right: Lonely Pink Cow Penalty Box */}
    <g transform="translate(314, 64)">
      <rect x="0" y="0" width="142" height="154" rx="18" fill="#FDF2F8" stroke="#DB2777" strokeWidth="2.4" strokeDasharray="6 4" />
      <rect x="14" y="10" width="114" height="22" rx="11" fill="#BE185D" />
      <text x="71" y="25" textAnchor="middle" fill="#FFFFFF" fontSize="9.2" fontWeight="800" fontFamily={FONT_SANS}>
        LONE ODDBALL!
      </text>

      {/* Cute stylized Pink Cow head */}
      <g transform="translate(71, 66)">
        {/* Ears */}
        <ellipse cx="-24" cy="-6" rx="9" ry="5" fill="#F472B6" stroke={ink} strokeWidth="1.8" transform="rotate(-20 -24 -6)" />
        <ellipse cx="24" cy="-6" rx="9" ry="5" fill="#F472B6" stroke={ink} strokeWidth="1.8" transform="rotate(20 24 -6)" />
        {/* Head */}
        <rect x="-20" y="-16" width="40" height="34" rx="14" fill="#F9A8D4" stroke={ink} strokeWidth="2" />
        {/* Snout */}
        <ellipse cx="0" cy="11" rx="16" ry="9" fill="#FBCFE8" stroke={ink} strokeWidth="1.6" />
        <circle cx="-6" cy="11" r="2.2" fill={ink} />
        <circle cx="6" cy="11" r="2.2" fill={ink} />
        {/* Eyes */}
        <circle cx="-8" cy="-4" r="2.6" fill={ink} />
        <circle cx="8" cy="-4" r="2.6" fill={ink} />
      </g>

      <rect x="16" y="96" width="110" height="24" rx="7" fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
      <text x="71" y="112" textAnchor="middle" fill={ink} fontSize="11.5" fontWeight="900" fontFamily={FONT_SANS}>&ldquo;ANCHOVY&rdquo;</text>
      <text x="71" y="138" textAnchor="middle" fill="#9D174D" fontSize="9.2" fontWeight="800" fontFamily={FONT_SANS}>
        Can&apos;t win with Pink Cow!
      </text>
    </g>
    <circle cx="448" cy="24" r="3.5" fill={secondary} />
    <circle cx="436" cy="24" r="3.5" fill={accent} />
  </svg>
);

/* 16. Invisible Ink — Sun vs Star shared Clue Board writing 1 letter at a time + FREEZE! stamp */
const InvisibleInkIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Invisible Ink diagram showing the shared Clue Board where Sun Team's Scribe answers their secret question one letter at a time until teammates shout Freeze to hide extra letters"
  >
    <TabletopMat idPrefix="ink" surface={surface} primary={primary} ink={ink} />

    {/* Top VS Header */}
    <g transform="translate(24, 18)">
      <rect x="0" y="0" width="114" height="28" rx="14" fill="#B45309" />
      <text x="57" y="18" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="900" fontFamily={FONT_SANS}>☀ SUN TEAM</text>

      <rect x="148" y="0" width="136" height="28" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
      <text x="216" y="18" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="900" fontFamily={FONT_SANS}>SECRET OBJECT: ?</text>

      <rect x="318" y="0" width="114" height="28" rx="14" fill={primary} />
      <text x="375" y="18" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="900" fontFamily={FONT_SANS}>★ STAR TEAM</text>
    </g>

    {/* Center Shared Clue Board */}
    <g transform="translate(36, 62)">
      <rect x="4" y="5" width="408" height="114" rx="14" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="408" height="114" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
      <text x="16" y="23" fill={primary} fontSize="9.2" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.4">
        CLUE BOARD · 1 LETTER/TURN
      </text>
      <rect x="176" y="9" width="218" height="21" rx="10.5" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.4" />
      <text x="285" y="23" textAnchor="middle" fill="#92400E" fontSize="8.4" fontWeight="900" fontFamily={FONT_SANS}>
        SECRET Q (SUN ONLY): &ldquo;WHAT COLOR?&rdquo;
      </text>

      {/* Letter boxes Y E L L [ ] [ ] */}
      {[
        { ch: 'Y', filled: true },
        { ch: 'E', filled: true },
        { ch: 'L', filled: true },
        { ch: 'L', filled: true },
        { ch: '', filled: false },
        { ch: '', filled: false },
      ].map((slot, i) => (
        <g key={i} transform={`translate(${18 + i * 44}, 38)`}>
          <rect
            x="0"
            y="0"
            width="38"
            height="44"
            rx="8"
            fill={slot.filled ? '#FEF3C7' : '#F8FAFC'}
            stroke={slot.filled ? '#B45309' : '#CBD5E1'}
            strokeWidth={slot.filled ? '2.2' : '1.8'}
            strokeDasharray={slot.filled ? undefined : '4 3'}
          />
          {slot.filled && (
            <text x="19" y="30" textAnchor="middle" fill={ink} fontSize="22" fontWeight="900" fontFamily={FONT_SANS}>
              {slot.ch}
            </text>
          )}
        </g>
      ))}

      {/* Bold slanted FREEZE! stamp slamming down over remaining blanks */}
      <g transform="translate(274, 34) rotate(-8 58 28)">
        <rect x="2" y="3" width="118" height="54" rx="10" fill={ink} opacity="0.16" />
        <rect x="0" y="0" width="118" height="54" rx="10" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="3" />
        <rect x="5" y="5" width="108" height="44" rx="7" fill="none" stroke="#1D4ED8" strokeWidth="1.2" strokeDasharray="3 2" />
        <text x="59" y="28" textAnchor="middle" fill="#1D4ED8" fontSize="18" fontWeight="900" fontFamily={FONT_SANS} letterSpacing="1">
          FREEZE!
        </text>
        <text x="59" y="42" textAnchor="middle" fill="#1E40AF" fontSize="8.2" fontWeight="800" fontFamily={FONT_SANS}>
          HIDE THE REST!
        </text>
      </g>

      <text x="18" y="102" fill="#475569" fontSize="10" fontWeight="700" fontFamily={FONT_SANS}>
        Yell &ldquo;Freeze!&rdquo; early to hide the rest of the clue from rival Detectives!
      </text>
    </g>

    {/* Bottom win bar */}
    <rect x="64" y="192" width="352" height="28" rx="14" fill="#FFFFFF" stroke={primary} strokeOpacity="0.35" strokeWidth="1.8" />
    <text x="240" y="210" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="800" fontFamily={FONT_SANS}>
      First team to spell the exact Secret Object + period (.) wins!
    </text>
    <circle cx="80" cy="206" r="4" fill={secondary} />
    <circle cx="400" cy="206" r="4" fill={accent} />
  </svg>
);

/* 17. Just One — 4 clue whiteboards with 2 matching crossed out in red + 2 unique surviving */
const JustOneIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Just One diagram showing mystery word VOLCANO, four clue whiteboards where two matching LAVA clues cancel out in red, leaving POMPEII and ERUPT for the guesser"
  >
    <TabletopMat idPrefix="jon" surface={surface} primary={primary} ink={ink} />

    {/* Top Mystery Word Card */}
    <g transform="translate(116, 16)">
      <rect x="3" y="3" width="248" height="44" rx="12" fill={ink} opacity="0.14" />
      <rect x="0" y="0" width="248" height="44" rx="12" fill={primary} stroke={ink} strokeWidth="2.2" />
      <text x="124" y="15" textAnchor="middle" fill="#FEF08A" fontSize="8.8" fontWeight="800" fontFamily={FONT_SANS} letterSpacing="0.8">
        MYSTERY WORD (GUESSER EYES CLOSED)
      </text>
      <text x="124" y="35" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="900" fontFamily={FONT_SANS} letterSpacing="1.2">
        VOLCANO
      </text>
    </g>

    {/* 4 Clue Whiteboards */}
    {[
      { x: 24, word: 'LAVA', dup: true, rot: -3 },
      { x: 136, word: 'LAVA', dup: true, rot: 2 },
      { x: 248, word: 'POMPEII', dup: false, rot: -2 },
      { x: 360, word: 'ERUPT', dup: false, rot: 3 },
    ].map((b, i) => (
      <g key={i} transform={`translate(${b.x}, 76) rotate(${b.rot} 48 54)`}>
        <rect x="4" y="5" width="96" height="106" rx="12" fill={ink} opacity="0.13" />
        <rect
          x="0"
          y="0"
          width="96"
          height="106"
          rx="12"
          fill={b.dup ? '#FFF1F2' : '#FFFFFF'}
          stroke={b.dup ? '#E11D48' : '#047857'}
          strokeWidth="2.5"
        />
        <rect x="8" y="8" width="80" height="66" rx="7" fill={b.dup ? '#FFE4E6' : '#ECFDF5'} />
        <text
          x="48"
          y="47"
          textAnchor="middle"
          fill={b.dup ? '#9F1239' : ink}
          fontSize={b.word.length > 6 ? '14' : '16'}
          fontWeight="900"
          fontFamily={FONT_SANS}
        >
          {b.word}
        </text>
        {b.dup ? (
          <>
            {/* Bold red cancel X */}
            <line x1="16" y1="16" x2="80" y2="66" stroke="#DC2626" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
            <line x1="80" y1="16" x2="16" y2="66" stroke="#DC2626" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
            <rect x="10" y="81" width="76" height="18" rx="9" fill="#DC2626" />
            <text x="48" y="93" textAnchor="middle" fill="#FFFFFF" fontSize="8.8" fontWeight="800" fontFamily={FONT_SANS}>CANCELLED!</text>
          </>
        ) : (
          <>
            <rect x="10" y="81" width="76" height="18" rx="9" fill="#047857" />
            <text x="48" y="93" textAnchor="middle" fill="#FFFFFF" fontSize="8.8" fontWeight="800" fontFamily={FONT_SANS}>✓ SURVIVES</text>
          </>
        )}
      </g>
    ))}

    {/* Bottom Summary Bar */}
    <rect x="62" y="198" width="356" height="24" rx="12" fill="#FFFFFF" stroke={ink} strokeOpacity="0.22" strokeWidth="1.5" />
    <text x="240" y="214" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="800" fontFamily={FONT_SANS}>
      Duplicates vanish before the Guesser looks — aim for 13/13!
    </text>
    <circle cx="78" cy="210" r="3.5" fill={secondary} />
    <circle cx="402" cy="210" r="3.5" fill={accent} />
  </svg>
);

export const ILLUSTRATIONS_PART_1: Record<string, React.ComponentType<RuleIllustrationProps>> = {
  'back-to-back': BackToBackIllustration,
  balderdash: BalderdashIllustration,
  'blank-slate': BlankSlateIllustration,
  boggle: BoggleIllustration,
  cartographers: CartographersIllustration,
  'catch-phrase': CatchPhraseIllustration,
  'the-chameleon': ChameleonIllustration,
  codenames: CodenamesIllustration,
  cranium: CraniumIllustration,
  'cross-clues': CrossCluesIllustration,
  decrypto: DecryptoIllustration,
  drawful: DrawfulIllustration,
  'fake-artist-goes-to-new-york': FakeArtistIllustration,
  fishbowl: FishbowlIllustration,
  'herd-mentality': HerdMentalityIllustration,
  'invisible-ink': InvisibleInkIllustration,
  'just-one': JustOneIllustration,
};
