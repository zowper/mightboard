import type React from 'react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Eye,
  EyeOff,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Shuffle,
  Wand2,
  Trophy,
  Check,
  Award,
  ArrowRight,
  Lock,
  Palette,
  Radio,
  ClipboardCheck,
  BookmarkCheck,
  Flag,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { useGameSync } from '../../hooks/useGameSync';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  CURATED_MONSTERS,
  MONSTER_COLOR_NAMES,
  describeMonsterTraits,
  generateRandomMonster,
  type MonsterDifficulty,
  type MonsterSpec,
} from '../data/monsdrawsity';

const INK = '#1F2430';

/**
 * Rich, layered storybook SVG Doodle Creature Renderer.
 * Every trait combines cleanly with thick ink outlines and vibrant dry-erase marker colors.
 */
function MonsterSvg({ monster, className = '' }: { monster: MonsterSpec; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const clipId = `monster-body-clip-${uid}`;

  // Body geometry helper (centered around x=200, y=190)
  const renderBodyShape = (forClip = false) => {
    const fill = forClip ? '#000' : monster.bodyColor;
    const stroke = forClip ? 'none' : INK;
    const sw = forClip ? 0 : 4;

    switch (monster.bodyShape) {
      case 'blob':
        return (
          <path
            d="M 122 225 C 102 185, 114 126, 158 112 C 185 103, 215 103, 242 112 C 286 126, 298 185, 278 225 C 266 250, 236 264, 200 264 C 164 264, 134 250, 122 225 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
        );
      case 'pear':
        return (
          <path
            d="M 155 118 C 172 102, 228 102, 245 118 C 258 136, 260 158, 274 185 C 292 220, 275 264, 200 264 C 125 264, 108 220, 126 185 C 140 158, 142 136, 155 118 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
        );
      case 'bean':
        return (
          <path
            d="M 140 120 C 175 96, 245 105, 264 142 C 280 174, 276 236, 236 258 C 194 272, 134 256, 124 218 C 118 192, 136 176, 130 154 C 125 138, 128 128, 140 120 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
        );
      case 'cloud':
        return (
          <path
            d="M 134 242 C 110 238, 102 208, 118 190 C 104 166, 122 134, 150 134 C 162 104, 204 98, 226 116 C 252 104, 286 128, 278 158 C 298 174, 294 212, 272 224 C 276 250, 244 266, 218 256 C 202 268, 174 266, 162 254 C 150 260, 138 254, 134 242 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
        );
      case 'square':
        return (
          <rect
            x={124}
            y={114}
            width={152}
            height={146}
            rx={28}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
        );
      case 'triangle':
        return (
          <path
            d="M 200 102 Q 214 102 224 122 L 284 238 Q 292 258 268 260 L 132 260 Q 108 258 116 238 L 176 122 Q 186 102 200 102 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        );
      case 'tall':
        return (
          <rect
            x={142}
            y={94}
            width={116}
            height={172}
            rx={56}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
        );
      case 'star':
        return (
          <path
            d="M 200 98 L 228 142 L 280 148 L 246 186 L 260 242 L 200 220 L 140 242 L 154 186 L 120 148 L 172 142 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        );
      case 'jelly':
        return (
          <path
            d="M 128 248 L 128 168 C 128 122, 160 102, 200 102 C 240 102, 272 122, 272 168 L 272 248 Q 254 234 236 248 Q 218 262 200 248 Q 182 234 164 248 Q 146 262 128 248 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        );
      case 'caterpillar':
        return (
          <path
            d="M 148 116 C 148 98, 252 98, 252 116 C 268 124, 268 158, 252 166 C 274 176, 274 214, 254 224 C 272 236, 262 264, 200 264 C 138 264, 128 236, 146 224 C 126 214, 126 176, 148 166 C 132 158, 132 124, 148 116 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
        );
    }
  };

  const renderSceneBg = () => {
    switch (monster.sceneBg) {
      case 'lineup':
        return (
          <g>
            <rect width="400" height="360" fill="#FAF7F2" />
            <rect x="0" y="295" width="400" height="65" fill="#EFE8DC" />
            {[60, 105, 150, 195, 240, 285].map((y, idx) => (
              <g key={y}>
                <line
                  x1="28"
                  y1={y}
                  x2="386"
                  y2={y}
                  stroke="#D3C9B8"
                  strokeWidth="1.5"
                  strokeDasharray={idx % 2 === 0 ? undefined : '5 5'}
                />
                <text
                  x="10"
                  y={y + 4}
                  fontSize="10"
                  fontWeight="700"
                  fill="#8C8272"
                  fontFamily="monospace"
                >
                  {6 - idx}&apos;
                </text>
              </g>
            ))}
          </g>
        );
      case 'moonlight':
        return (
          <g>
            <rect width="400" height="360" fill="#EEF2FF" />
            <circle cx="332" cy="56" r="24" fill="#FDE68A" stroke={INK} strokeWidth="2.5" />
            <circle cx="342" cy="50" r="20" fill="#EEF2FF" />
            <ellipse cx="200" cy="316" rx="170" ry="26" fill="#DDD6FE" />
            {[
              [48, 52],
              [92, 36],
              [274, 44],
              [62, 114],
              [352, 124],
            ].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="3" fill="#6366F1" opacity="0.55" />
            ))}
          </g>
        );
      case 'meadow':
        return (
          <g>
            <rect width="400" height="360" fill="#EFF6FF" />
            <circle cx="58" cy="52" r="22" fill="#FDE68A" stroke="#D97706" strokeWidth="2.5" />
            <path d="M 0 286 Q 110 256 210 278 Q 315 298 400 270 L 400 360 L 0 360 Z" fill="#D1FAE5" />
            <path d="M 0 308 Q 200 284 400 310 L 400 360 L 0 360 Z" fill="#A7F3D0" />
          </g>
        );
      case 'checkered':
        return (
          <g>
            <rect width="400" height="360" fill="#FFFBEB" />
            <rect x="0" y="290" width="400" height="70" fill="#FEF3C7" />
            {Array.from({ length: 10 }).map((_, i) => (
              <rect
                key={i}
                x={i * 40}
                y={290 + (i % 2 === 0 ? 0 : 35)}
                width="40"
                height="35"
                fill="#FDE68A"
                opacity="0.7"
              />
            ))}
          </g>
        );
      case 'stars':
        return (
          <g>
            <rect width="400" height="360" fill="#F5F3FF" />
            <ellipse cx="200" cy="316" rx="140" ry="18" fill="#DDD6FE" />
            {[
              [52, 54],
              [344, 62],
              [72, 232],
              [338, 224],
              [118, 42],
              [290, 38],
            ].map(([x, y], i) => (
              <path
                key={i}
                d={`M ${x} ${y - 9} L ${x + 2.5} ${y - 2.5} L ${x + 9} ${y} L ${x + 2.5} ${y + 2.5} L ${x} ${y + 9} L ${x - 2.5} ${y + 2.5} L ${x - 9} ${y} L ${x - 2.5} ${y - 2.5} Z`}
                fill="#F59E0B"
                opacity="0.7"
              />
            ))}
          </g>
        );
      case 'confetti':
        return (
          <g>
            <rect width="400" height="360" fill="#FFF7ED" />
            <ellipse cx="200" cy="316" rx="145" ry="18" fill="#FED7AA" />
            {[
              [42, 48, '#E11D48', 18],
              [342, 44, '#2563EB', -20],
              [60, 148, '#059669', 30],
              [348, 160, '#7C3AED', -15],
              [96, 68, '#F59E0B', 40],
              [302, 82, '#0891B2', -35],
              [52, 252, '#EC4899', 15],
              [348, 258, '#65A30D', -25],
            ].map(([x, y, fill, rot], i) => (
              <rect
                key={i}
                x={x as number}
                y={y as number}
                width="14"
                height="7"
                rx="3"
                fill={fill as string}
                opacity="0.7"
                transform={`rotate(${rot as number} ${x as number} ${y as number})`}
              />
            ))}
          </g>
        );
    }
  };

  const renderPattern = () => {
    const pc = monster.patternColor;
    switch (monster.pattern) {
      case 'none':
        return null;
      case 'polka':
        return (
          <g clipPath={`url(#${clipId})`} opacity="0.55">
            {[
              [145, 130, 12],
              [250, 135, 11],
              [130, 185, 13],
              [268, 188, 12],
              [154, 238, 12],
              [246, 235, 13],
              [200, 120, 10],
              [200, 250, 11],
            ].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill={pc} />
            ))}
          </g>
        );
      case 'stripes':
        return (
          <g clipPath={`url(#${clipId})`} opacity="0.45">
            {[115, 148, 181, 214, 247].map((y) => (
              <rect key={y} x="100" y={y} width="200" height="14" fill={pc} />
            ))}
          </g>
        );
      case 'zigzags':
        return (
          <g clipPath={`url(#${clipId})`} opacity="0.55" fill="none" stroke={pc} strokeWidth="7">
            {[135, 178, 222].map((y) => (
              <path
                key={y}
                d={`M 105 ${y} L 130 ${y - 12} L 155 ${y} L 180 ${y - 12} L 205 ${y} L 230 ${y - 12} L 255 ${y} L 280 ${y - 12} L 305 ${y}`}
              />
            ))}
          </g>
        );
      case 'hearts':
        return (
          <g clipPath={`url(#${clipId})`} opacity="0.6" fill={pc}>
            {[
              [145, 140],
              [255, 144],
              [136, 212],
              [260, 216],
              [200, 248],
            ].map(([x, y], i) => (
              <path
                key={i}
                d={`M ${x} ${y + 9} C ${x - 12} ${y}, ${x - 10} ${y - 10}, ${x} ${y - 3} C ${x + 10} ${y - 10}, ${x + 12} ${y}, ${x} ${y + 9} Z`}
              />
            ))}
          </g>
        );
      case 'stars':
        return (
          <g clipPath={`url(#${clipId})`} opacity="0.65" fill={pc}>
            {[
              [148, 134],
              [254, 136],
              [134, 198],
              [266, 202],
              [162, 244],
              [238, 244],
            ].map(([x, y], i) => (
              <path
                key={i}
                d={`M ${x} ${y - 11} L ${x + 3} ${y - 3} L ${x + 11} ${y - 3} L ${x + 5} ${y + 2} L ${x + 7} ${y + 10} L ${x} ${y + 5} L ${x - 7} ${y + 10} L ${x - 5} ${y + 2} L ${x - 11} ${y - 3} L ${x - 3} ${y - 3} Z`}
              />
            ))}
          </g>
        );
      case 'scales':
        return (
          <g clipPath={`url(#${clipId})`} opacity="0.5" fill="none" stroke={pc} strokeWidth="4">
            {[135, 165, 195, 225, 255].map((y, row) =>
              [120, 156, 192, 228, 264].map((x) => {
                const ox = x + (row % 2 === 0 ? 0 : 18);
                return (
                  <path
                    key={`${y}-${x}`}
                    d={`M ${ox - 16} ${y} A 16 14 0 0 0 ${ox + 16} ${y}`}
                  />
                );
              })
            )}
          </g>
        );
      case 'spots':
        return (
          <g clipPath={`url(#${clipId})`} opacity="0.5" fill={pc}>
            <ellipse cx="142" cy="146" rx="18" ry="12" transform="rotate(-18 142 146)" />
            <ellipse cx="258" cy="166" rx="16" ry="11" transform="rotate(22 258 166)" />
            <ellipse cx="146" cy="224" rx="20" ry="12" transform="rotate(14 146 224)" />
            <ellipse cx="252" cy="238" rx="15" ry="10" transform="rotate(-12 252 238)" />
          </g>
        );
    }
  };

  const renderCapeBehind = () => {
    if (monster.accessory !== 'cape') return null;
    return (
      <path
        d="M 142 162 L 94 282 Q 200 296 306 282 L 258 162 Z"
        fill="#E11D48"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
    );
  };

  const renderWingsBehind = () => {
    if (monster.arms === 'wings-bee') {
      return (
        <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
          <ellipse cx="96" cy="166" rx="42" ry="26" transform="rotate(-18 96 166)" fill="#FEF08A" />
          <ellipse cx="104" cy="202" rx="28" ry="18" transform="rotate(14 104 202)" fill="#FDE68A" />
          <ellipse cx="304" cy="166" rx="42" ry="26" transform="rotate(18 304 166)" fill="#FEF08A" />
          <ellipse cx="296" cy="202" rx="28" ry="18" transform="rotate(-14 296 202)" fill="#FDE68A" />
        </g>
      );
    }
    if (monster.arms === 'wings-angel') {
      return (
        <g fill="#FFFFFF" stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
          <path d="M 134 178 C 86 126, 52 148, 66 180 C 56 196, 74 214, 94 208 C 98 224, 120 222, 134 204 Z" />
          <path d="M 266 178 C 314 126, 348 148, 334 180 C 344 196, 326 214, 306 208 C 302 224, 280 222, 266 204 Z" />
        </g>
      );
    }
    if (monster.arms === 'wings-butterfly') {
      return (
        <g stroke={INK} strokeWidth="3.5">
          <ellipse cx="98" cy="158" rx="44" ry="32" transform="rotate(-18 98 158)" fill="#F59E0B" />
          <ellipse cx="104" cy="204" rx="32" ry="24" transform="rotate(14 104 204)" fill="#EC4899" />
          <circle cx="94" cy="156" r="11" fill="#FEF08A" />
          <ellipse cx="302" cy="158" rx="44" ry="32" transform="rotate(18 302 158)" fill="#F59E0B" />
          <ellipse cx="296" cy="204" rx="32" ry="24" transform="rotate(-14 296 204)" fill="#EC4899" />
          <circle cx="306" cy="156" r="11" fill="#FEF08A" />
        </g>
      );
    }
    return null;
  };

  const renderLegs = () => {
    switch (monster.legs) {
      case 'stubby':
        return (
          <g fill={monster.bodyColor} stroke={INK} strokeWidth="4">
            <rect x="156" y="252" width="28" height="44" rx="14" />
            <rect x="216" y="252" width="28" height="44" rx="14" />
          </g>
        );
      case 'bird-feet':
        return (
          <g stroke="#D97706" strokeWidth="5" strokeLinecap="round" fill="none">
            <path d="M 172 256 L 172 296 M 172 296 L 154 306 M 172 296 L 172 310 M 172 296 L 188 306" />
            <path d="M 228 256 L 228 296 M 228 296 L 212 306 M 228 296 L 228 310 M 228 296 L 246 306" />
          </g>
        );
      case 'duck-feet':
        return (
          <g stroke={INK} strokeWidth="3.5" fill="#F59E0B" strokeLinejoin="round">
            <path d="M 170 256 L 170 286 L 146 302 Q 168 308 188 300 Z" />
            <path d="M 230 256 L 230 286 L 212 300 Q 232 308 254 302 Z" />
          </g>
        );
      case 'boots':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M 158 252 L 182 252 L 182 298 L 144 298 Q 144 282 158 282 Z" fill="#E11D48" />
            <path d="M 218 252 L 242 252 L 242 282 Q 256 282 256 298 L 218 298 Z" fill="#E11D48" />
            <line x1="158" y1="268" x2="182" y2="268" stroke="#FDE68A" strokeWidth="4" />
            <line x1="218" y1="268" x2="242" y2="268" stroke="#FDE68A" strokeWidth="4" />
          </g>
        );
      case 'roller-skates':
        return (
          <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
            <path d="M 158 254 L 180 254 L 180 286 L 146 286 Q 146 272 158 272 Z" fill="#FFFFFF" />
            <circle cx="154" cy="295" r="8" fill="#EC4899" />
            <circle cx="174" cy="295" r="8" fill="#EC4899" />
            <path d="M 220 254 L 242 254 L 242 272 Q 254 272 254 286 L 220 286 Z" fill="#FFFFFF" />
            <circle cx="226" cy="295" r="8" fill="#EC4899" />
            <circle cx="246" cy="295" r="8" fill="#EC4899" />
          </g>
        );
      case 'springs':
        return (
          <g fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 172 256 L 158 266 L 186 276 L 158 286 L 186 296 L 164 304" />
            <path d="M 228 256 L 214 266 L 242 276 L 214 286 L 242 296 L 220 304" />
          </g>
        );
      case 'wheel':
        return (
          <g stroke={INK} strokeWidth="4">
            <line x1="200" y1="256" x2="200" y2="288" />
            <circle cx="200" cy="292" r="22" fill="#475569" />
            <circle cx="200" cy="292" r="11" fill="#FDE68A" />
            <circle cx="200" cy="292" r="4" fill={INK} />
          </g>
        );
      case 'tentacle-skirt':
        return (
          <g fill={monster.bodyColor} stroke={INK} strokeWidth="3.5" strokeLinecap="round">
            <path d="M 148 250 Q 134 284 118 296 Q 138 300 156 278" />
            <path d="M 174 256 Q 168 292 158 304 Q 178 304 186 276" />
            <path d="M 226 256 Q 232 292 242 304 Q 222 304 214 276" />
            <path d="M 252 250 Q 266 284 282 296 Q 262 300 244 278" />
          </g>
        );
      case 'floating-tail':
        return (
          <g>
            <ellipse cx="200" cy="306" rx="52" ry="9" fill={INK} opacity="0.12" />
            <path
              d="M 184 254 Q 200 294 226 284 Q 208 278 214 254"
              fill={monster.bodyColor}
              stroke={INK}
              strokeWidth="3.5"
            />
          </g>
        );
    }
  };

  const renderEarsOrHorns = () => {
    switch (monster.earsOrHorns) {
      case 'none':
        return null;
      case 'pom-poms':
        return (
          <g stroke={INK} strokeWidth="3.5">
            <line x1="168" y1="108" x2="152" y2="74" strokeLinecap="round" strokeWidth="5" />
            <circle cx="150" cy="68" r="15" fill="#EC4899" />
            <line x1="232" y1="108" x2="248" y2="74" strokeLinecap="round" strokeWidth="5" />
            <circle cx="250" cy="68" r="15" fill="#F59E0B" />
          </g>
        );
      case 'curved-horns':
        return (
          <g fill="#FDE68A" stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M 150 116 C 110 106, 102 64, 134 58 C 122 80, 140 94, 166 104 Z" />
            <path d="M 250 116 C 290 106, 298 64, 266 58 C 278 80, 260 94, 234 104 Z" />
          </g>
        );
      case 'antennae':
        return (
          <g stroke={INK} strokeWidth="3.5" fill="none">
            <path d="M 176 108 Q 162 66 144 64" />
            <circle cx="142" cy="64" r="9" fill="#F59E0B" />
            <path d="M 224 108 Q 238 66 256 64" />
            <circle cx="258" cy="64" r="9" fill="#F59E0B" />
          </g>
        );
      case 'bunny-ears':
        return (
          <g stroke={INK} strokeWidth="3.5">
            <ellipse cx="166" cy="66" rx="15" ry="42" transform="rotate(-14 166 66)" fill={monster.bodyColor} />
            <ellipse cx="166" cy="68" rx="7" ry="26" transform="rotate(-14 166 68)" fill="#FECDD3" stroke="none" />
            <ellipse cx="234" cy="66" rx="15" ry="42" transform="rotate(14 234 66)" fill={monster.bodyColor} />
            <ellipse cx="234" cy="68" rx="7" ry="26" transform="rotate(14 234 68)" fill="#FECDD3" stroke="none" />
          </g>
        );
      case 'cat-ears':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <polygon points="146,120 138,76 176,102" fill={monster.bodyColor} />
            <polygon points="150,112 146,88 168,104" fill="#FECDD3" stroke="none" />
            <polygon points="254,120 262,76 224,102" fill={monster.bodyColor} />
            <polygon points="250,112 254,88 232,104" fill="#FECDD3" stroke="none" />
          </g>
        );
      case 'lightning-bolts':
        return (
          <g fill="#F59E0B" stroke={INK} strokeWidth="3" strokeLinejoin="round">
            <polygon points="156,112 132,82 148,80 130,48 162,78 148,82 168,104" />
            <polygon points="244,112 268,82 252,80 270,48 238,78 252,82 232,104" />
          </g>
        );
      case 'flower-sprout': {
        const shiftX = monster.headgear !== 'none' ? -46 : 0;
        const shiftY = monster.headgear !== 'none' ? 14 : 0;
        return (
          <g transform={`translate(${shiftX}, ${shiftY})`} stroke={INK} strokeWidth="3">
            <path d="M 200 106 Q 202 74 208 58" fill="none" stroke="#059669" strokeWidth="5" />
            <ellipse cx="192" cy="82" rx="14" ry="7" transform="rotate(-24 192 82)" fill="#10B981" />
            <circle cx="208" cy="46" r="8" fill="#EC4899" />
            <circle cx="218" cy="54" r="8" fill="#EC4899" />
            <circle cx="214" cy="64" r="8" fill="#EC4899" />
            <circle cx="202" cy="64" r="8" fill="#EC4899" />
            <circle cx="198" cy="54" r="8" fill="#EC4899" />
            <circle cx="208" cy="56" r="7" fill="#FDE68A" />
          </g>
        );
      }
      case 'antlers':
        return (
          <g fill="none" stroke="#92400E" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 164 108 L 146 68 L 128 54 M 146 68 L 154 46 M 154 88 L 130 82" />
            <path d="M 236 108 L 254 68 L 272 54 M 254 68 L 246 46 M 246 88 L 270 82" />
          </g>
        );
      case 'fin': {
        const shiftX = monster.headgear !== 'none' ? 42 : 0;
        const shiftY = monster.headgear !== 'none' ? 14 : 0;
        return (
          <path
            transform={`translate(${shiftX}, ${shiftY})`}
            d="M 184 106 Q 196 54 226 68 Q 214 92 222 108 Z"
            fill="#0891B2"
            stroke={INK}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        );
      }
    }
  };

  const renderHeadgear = () => {
    switch (monster.headgear) {
      case 'none':
        return null;
      case 'top-hat':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <rect x="164" y="42" width="72" height="54" rx="6" fill="#334155" />
            <rect x="164" y="78" width="72" height="12" fill="#E11D48" />
            <rect x="144" y="92" width="112" height="12" rx="6" fill="#334155" />
          </g>
        );
      case 'crown':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <polygon
              points="162,102 156,56 180,76 200,48 220,76 244,56 238,102"
              fill="#F59E0B"
            />
            <circle cx="180" cy="88" r="4.5" fill="#E11D48" />
            <circle cx="200" cy="84" r="5" fill="#2563EB" />
            <circle cx="220" cy="88" r="4.5" fill="#059669" />
          </g>
        );
      case 'party-hat':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <polygon points="168,102 200,32 232,102" fill="#EC4899" />
            <line x1="176" y1="84" x2="224" y2="84" stroke="#FDE68A" strokeWidth="6" />
            <line x1="185" y1="64" x2="215" y2="64" stroke="#38BDF8" strokeWidth="6" />
            <circle cx="200" cy="30" r="10" fill="#FDE68A" />
          </g>
        );
      case 'propeller':
        return (
          <g stroke={INK} strokeWidth="3.5">
            <path d="M 164 102 A 36 30 0 0 1 236 102 Z" fill="#2563EB" />
            <path d="M 182 102 A 18 30 0 0 1 218 102 Z" fill="#F59E0B" />
            <line x1="200" y1="72" x2="200" y2="56" strokeWidth="4" />
            <ellipse cx="180" cy="56" rx="20" ry="6" fill="#E11D48" />
            <ellipse cx="220" cy="56" rx="20" ry="6" fill="#059669" />
            <circle cx="200" cy="56" r="5" fill="#FDE68A" />
          </g>
        );
      case 'chef-hat':
        return (
          <g stroke={INK} strokeWidth="3.5" fill="#FFFFFF" strokeLinejoin="round">
            <path d="M 164 94 C 148 80, 154 56, 174 58 C 180 40, 220 40, 226 58 C 246 56, 252 80, 236 94 Z" />
            <rect x="166" y="88" width="68" height="16" rx="4" />
          </g>
        );
      case 'sun-hat':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <ellipse cx="200" cy="96" rx="64" ry="13" fill="#FDE68A" />
            <path d="M 164 94 A 36 32 0 0 1 236 94 Z" fill="#F59E0B" />
            <path d="M 165 88 Q 200 94 235 88" fill="none" stroke="#E11D48" strokeWidth="7" />
          </g>
        );
      case 'beret':
        return (
          <g stroke={INK} strokeWidth="3.5">
            <ellipse cx="196" cy="90" rx="46" ry="18" transform="rotate(-10 196 90)" fill="#E11D48" />
            <path d="M 192 72 Q 196 60 202 66" fill="none" strokeWidth="4" strokeLinecap="round" />
          </g>
        );
      case 'halo':
        return (
          <ellipse
            cx="200"
            cy="72"
            rx="42"
            ry="11"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="7"
          />
        );
      case 'bow':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round" fill="#EC4899">
            <polygon points="200,94 162,72 162,110" />
            <polygon points="200,94 238,72 238,110" />
            <circle cx="200" cy="92" r="10" fill="#FDE68A" />
          </g>
        );
      case 'viking':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M 156 102 A 44 38 0 0 1 244 102 Z" fill="#64748B" />
            <rect x="152" y="94" width="96" height="12" rx="5" fill="#F59E0B" />
            <path d="M 158 84 Q 124 72 134 46 Q 144 68 166 72 Z" fill="#FFFBEB" />
            <path d="M 242 84 Q 276 72 266 46 Q 256 68 234 72 Z" fill="#FFFBEB" />
          </g>
        );
    }
  };

  const renderEyes = () => {
    const count = monster.eyeCount;
    const style = monster.eyeStyle;

    const positions: [number, number][] =
      count === 1
        ? [[200, 158]]
        : count === 2
          ? [
              [176, 158],
              [224, 158],
            ]
          : count === 3
            ? [
                [166, 162],
                [200, 146],
                [234, 162],
              ]
            : count === 4
              ? [
                  [158, 164],
                  [186, 152],
                  [214, 152],
                  [242, 164],
                ]
              : [
                  [152, 166],
                  [176, 150],
                  [200, 142],
                  [224, 150],
                  [248, 166],
                ];

    const radius = style === 'cyclops-huge' ? 28 : count >= 4 ? 12 : style === 'wide' ? 18 : 15;

    return (
      <g>
        {style === 'stalks' &&
          positions.map(([x, y], i) => (
            <line
              key={`stalk-${i}`}
              x1={x}
              y1={y + 22}
              x2={x}
              y2={y - 24}
              stroke={INK}
              strokeWidth="6"
              strokeLinecap="round"
            />
          ))}
        {positions.map(([bx, by], i) => {
          const x = bx;
          const y = style === 'stalks' ? by - 28 : by;
          const isWink = style === 'winking' && i === 1;

          if (isWink) {
            return (
              <path
                key={i}
                d={`M ${x - 13} ${y + 2} Q ${x} ${y - 10} ${x + 13} ${y + 2}`}
                fill="none"
                stroke={INK}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            );
          }

          return (
            <g key={i}>
              <circle cx={x} cy={y} r={radius} fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
              {style === 'star' ? (
                <path
                  d={`M ${x} ${y - radius * 0.65} L ${x + 3} ${y - 3} L ${x + radius * 0.65} ${y} L ${x + 3} ${y + 3} L ${x} ${y + radius * 0.65} L ${x - 3} ${y + 3} L ${x - radius * 0.65} ${y} L ${x - 3} ${y - 3} Z`}
                  fill={monster.eyeColor}
                />
              ) : (
                <>
                  <circle cx={x + 2} cy={y + 1} r={radius * 0.52} fill={monster.eyeColor} />
                  <circle cx={x + 2} cy={y + 1} r={radius * 0.28} fill={INK} />
                  <circle cx={x - radius * 0.22} cy={y - radius * 0.24} r={radius * 0.19} fill="#FFFFFF" />
                </>
              )}
              {style === 'sleepy' && (
                <path
                  d={`M ${x - radius} ${y - 1} A ${radius} ${radius} 0 0 1 ${x + radius} ${y - 1} Z`}
                  fill={monster.bodyColor}
                  stroke={INK}
                  strokeWidth="3"
                />
              )}
            </g>
          );
        })}

        {style === 'glasses' && positions.length >= 2 && (
          <g fill="none" stroke={INK} strokeWidth="3.8">
            {positions.map(([ex, ey], idx) => {
              const lensW = count >= 4 ? 26 : count === 3 ? 30 : 40;
              const lensH = count >= 4 ? 26 : count === 3 ? 30 : 36;
              return (
                <rect
                  key={`lens-${idx}`}
                  x={ex - lensW / 2}
                  y={ey - lensH / 2}
                  width={lensW}
                  height={lensH}
                  rx={count >= 3 ? 9 : 10}
                />
              );
            })}
            {positions.slice(0, -1).map(([ex, ey], idx) => {
              const [nx, ny] = positions[idx + 1];
              const half = (count >= 4 ? 26 : count === 3 ? 30 : 40) / 2;
              return (
                <line
                  key={`bridge-${idx}`}
                  x1={ex + half}
                  y1={ey}
                  x2={nx - half}
                  y2={ny}
                />
              );
            })}
          </g>
        )}
      </g>
    );
  };

  const renderMouth = () => {
    switch (monster.mouth) {
      case 'grin':
        return (
          <g>
            <path d="M 166 196 Q 200 226 234 196 Z" fill="#9F1239" stroke={INK} strokeWidth="3.5" />
            <path d="M 176 198 L 224 198 L 218 206 L 182 206 Z" fill="#FFFFFF" />
          </g>
        );
      case 'cheesy-grin':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M 164 194 Q 200 228 236 194 Z" fill="#FFFFFF" />
            <line x1="184" y1="195" x2="184" y2="213" strokeWidth="2.5" />
            <line x1="200" y1="195" x2="200" y2="215" strokeWidth="2.5" />
            <line x1="216" y1="195" x2="216" y2="213" strokeWidth="2.5" />
            <circle cx="158" cy="192" r="4" fill="#FB7185" stroke="none" />
            <circle cx="242" cy="192" r="4" fill="#FB7185" stroke="none" />
          </g>
        );
      case 'zigzag':
        return (
          <path
            d="M 164 202 L 176 194 L 188 206 L 200 194 L 212 206 L 224 194 L 236 202"
            fill="none"
            stroke={INK}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'tongue':
        return (
          <g stroke={INK} strokeWidth="3.5">
            <path d="M 168 196 Q 200 218 232 196" fill="none" strokeLinecap="round" />
            <path d="M 192 204 Q 206 238 220 202 Z" fill="#FB7185" />
          </g>
        );
      case 'beak':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <polygon points="182,190 218,190 200,214" fill="#F59E0B" />
            <line x1="186" y1="196" x2="214" y2="196" stroke={INK} strokeWidth="2.5" />
          </g>
        );
      case 'o-face':
        return <ellipse cx="200" cy="204" rx="14" ry="17" fill="#9F1239" stroke={INK} strokeWidth="3.5" />;
      case 'mustache':
        return (
          <g>
            <path
              d="M 200 196 C 186 184, 166 192, 158 204 C 174 208, 190 204, 200 198 C 210 204, 226 208, 242 204 C 234 192, 214 184, 200 196 Z"
              fill="#475569"
              stroke={INK}
              strokeWidth="3"
            />
            <path d="M 186 212 Q 200 220 214 212" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );
      case 'buck-teeth':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M 170 198 Q 200 216 230 198" fill="none" strokeLinecap="round" />
            <rect x="187" y="201" width="12" height="14" rx="2" fill="#FFFFFF" />
            <rect x="201" y="201" width="12" height="14" rx="2" fill="#FFFFFF" />
          </g>
        );
      case 'zipper':
        return (
          <g stroke={INK} strokeWidth="3.5">
            <line x1="168" y1="202" x2="232" y2="202" strokeLinecap="round" />
            {[176, 186, 196, 206, 216].map((x) => (
              <line key={x} x1={x} y1="196" x2={x} y2="208" strokeWidth="3" />
            ))}
            <rect x="228" y="198" width="12" height="14" rx="3" fill="#F59E0B" />
          </g>
        );
      case 'cat-smile':
        return (
          <path
            d="M 174 198 Q 187 212 200 198 Q 213 212 226 198"
            fill="none"
            stroke={INK}
            strokeWidth="4"
            strokeLinecap="round"
          />
        );
    }
  };

  const renderAccessory = () => {
    switch (monster.accessory) {
      case 'none':
      case 'cape':
        return null;
      case 'bowtie':
        return (
          <g stroke={INK} strokeWidth="3" strokeLinejoin="round" fill="#F59E0B">
            <polygon points="200,234 176,222 176,246" />
            <polygon points="200,234 224,222 224,246" />
            <circle cx="200" cy="234" r="7" fill="#E11D48" />
          </g>
        );
      case 'scarf':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <rect x="148" y="222" width="104" height="18" rx="9" fill="#E11D48" />
            <path d="M 222 238 L 244 274 L 222 276 L 208 240 Z" fill="#E11D48" />
            <line x1="164" y1="222" x2="164" y2="240" stroke="#FDE68A" strokeWidth="4" />
            <line x1="192" y1="222" x2="192" y2="240" stroke="#FDE68A" strokeWidth="4" />
            <line x1="220" y1="222" x2="220" y2="240" stroke="#FDE68A" strokeWidth="4" />
          </g>
        );
      case 'necktie':
        return (
          <g stroke={INK} strokeWidth="3" strokeLinejoin="round" fill="#2563EB">
            <polygon points="193,224 207,224 204,234 196,234" />
            <polygon points="196,234 204,234 210,264 200,274 190,264" />
            <line x1="193" y1="248" x2="207" y2="244" stroke="#FDE68A" strokeWidth="3" />
          </g>
        );
      case 'necklace':
        return (
          <g stroke={INK} strokeWidth="2.5">
            {[164, 178, 192, 208, 222, 236].map((x, idx) => (
              <circle
                key={x}
                cx={x}
                cy={226 + Math.sin((idx / 5) * Math.PI) * 12}
                r="6"
                fill={idx % 2 === 0 ? '#FFFFFF' : '#FDE68A'}
              />
            ))}
          </g>
        );
      case 'suspenders':
        return (
          <g stroke={INK} strokeWidth="3">
            <line x1="168" y1="138" x2="168" y2="244" stroke="#E11D48" strokeWidth="8" />
            <line x1="232" y1="138" x2="232" y2="244" stroke="#E11D48" strokeWidth="8" />
            <circle cx="168" cy="242" r="5" fill="#FDE68A" />
            <circle cx="232" cy="242" r="5" fill="#FDE68A" />
          </g>
        );
      case 'belt':
        return (
          <g stroke={INK} strokeWidth="3">
            <rect x="134" y="232" width="132" height="16" rx="5" fill="#334155" />
            <rect x="188" y="229" width="24" height="22" rx="4" fill="#F59E0B" />
            <rect x="194" y="235" width="12" height="10" rx="2" fill="#334155" />
          </g>
        );
    }
  };

  const renderArms = () => {
    switch (monster.arms) {
      case 'wings-bee':
      case 'wings-angel':
      case 'wings-butterfly':
        return (
          <g stroke={INK} strokeWidth="3.5" fill={monster.bodyColor}>
            <ellipse cx="128" cy="204" rx="14" ry="10" />
            <ellipse cx="272" cy="204" rx="14" ry="10" />
          </g>
        );
      case 'noodle':
        return (
          <g fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round">
            <path d="M 132 184 Q 90 162 82 204" />
            <path d="M 132 184 Q 90 162 82 204" stroke={monster.bodyColor} strokeWidth="4.5" />
            <path d="M 268 184 Q 312 162 318 202" />
            <path d="M 268 184 Q 312 162 318 202" stroke={monster.bodyColor} strokeWidth="4.5" />
          </g>
        );
      case 'crab-claws':
        return (
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M 132 186 L 94 176" strokeWidth="6" strokeLinecap="round" />
            <path d="M 94 176 C 64 156, 66 196, 94 186 L 80 176 Z" fill="#E11D48" />
            <path d="M 268 186 L 306 176" strokeWidth="6" strokeLinecap="round" />
            <path d="M 306 176 C 336 156, 334 196, 306 186 L 320 176 Z" fill="#E11D48" />
          </g>
        );
      case 'tentacles':
        return (
          <g fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round">
            <path d="M 130 186 C 92 174, 96 226, 70 214" />
            <path d="M 130 186 C 92 174, 96 226, 70 214" stroke={monster.bodyColor} strokeWidth="5" />
            <path d="M 270 186 C 308 174, 304 226, 330 214" />
            <path d="M 270 186 C 308 174, 304 226, 330 214" stroke={monster.bodyColor} strokeWidth="5" />
          </g>
        );
      case 'muscles':
        return (
          <g fill={monster.bodyColor} stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M 130 186 Q 94 200 84 170 Q 74 148 96 146 Q 108 164 110 174 L 130 172 Z" />
            <path d="M 270 186 Q 306 200 316 170 Q 326 148 304 146 Q 292 164 290 174 L 270 172 Z" />
          </g>
        );
      case 'four-arms':
        return (
          <g fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round">
            <path d="M 134 166 Q 96 146 84 164" />
            <path d="M 134 166 Q 96 146 84 164" stroke={monster.bodyColor} strokeWidth="3.5" />
            <path d="M 130 202 Q 94 204 82 224" />
            <path d="M 130 202 Q 94 204 82 224" stroke={monster.bodyColor} strokeWidth="3.5" />
            <path d="M 266 166 Q 304 146 316 164" />
            <path d="M 266 166 Q 304 146 316 164" stroke={monster.bodyColor} strokeWidth="3.5" />
            <path d="M 270 202 Q 306 204 318 224" />
            <path d="M 270 202 Q 306 204 318 224" stroke={monster.bodyColor} strokeWidth="3.5" />
          </g>
        );
      case 'tiny-trex':
        return (
          <g fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 136 196 L 116 204 L 112 214" />
            <path d="M 264 196 L 284 204 L 288 214" />
          </g>
        );
      case 'robot-clamps':
        return (
          <g stroke={INK} strokeWidth="3.5" fill="#94A3B8" strokeLinejoin="round">
            <rect x="92" y="178" width="38" height="12" rx="4" />
            <path d="M 92 174 L 74 168 L 78 184 L 74 200 L 92 194 Z" fill="#F59E0B" />
            <rect x="270" y="178" width="38" height="12" rx="4" />
            <path d="M 308 174 L 326 168 L 322 184 L 326 200 L 308 194 Z" fill="#F59E0B" />
          </g>
        );
    }
  };

  const renderHeldItem = () => {
    switch (monster.heldItem) {
      case 'none':
        return null;
      case 'pizza':
        return (
          <g transform="translate(302, 164)" stroke={INK} strokeWidth="3" strokeLinejoin="round">
            <polygon points="6,44 26,0 50,40" fill="#FDE68A" />
            <path d="M 2 44 Q 28 52 54 40" fill="none" stroke="#D97706" strokeWidth="8" strokeLinecap="round" />
            <circle cx="24" cy="24" r="4.5" fill="#E11D48" stroke="none" />
            <circle cx="34" cy="34" r="4" fill="#E11D48" stroke="none" />
            <circle cx="18" cy="35" r="3.5" fill="#E11D48" stroke="none" />
          </g>
        );
      case 'umbrella':
        return (
          <g transform="translate(298, 108)" stroke={INK} strokeWidth="3" strokeLinejoin="round">
            <path d="M 28 38 L 28 112 Q 28 124 18 122" fill="none" strokeWidth="4" strokeLinecap="round" />
            <path d="M -8 42 A 36 30 0 0 1 64 42 Z" fill="#E11D48" />
            <path d="M 10 42 A 18 30 0 0 1 46 42 Z" fill="#FFFFFF" />
          </g>
        );
      case 'teacup':
        return (
          <g transform="translate(302, 178)" stroke={INK} strokeWidth="3">
            <path d="M 36 16 Q 48 16 48 26 Q 48 34 36 34" fill="none" strokeWidth="3.5" />
            <path d="M 6 12 L 38 12 L 34 38 Q 22 44 10 38 Z" fill="#FFFFFF" />
            <line x1="2" y1="42" x2="42" y2="42" strokeWidth="4" strokeLinecap="round" />
            <path d="M 16 4 Q 14 -4 20 -8 M 28 4 Q 26 -4 32 -8" fill="none" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        );
      case 'balloon':
        return (
          <g transform="translate(304, 88)" stroke={INK} strokeWidth="3">
            <path d="M 24 62 Q 16 86 24 114" fill="none" strokeWidth="2.5" />
            <ellipse cx="24" cy="30" rx="22" ry="28" fill="#E11D48" />
            <ellipse cx="16" cy="20" rx="5" ry="9" fill="#FFFFFF" opacity="0.55" stroke="none" />
            <polygon points="20,58 28,58 24,63" fill="#E11D48" />
          </g>
        );
      case 'lollipop':
        return (
          <g transform="translate(304, 134)" stroke={INK} strokeWidth="3">
            <line x1="24" y1="42" x2="24" y2="92" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
            <line x1="24" y1="42" x2="24" y2="92" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="24" cy="24" r="22" fill="#EC4899" />
            <path
              d="M 24 24 m -14 0 a 14 14 0 1 0 28 0 a 10 10 0 1 0 -20 0 a 6 6 0 1 0 12 0"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        );
      case 'wand':
        return (
          <g transform="translate(296, 134)" stroke={INK} strokeWidth="3" strokeLinejoin="round">
            <line x1="12" y1="74" x2="42" y2="26" strokeWidth="5" strokeLinecap="round" />
            <polygon
              points="44,8 49,21 63,21 52,29 56,42 44,34 32,42 36,29 25,21 39,21"
              fill="#F59E0B"
            />
          </g>
        );
      case 'donut':
        return (
          <g transform="translate(302, 174)" stroke={INK} strokeWidth="3">
            <circle cx="24" cy="24" r="22" fill="#D97706" />
            <circle cx="24" cy="24" r="18" fill="#EC4899" stroke="none" />
            <circle cx="24" cy="24" r="7" fill="#FAF7F2" />
            <line x1="14" y1="14" x2="18" y2="18" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
            <line x1="32" y1="14" x2="36" y2="16" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
            <line x1="26" y1="36" x2="31" y2="34" stroke="#A7F3D0" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case 'lantern':
        return (
          <g transform="translate(304, 166)" stroke={INK} strokeWidth="3" strokeLinejoin="round">
            <path d="M 14 14 Q 24 2 34 14" fill="none" />
            <rect x="10" y="14" width="28" height="36" rx="5" fill="#FDE68A" />
            <rect x="6" y="12" width="36" height="7" rx="3" fill="#475569" />
            <rect x="6" y="48" width="36" height="7" rx="3" fill="#475569" />
            <circle cx="24" cy="32" r="7" fill="#F59E0B" stroke="none" />
          </g>
        );
      case 'guitar':
        return (
          <g transform="translate(292, 146) rotate(14)" stroke={INK} strokeWidth="3">
            <rect x="26" y="-12" width="10" height="44" rx="3" fill="#92400E" />
            <ellipse cx="31" cy="48" rx="18" ry="22" fill="#EA580C" />
            <circle cx="31" cy="46" r="7" fill="#1F2430" />
            <line x1="29" y1="-8" x2="29" y2="56" stroke="#FDE68A" strokeWidth="1.5" />
            <line x1="33" y1="-8" x2="33" y2="56" stroke="#FDE68A" strokeWidth="1.5" />
          </g>
        );
      case 'cactus':
        return (
          <g transform="translate(304, 158)" stroke={INK} strokeWidth="3" strokeLinejoin="round">
            <rect x="17" y="10" width="14" height="36" rx="7" fill="#059669" />
            <path d="M 17 28 L 8 28 L 8 18" fill="none" stroke="#059669" strokeWidth="7" strokeLinecap="round" />
            <path d="M 31 24 L 40 24 L 40 14" fill="none" stroke="#059669" strokeWidth="7" strokeLinecap="round" />
            <polygon points="10,44 38,44 34,64 14,64" fill="#EA580C" />
          </g>
        );
      case 'trophy':
        return (
          <g transform="translate(300, 160)" stroke={INK} strokeWidth="3" strokeLinejoin="round">
            <path d="M 10 14 Q 0 14 2 26 Q 4 34 14 32" fill="none" />
            <path d="M 42 14 Q 52 14 50 26 Q 48 34 38 32" fill="none" />
            <path d="M 12 10 L 40 10 L 36 36 Q 26 44 16 36 Z" fill="#F59E0B" />
            <rect x="22" y="39" width="8" height="12" fill="#F59E0B" />
            <rect x="12" y="50" width="28" height="9" rx="3" fill="#92400E" />
          </g>
        );
    }
  };

  const renderSceneProp = () => {
    switch (monster.sceneProp) {
      case 'none':
        return null;
      case 'floating-hearts':
        return (
          <g fill="#E11D48" opacity="0.8">
            {[
              [64, 78, 1],
              [96, 114, 0.75],
              [344, 88, 0.9],
            ].map(([x, y, s], i) => (
              <path
                key={i}
                transform={`translate(${x}, ${y}) scale(${s})`}
                d="M 0 10 C -14 0, -12 -12, 0 -4 C 12 -12, 14 0, 0 10 Z"
              />
            ))}
          </g>
        );
      case 'lightning':
        return (
          <g fill="#F59E0B" stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
            <polygon points="62,56 46,84 60,84 50,114 78,78 63,78 74,56" />
            <polygon points="348,66 334,90 346,90 338,114 360,84 348,84 358,66" />
          </g>
        );
      case 'sparkles':
        return (
          <g fill="#F59E0B">
            {[
              [58, 76, 12],
              [344, 78, 10],
              [78, 266, 9],
            ].map(([x, y, r], i) => (
              <path
                key={i}
                d={`M ${x} ${y - r} L ${x + r * 0.28} ${y - r * 0.28} L ${x + r} ${y} L ${x + r * 0.28} ${y + r * 0.28} L ${x} ${y + r} L ${x - r * 0.28} ${y + r * 0.28} L ${x - r} ${y} L ${x - r * 0.28} ${y - r * 0.28} Z`}
              />
            ))}
          </g>
        );
      case 'music-notes':
        return (
          <g fill="#7C3AED" stroke="#7C3AED" strokeWidth="3">
            <circle cx="56" cy="96" r="6" />
            <line x1="62" y1="96" x2="62" y2="68" />
            <path d="M 62 68 L 78 62 L 78 88" fill="none" />
            <circle cx="72" cy="90" r="6" />
            <circle cx="344" cy="98" r="6" />
            <line x1="350" y1="98" x2="350" y2="70" />
            <path d="M 350 70 Q 362 74 360 84" fill="none" />
          </g>
        );
      case 'bubbles':
        return (
          <g fill="#FFFFFF" fillOpacity="0.65" stroke="#0891B2" strokeWidth="2.5">
            <circle cx="58" cy="92" r="14" />
            <circle cx="84" cy="64" r="9" />
            <circle cx="348" cy="84" r="12" />
            <circle cx="332" cy="116" r="7" />
          </g>
        );
      case 'butterflies':
        return (
          <g stroke={INK} strokeWidth="2">
            <g transform="translate(64, 86) rotate(-14)">
              <ellipse cx="-8" cy="-4" rx="9" ry="6" fill="#EC4899" />
              <ellipse cx="8" cy="-4" rx="9" ry="6" fill="#EC4899" />
              <ellipse cx="-6" cy="5" rx="6" ry="5" fill="#F59E0B" />
              <ellipse cx="6" cy="5" rx="6" ry="5" fill="#F59E0B" />
              <line x1="0" y1="-10" x2="0" y2="10" strokeWidth="2.5" />
            </g>
            <g transform="translate(342, 92) rotate(16)">
              <ellipse cx="-8" cy="-4" rx="9" ry="6" fill="#38BDF8" />
              <ellipse cx="8" cy="-4" rx="9" ry="6" fill="#38BDF8" />
              <ellipse cx="-6" cy="5" rx="6" ry="5" fill="#A78BFA" />
              <ellipse cx="6" cy="5" rx="6" ry="5" fill="#A78BFA" />
              <line x1="0" y1="-10" x2="0" y2="10" strokeWidth="2.5" />
            </g>
          </g>
        );
      case 'rain-cloud':
        return (
          <g transform="translate(34, 34)">
            <path
              d="M 18 36 C 4 36, 4 16, 20 16 C 24 4, 48 4, 52 16 C 66 16, 66 36, 52 36 Z"
              fill="#94A3B8"
              stroke={INK}
              strokeWidth="3"
            />
            <line x1="20" y1="44" x2="16" y2="56" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" />
            <line x1="35" y1="44" x2="31" y2="56" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" />
            <line x1="50" y1="44" x2="46" y2="56" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 400 360"
      className={`w-full h-auto block select-none ${className}`}
      role="img"
      aria-label={`Doodle creature illustration: ${monster.name}`}
    >
      <defs>
        <clipPath id={clipId}>{renderBodyShape(true)}</clipPath>
      </defs>

      {renderSceneBg()}
      {renderCapeBehind()}
      {renderWingsBehind()}
      {renderLegs()}
      {renderEarsOrHorns()}
      {renderBodyShape(false)}
      {renderPattern()}

      <ellipse
        cx="200"
        cy="226"
        rx="44"
        ry="28"
        fill={monster.bellyColor}
        opacity="0.88"
        clipPath={`url(#${clipId})`}
      />

      {renderArms()}
      {renderAccessory()}
      {renderEyes()}
      {renderMouth()}
      {renderHeadgear()}
      {renderHeldItem()}
      {renderSceneProp()}
    </svg>
  );
}

type Phase = 'briefing' | 'studying' | 'sketching' | 'reveal';
type MonsPlayMode = 'classic' | 'coop';

const COOP_TARGET_MONSTERS = 5;

interface CoopTraitItem {
  key: string;
  label: string;
  value: string;
}

interface CoopMonsterRecord {
  monsterName: string;
  species: string;
  matched: number;
  total: number;
}

interface MonsCoopState {
  targetMonsters: number;
  checkedTraitKeys: string[];
  history: CoopMonsterRecord[];
  finished: boolean;
}

function buildCoopTraitChecklist(m: MonsterSpec): CoopTraitItem[] {
  const fmt = (s: string) =>
    s
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  const colorName = MONSTER_COLOR_NAMES[m.bodyColor] ?? m.bodyColor;

  const items: CoopTraitItem[] = [
    {
      key: 'body',
      label: 'Body Shape & Color',
      value: `${colorName} ${fmt(m.bodyShape)}${m.pattern !== 'none' ? ` (${fmt(m.pattern)})` : ''}`,
    },
    {
      key: 'eyes',
      label: 'Eyes',
      value: `${m.eyeCount} ${m.eyeCount === 1 ? 'Eye' : 'Eyes'} · ${fmt(m.eyeStyle)}`,
    },
    {
      key: 'mouth',
      label: 'Mouth & Expression',
      value: fmt(m.mouth),
    },
    {
      key: 'arms',
      label: 'Arms / Wings',
      value: fmt(m.arms),
    },
    {
      key: 'legs',
      label: 'Legs / Feet',
      value: fmt(m.legs),
    },
  ];

  const extras: string[] = [];
  if (m.headgear !== 'none') extras.push(fmt(m.headgear));
  if (m.earsOrHorns !== 'none') extras.push(fmt(m.earsOrHorns));
  if (m.accessory !== 'none') extras.push(fmt(m.accessory));
  if (m.heldItem !== 'none') extras.push(`Holding ${fmt(m.heldItem)}`);

  if (extras.length > 0) {
    items.push({
      key: 'extras',
      label: 'Accessories & Props',
      value: extras.join(' · '),
    });
  }

  return items;
}

function getMonsCoopRank(accuracyPct: number): {
  title: string;
  subtitle: string;
  bg: string;
  border: string;
  text: string;
} {
  if (accuracyPct >= 85) {
    return {
      title: 'Master Naturalists',
      subtitle: 'Museum-grade composite sketches! Every eye, claw, hat, and goofy prop captured!',
      bg: '#ECFDF5',
      border: '#059669',
      text: '#065F46',
    };
  }
  if (accuracyPct >= 65) {
    return {
      title: 'Forensic Illustrators',
      subtitle: 'Sharp witness calls and crisp teamwork — these critters are positively ID’d!',
      bg: '#F5F3FF',
      border: '#7C3AED',
      text: '#5B21B6',
    };
  }
  if (accuracyPct >= 40) {
    return {
      title: 'Field Sketchers',
      subtitle: 'You nailed the core vibe, even if a few horns, wings, or snacks went missing!',
      bg: '#FFFBEB',
      border: '#D97706',
      text: '#92400E',
    };
  }
  return {
    title: 'Cryptid Blurry',
    subtitle: 'Like a shaky Bigfoot photo — hilariously unrecognizable but unforgettable!',
    bg: '#FFF1F2',
    border: '#E11D48',
    text: '#9F1239',
  };
}

interface SyncedClock {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
}

interface MonsPublicState {
  playMode: MonsPlayMode;
  coop: MonsCoopState;
  round: number;
  phase: Phase;
  witnessId: string | null;
  witnessName: string;
  difficulty: MonsterDifficulty;
  isProcedural: boolean;
  peekTimer: SyncedClock;
  sketchTimer: SyncedClock;
  witnessHasPicked: boolean;
  /** STRICTLY null until phase === 'reveal' so Witness Pick stays secret before voting! */
  witnessPickId: string | null;
  witnessPickName: string | null;
  /** STRICTLY null until phase === 'reveal' */
  revealedMonster: MonsterSpec | null;
}

interface MonsPrivateState {
  isWitness: boolean;
  /** ONLY populated for the Witness during phase === 'studying' */
  monster: MonsterSpec | null;
  /** ONLY populated for the Witness so they can see/edit their own secret pick during sketching */
  myWitnessPickId: string | null;
}

function useLiveSeconds(clock: SyncedClock | null | undefined): number {
  const [secs, setSecs] = useState<number>(clock?.remainingSeconds ?? 0);
  useEffect(() => {
    if (!clock) {
      setSecs(0);
      return;
    }
    if (!clock.running || !clock.endAtMs) {
      setSecs(clock.remainingSeconds);
      return;
    }
    const update = () => {
      setSecs(Math.max(0, Math.ceil((clock.endAtMs! - Date.now()) / 1000)));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [clock?.running, clock?.endAtMs, clock?.remainingSeconds]);
  return secs;
}

function shuffleMonsters(list: MonsterSpec[]): MonsterSpec[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const formatClock = (sec: number) => {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const MonsDRAWsityModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<MonsPublicState, MonsPrivateState>(game.id);
  const { addEntry } = useLeaderboard();

  const [playMode, setPlayMode] = useState<MonsPlayMode>('classic');
  const [coopCheckedTraitKeys, setCoopCheckedTraitKeys] = useState<string[]>([]);
  const [coopHistory, setCoopHistory] = useState<CoopMonsterRecord[]>([]);
  const [coopFinished, setCoopFinished] = useState(false);
  const [savedCoopLeaderboard, setSavedCoopLeaderboard] = useState(false);

  const [difficultyFilter, setDifficultyFilter] = useState<'All' | MonsterDifficulty>('All');
  const [deck, setDeck] = useState<MonsterSpec[]>(() => shuffleMonsters(CURATED_MONSTERS));
  const [deckIdx, setDeckIdx] = useState(0);
  const [customMonster, setCustomMonster] = useState<MonsterSpec | null>(null);
  const [proceduralSerial, setProceduralSerial] = useState(1);

  const [round, setRound] = useState(1);
  const [witnessIndex, setWitnessIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('briefing');
  const [curtainKey, setCurtainKey] = useState(0);

  // 20-second Witness Peek countdown
  const [peekRemaining, setPeekRemaining] = useState(20);
  const [peekEndAtMs, setPeekEndAtMs] = useState<number | null>(null);

  // 2-minute Sketch Artist countdown
  const [sketchDuration, setSketchDuration] = useState(120);
  const [sketchRemaining, setSketchRemaining] = useState(120);
  const [sketchRunning, setSketchRunning] = useState(false);
  const [sketchEndAtMs, setSketchEndAtMs] = useState<number | null>(null);

  // Scoring state
  const [witnessPickId, setWitnessPickId] = useState<string | null>(null);
  const [maskWitnessPick, setMaskWitnessPick] = useState(false);
  const [groupWinnerIds, setGroupWinnerIds] = useState<string[]>([]);
  const [roundAwarded, setRoundAwarded] = useState(false);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const lastPeekSecRef = useRef<number | null>(null);
  const lastSketchSecRef = useRef<number | null>(null);

  const filteredDeck = useMemo(() => {
    if (difficultyFilter === 'All') return deck;
    const subset = deck.filter((m) => m.difficulty === difficultyFilter);
    return subset.length > 0 ? subset : deck;
  }, [deck, difficultyFilter]);

  const currentMonster: MonsterSpec =
    customMonster ?? filteredDeck[deckIdx % filteredDeck.length];

  // In Live Table mode, rotate Witness across connected members (synced with players)
  const activeRoster = useMemo(() => {
    if (sync.isLiveRoom && sync.members.length > 0) {
      return sync.members.map((m) => ({
        id: m.id,
        name: m.name,
        colorId: m.colorId,
      }));
    }
    return players.map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
    }));
  }, [sync.isLiveRoom, sync.members, players]);

  const witnessPlayer =
    activeRoster.length > 0 ? activeRoster[witnessIndex % activeRoster.length] : null;
  const sketchArtists = useMemo(
    () => (witnessPlayer ? activeRoster.filter((p) => p.id !== witnessPlayer.id) : activeRoster),
    [activeRoster, witnessPlayer]
  );

  // 20-Second Witness Peek Timer (drift-free, synced to peekEndAtMs) — auto-hides the creature at 0!
  useEffect(() => {
    if (sync.isGuest) return;
    if (phase !== 'studying' || !peekEndAtMs) {
      lastPeekSecRef.current = null;
      return;
    }
    const tick = () => {
      const next = Math.max(0, Math.ceil((peekEndAtMs - Date.now()) / 1000));
      setPeekRemaining(next);
      if (lastPeekSecRef.current !== null && next < lastPeekSecRef.current) {
        if (next === 0) {
          playBuzzer(soundRef.current);
          setPeekEndAtMs(null);
          setPhase('sketching');
          setSketchRemaining(sketchDuration);
          setSketchRunning(false);
          setSketchEndAtMs(null);
        } else if (next <= 5) {
          playTick(true, soundRef.current);
        } else if (next <= 10) {
          playTick(false, soundRef.current);
        }
      }
      lastPeekSecRef.current = next;
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, phase, peekEndAtMs, sketchDuration]);

  // 2-Minute Sketch Artist Timer (drift-free, synced to sketchEndAtMs)
  useEffect(() => {
    if (sync.isGuest) return;
    if (phase !== 'sketching' || !sketchRunning || !sketchEndAtMs) {
      lastSketchSecRef.current = null;
      return;
    }
    const tick = () => {
      const next = Math.max(0, Math.ceil((sketchEndAtMs - Date.now()) / 1000));
      setSketchRemaining(next);
      if (lastSketchSecRef.current !== null && next < lastSketchSecRef.current) {
        if (next === 0) {
          setSketchRunning(false);
          setSketchEndAtMs(null);
          playBuzzer(soundRef.current);
        } else if (next <= 5) {
          playTick(true, soundRef.current);
        } else if (next <= 10) {
          playTick(false, soundRef.current);
        }
      }
      lastSketchSecRef.current = next;
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, phase, sketchRunning, sketchEndAtMs]);

  const startWitnessSighting = () => {
    setPeekRemaining(20);
    setPeekEndAtMs(Date.now() + 20 * 1000);
    setPhase('studying');
    playChime(soundEnabled);
  };

  const finishSightingEarly = () => {
    setPeekEndAtMs(null);
    setPhase('sketching');
    setSketchRemaining(sketchDuration);
    setSketchRunning(false);
    setSketchEndAtMs(null);
    playClick(soundEnabled);
  };

  const revealMonster = () => {
    setSketchRunning(false);
    setSketchEndAtMs(null);
    setPeekEndAtMs(null);
    setPhase('reveal');
    playChime(soundEnabled);
  };

  const drawNextCurated = () => {
    setCustomMonster(null);
    setDeckIdx((i) => i + 1);
    setPhase('briefing');
    setCurtainKey((k) => k + 1);
    setWitnessPickId(null);
    setMaskWitnessPick(false);
    setGroupWinnerIds([]);
    setRoundAwarded(false);
    setCoopCheckedTraitKeys([]);
    setSketchRunning(false);
    setSketchEndAtMs(null);
    setPeekEndAtMs(null);
    setSketchRemaining(sketchDuration);
    playClick(soundEnabled);
  };

  const spawnInfiniteMonster = () => {
    const nextSerial = proceduralSerial + 1;
    setProceduralSerial(nextSerial);
    setCustomMonster(generateRandomMonster(nextSerial));
    setPhase('briefing');
    setCurtainKey((k) => k + 1);
    setWitnessPickId(null);
    setMaskWitnessPick(false);
    setGroupWinnerIds([]);
    setRoundAwarded(false);
    setCoopCheckedTraitKeys([]);
    setSketchRunning(false);
    setSketchEndAtMs(null);
    setPeekEndAtMs(null);
    playChime(soundEnabled);
  };

  const resetCoopChallenge = () => {
    setCoopCheckedTraitKeys([]);
    setCoopHistory([]);
    setCoopFinished(false);
    setSavedCoopLeaderboard(false);
    setRound(1);
    drawNextCurated();
  };

  const handlePlayModeSwitch = (nextMode: MonsPlayMode) => {
    if (nextMode === playMode) return;
    setPlayMode(nextMode);
    if (nextMode === 'coop') {
      setCoopCheckedTraitKeys([]);
      setCoopHistory([]);
      setCoopFinished(false);
      setSavedCoopLeaderboard(false);
    }
    playClick(soundEnabled);
  };

  const toggleCoopTrait = (traitKey: string) => {
    setCoopCheckedTraitKeys((prev) => {
      const exists = prev.includes(traitKey);
      if (exists) {
        playClick(soundEnabled);
        return prev.filter((k) => k !== traitKey);
      }
      playChime(soundEnabled);
      return [...prev, traitKey];
    });
  };

  const reshuffleDeck = () => {
    setCustomMonster(null);
    setDeck(shuffleMonsters(CURATED_MONSTERS));
    setDeckIdx(0);
    setPhase('briefing');
    setCurtainKey((k) => k + 1);
    setPeekEndAtMs(null);
    setSketchEndAtMs(null);
    playChime(soundEnabled);
  };

  // Host receives Guest Witness actions (start sighting, hide early, set witness pick)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'start-sighting' && phase === 'briefing' && from.id === witnessPlayer?.id) {
        startWitnessSighting();
      } else if (
        type === 'finish-sighting' &&
        phase === 'studying' &&
        from.id === witnessPlayer?.id
      ) {
        finishSightingEarly();
      } else if (type === 'set-witness-pick' && from.id === witnessPlayer?.id) {
        const pid = (payload as { playerId?: string } | undefined)?.playerId;
        if (pid && pid !== witnessPlayer?.id) {
          setWitnessPickId(pid);
          playClick(soundRef.current);
        }
      }
    });
  });

  // Host publishes Live Table state with STRICT ZERO-LEAK PRIVACY!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const witnessPickName =
      witnessPickId ? activeRoster.find((p) => p.id === witnessPickId)?.name ?? null : null;

    const publicState: MonsPublicState = {
      playMode,
      coop: {
        targetMonsters: COOP_TARGET_MONSTERS,
        checkedTraitKeys: phase === 'reveal' ? coopCheckedTraitKeys : [],
        history: coopHistory,
        finished: coopFinished,
      },
      round,
      phase,
      witnessId: witnessPlayer?.id ?? null,
      witnessName: witnessPlayer?.name ?? 'Witness',
      difficulty: currentMonster.difficulty,
      isProcedural: Boolean(customMonster),
      peekTimer: {
        running: phase === 'studying',
        endAtMs: phase === 'studying' ? peekEndAtMs : null,
        remainingSeconds: peekRemaining,
        totalSeconds: 20,
      },
      sketchTimer: {
        running: phase === 'sketching' && sketchRunning,
        endAtMs: phase === 'sketching' && sketchRunning ? sketchEndAtMs : null,
        remainingSeconds: sketchRemaining,
        totalSeconds: sketchDuration,
      },
      witnessHasPicked: Boolean(witnessPickId),
      witnessPickId: phase === 'reveal' ? witnessPickId : null,
      witnessPickName: phase === 'reveal' ? witnessPickName : null,
      // ZERO monster data leaked into publicState until phase === 'reveal'!
      revealedMonster: phase === 'reveal' ? currentMonster : null,
    };

    const privateByMemberId: Record<string, MonsPrivateState> = {};
    sync.members.forEach((m) => {
      const isWitness = Boolean(witnessPlayer && m.id === witnessPlayer.id);
      privateByMemberId[m.id] = {
        isWitness,
        // Monster sent ONLY to Witness AND ONLY during active 20-second sighting!
        monster: isWitness && phase === 'studying' ? currentMonster : null,
        myWitnessPickId: isWitness ? witnessPickId : null,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    playMode,
    coopCheckedTraitKeys,
    coopHistory,
    coopFinished,
    round,
    phase,
    witnessPlayer?.id,
    witnessPlayer?.name,
    currentMonster,
    customMonster,
    peekEndAtMs,
    peekRemaining,
    sketchRunning,
    sketchEndAtMs,
    sketchRemaining,
    sketchDuration,
    witnessPickId,
    activeRoster,
  ]);

  // Guest synchronized countdown hooks
  const guestPeekSecs = useLiveSeconds(sync.publicState?.peekTimer);
  const guestSketchSecs = useLiveSeconds(sync.publicState?.sketchTimer);
  const traits = useMemo(() => describeMonsterTraits(currentMonster), [currentMonster]);
  const coopChecklist = useMemo(() => buildCoopTraitChecklist(currentMonster), [currentMonster]);

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Connecting to Host&apos;s MonsDRAWsity Doodle Card…
          </h3>
          <p className="text-sm text-[#525B6E]">
            Grab a whiteboard and colored markers! The round will appear right here automatically.
          </p>
        </div>
      );
    }

    const amWitness = Boolean(priv?.isWitness || (sync.me && pub.witnessId === sync.me.id));
    const guestTraits = pub.revealedMonster ? describeMonsterTraits(pub.revealedMonster) : [];
    const guestCoopChecklist = pub.revealedMonster
      ? buildCoopTraitChecklist(pub.revealedMonster)
      : [];
    const guestArtists = sync.members.filter((m) => m.id !== pub.witnessId);
    const isGuestCoop = pub.playMode === 'coop';
    const guestCoop = pub.coop ?? {
      targetMonsters: COOP_TARGET_MONSTERS,
      checkedTraitKeys: [],
      history: [],
      finished: false,
    };

    const guestLiveMatched =
      guestCoop.history.reduce((s, r) => s + r.matched, 0) +
      (!guestCoop.finished && pub.phase === 'reveal' ? guestCoop.checkedTraitKeys.length : 0);
    const guestLiveTotal =
      guestCoop.history.reduce((s, r) => s + r.total, 0) +
      (!guestCoop.finished && pub.phase === 'reveal' ? guestCoopChecklist.length : 0);
    const guestAccuracyPct =
      guestLiveTotal > 0 ? Math.round((guestLiveMatched / guestLiveTotal) * 100) : 0;
    const guestCoopRank = getMonsCoopRank(guestAccuracyPct);

    return (
      <div className="space-y-5">
        {/* Guest Live Status Bar */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isGuestCoop && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                <ClipboardCheck className="w-3.5 h-3.5" />
                Co-op Composite · Monster{' '}
                {Math.min(guestCoop.history.length + (guestCoop.finished ? 0 : 1), guestCoop.targetMonsters)}{' '}
                / {guestCoop.targetMonsters}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Live Table · Round {pub.round}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              <Eye className="w-3.5 h-3.5" />
              Witness: {pub.witnessName}
              {amWitness ? ' (You!)' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Trophy className="w-3.5 h-3.5" />
            Scoreboard
          </button>
        </div>

        {/* Guest Co-op HUD & Finish Banner */}
        {isGuestCoop && (
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                  Monsters
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {guestCoop.history.length} / {guestCoop.targetMonsters}
                </div>
              </div>
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                  Traits Matched
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {guestLiveMatched}
                  <span className="text-sm font-bold text-[#525B6E]"> / {guestLiveTotal}</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                  Accuracy
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {guestLiveTotal > 0 ? `${guestAccuracyPct}%` : '—'}
                </div>
              </div>
            </div>

            {guestCoop.finished && (
              <div
                className="rounded-2xl border-2 p-5 text-center space-y-1.5"
                style={{ backgroundColor: guestCoopRank.bg, borderColor: guestCoopRank.border }}
              >
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider"
                  style={{ color: guestCoopRank.text }}
                >
                  <Trophy className="w-4 h-4" />
                  5-Monster Composite Complete • {guestAccuracyPct}% Accuracy ({guestLiveMatched}/
                  {guestLiveTotal} traits)
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  {guestCoopRank.title}
                </h3>
                <p className="text-sm text-[#525B6E]">{guestCoopRank.subtitle}</p>
              </div>
            )}
          </div>
        )}

        {/* GUEST PHASE: BRIEFING */}
        {pub.phase === 'briefing' && (
          <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-4">
            {amWitness ? (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                  <Eye className="w-3.5 h-3.5" />
                  You Are the Witness! · {pub.difficulty}
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  Ready for Your 20-Second Sighting?
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  The silly doodle creature will appear <strong>ONLY on your phone</strong> for 20
                  seconds, then auto-hide automatically!
                </p>
                <button
                  type="button"
                  onClick={() => sync.sendAction('start-sighting')}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl font-extrabold text-base text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-md transition"
                >
                  <Eye className="w-5 h-5" />
                  Start My 20-Second Sighting!
                </button>
              </>
            ) : (
              <>
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] flex items-center justify-center">
                  <Palette className="w-7 h-7" />
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  Grab Your Whiteboard &amp; Colored Markers!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  Waiting for <strong>{pub.witnessName}</strong> to begin their secret 20-second
                  doodle sighting on their phone.
                </p>
              </>
            )}
          </div>
        )}

        {/* GUEST PHASE: 20-SECOND SIGHTING */}
        {pub.phase === 'studying' && (
          amWitness && priv?.monster ? (
            <div className="cardstock-card rounded-2xl overflow-hidden border-2 border-[#7C3AED]">
              <div className="bg-[#F5F3FF] px-5 py-3.5 border-b border-[#DDD6FE] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#6D28D9] text-white">
                    <Eye className="w-3.5 h-3.5" />
                    Your Eyes Only!
                  </span>
                  <span className="font-display font-bold text-[#1F2430] text-base">
                    {priv.monster.name}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-display text-2xl font-extrabold tabular-nums ${
                      guestPeekSecs <= 5 ? 'text-[#BE123C]' : 'text-[#5B21B6]'
                    }`}
                  >
                    {guestPeekSecs}s
                  </span>
                  <button
                    type="button"
                    onClick={() => sync.sendAction('finish-sighting')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Hide Early
                  </button>
                </div>
              </div>
              <div className="h-2.5 w-full bg-[#EDE9FE]">
                <div
                  className={`h-full transition-all duration-300 ease-linear ${
                    guestPeekSecs <= 5 ? 'bg-[#E11D48]' : 'bg-[#7C3AED]'
                  }`}
                  style={{ width: `${(guestPeekSecs / 20) * 100}%` }}
                />
              </div>
              <div className="p-4 sm:p-6 bg-white flex flex-col items-center">
                <div className="w-full max-w-lg rounded-2xl overflow-hidden border-2 border-[#E5DFD3]">
                  <MonsterSvg monster={priv.monster} />
                </div>
                <p className="mt-3 text-xs font-semibold text-[#525B6E]">
                  Auto-locks at 0s — memorize colors, shape, eyes, hat, limbs &amp; props!
                </p>
              </div>
            </div>
          ) : (
            <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Lock className="w-3.5 h-3.5" />
                Sighting in Progress
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {pub.witnessName} is memorizing the doodle creature…
              </h3>
              <div className="font-display text-5xl font-extrabold tabular-nums text-[#5B21B6]">
                {guestPeekSecs}s
              </div>
              <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                Grab your whiteboards &amp; colored markers — sketching begins the instant the
                countdown hits zero!
              </p>
            </div>
          )
        )}

        {/* GUEST PHASE: 2-MINUTE SKETCHING */}
        {pub.phase === 'sketching' && (
          <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
              <Timer className="w-3.5 h-3.5" />
              2-Minute Sketching Frenzy
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
              {amWitness ? 'Describe It From Memory!' : 'Sketch What the Witness Describes!'}
            </h3>
            <div className="py-5 px-4 rounded-2xl bg-[#FAF7F2] border-2 border-[#E5DFD3]">
              <div
                className={`font-display text-6xl font-extrabold tabular-nums ${
                  guestSketchSecs <= 10 ? 'text-[#BE123C]' : 'text-[#1F2430]'
                }`}
              >
                {formatClock(guestSketchSecs)}
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#525B6E] mt-1">
                {guestSketchSecs === 0
                  ? 'Markers Down! Hold Up Your Whiteboards!'
                  : pub.sketchTimer.running
                    ? 'Synced Live Timer Running'
                    : 'Waiting for Host to Start Timer'}
              </p>
            </div>

            {!isGuestCoop && amWitness && guestArtists.length > 0 && (
              <div className="text-left rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
                  Tap Your Secret Witness Pick (before reveal!)
                </p>
                <div className="flex flex-wrap gap-2">
                  {guestArtists.map((m) => {
                    const selected = priv?.myWitnessPickId === m.id;
                    const c = getMarkerColor(m.colorId);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => sync.sendAction('set-witness-pick', { playerId: m.id })}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border-2 transition ${
                          selected
                            ? 'text-white shadow-sm'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                        style={
                          selected
                            ? { backgroundColor: c.buttonBg, borderColor: c.buttonBg }
                            : undefined
                        }
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: selected ? '#FFFFFF' : c.hex }}
                        />
                        {m.name}
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* GUEST PHASE: DRAMATIC SIMULTANEOUS REVEAL */}
        {pub.phase === 'reveal' && pub.revealedMonster && (
          <div className="cardstock-card rounded-2xl overflow-hidden">
            <div className="bg-[#ECFDF5] px-5 py-3.5 border-b border-[#A7F3D0] flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                  Official Doodle Creature Reveal — Compare Whiteboards!
                </span>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  {pub.revealedMonster.name}
                </h3>
                <p className="text-xs font-semibold text-[#525B6E]">
                  {pub.revealedMonster.species}
                </p>
              </div>
              {!isGuestCoop && pub.witnessPickName && (
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                  Witness Pick: {pub.witnessPickName}
                </span>
              )}
            </div>

            <div className="p-4 sm:p-6 bg-white space-y-4">
              <div className="max-w-lg mx-auto rounded-2xl overflow-hidden border-2 border-[#E5DFD3]">
                <MonsterSvg monster={pub.revealedMonster} />
              </div>

              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-4 py-3 text-center">
                <p className="text-sm font-medium text-[#1F2430] italic">
                  &ldquo;{pub.revealedMonster.witnessNote}&rdquo;
                </p>
              </div>

              {isGuestCoop ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
                      Live Co-op Trait Checklist ({guestCoop.checkedTraitKeys.length}/
                      {guestCoopChecklist.length} Matched)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {guestCoopChecklist.map((item) => {
                      const checked = guestCoop.checkedTraitKeys.includes(item.key);
                      return (
                        <div
                          key={item.key}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 text-xs ${
                            checked
                              ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                              : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#1F2430]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">
                              {item.label}
                            </div>
                            <div className="font-bold truncate">{item.value}</div>
                          </div>
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 font-extrabold ${
                              checked
                                ? 'bg-[#047857] text-white'
                                : 'bg-white border border-[#D3C9B8] text-[#6B7280]'
                            }`}
                          >
                            {checked ? <Check className="w-3.5 h-3.5" /> : '·'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap justify-center gap-1.5">
                  {guestTraits.map((t) => (
                    <span
                      key={t.label}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-white border border-[#E5DFD3] text-[#1F2430]"
                    >
                      <span className="font-bold text-[#525B6E]">{t.label}:</span>
                      <span className="font-extrabold">{t.value}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const toggleGroupWinner = (playerId: string) => {
    setGroupWinnerIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
    playClick(soundEnabled);
  };

  const credibleWitnessEarned =
    Boolean(witnessPlayer && witnessPickId && groupWinnerIds.includes(witnessPickId));

  const commitRoundScores = () => {
    if (roundAwarded) return;
    groupWinnerIds.forEach((id) => {
      awardPoints(id, 1, `MonsDRAWsity R${round} Group Vote`);
    });
    if (witnessPickId) {
      awardPoints(witnessPickId, 1, `MonsDRAWsity R${round} Witness Pick`);
    }
    if (credibleWitnessEarned && witnessPlayer) {
      awardPoints(witnessPlayer.id, 1, `MonsDRAWsity R${round} Credible Witness`);
    }
    setRoundAwarded(true);
    playChime(soundEnabled);
  };

  const advanceNextRound = () => {
    setRound((r) => r + 1);
    if (activeRoster.length > 0) {
      setWitnessIndex((w) => (w + 1) % activeRoster.length);
    }
    drawNextCurated();
  };

  const commitCoopMonsterAndContinue = (finishNow: boolean, useRandomNext = false) => {
    const rec: CoopMonsterRecord = {
      monsterName: currentMonster.name,
      species: currentMonster.species,
      matched: coopCheckedTraitKeys.length,
      total: coopChecklist.length,
    };
    const nextHistory = [...coopHistory, rec];
    setCoopHistory(nextHistory);

    if (finishNow || nextHistory.length >= COOP_TARGET_MONSTERS) {
      setCoopFinished(true);
      playChime(soundEnabled);
      window.setTimeout(() => playChime(soundEnabled), 220);
      return;
    }

    setRound((r) => r + 1);
    if (activeRoster.length > 0) {
      setWitnessIndex((w) => (w + 1) % activeRoster.length);
    }
    if (useRandomNext) {
      spawnInfiniteMonster();
    } else {
      drawNextCurated();
    }
  };

  const coopLiveMatched =
    coopHistory.reduce((sum, r) => sum + r.matched, 0) +
    (!coopFinished && phase === 'reveal' ? coopCheckedTraitKeys.length : 0);
  const coopLiveTotal =
    coopHistory.reduce((sum, r) => sum + r.total, 0) +
    (!coopFinished && phase === 'reveal' ? coopChecklist.length : 0);
  const coopAccuracyPct =
    coopLiveTotal > 0 ? Math.round((coopLiveMatched / coopLiveTotal) * 100) : 0;
  const coopRank = getMonsCoopRank(coopAccuracyPct);

  const handleSaveCoopLeaderboard = () => {
    if (savedCoopLeaderboard) return;
    const roster =
      activeRoster.length > 0 ? activeRoster.map((p) => p.name) : ['Composite Sketch Team'];
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: roster.map((name) => ({
        name,
        score: coopLiveMatched,
        isWinner: coopAccuracyPct >= 65,
      })),
      teamOrGroupScore: coopLiveMatched,
      denominator: coopLiveTotal || undefined,
      details: {
        mode: 'Co-op: Composite Sketch',
        monstersCompleted: coopHistory.length,
        accuracyPct: coopAccuracyPct,
      },
      comment: `5-Monster Composite: ${coopAccuracyPct}% accuracy (${coopLiveMatched}/${coopLiveTotal} traits) — ${coopRank.title}`,
    });
    setSavedCoopLeaderboard(true);
    playChime(soundEnabled);
  };

  // In Live Table mode, Host plays fairly: if a Guest is the Witness, Host NEVER sees the monster before Reveal!
  const hostIsWitness =
    !sync.isLiveRoom || Boolean(sync.me && witnessPlayer && witnessPlayer.id === sync.me.id);
  const hostVisibleMonster =
    !sync.isLiveRoom ? currentMonster : sync.myPrivate?.monster ?? null;

  return (
    <div className="space-y-5">
      {/* Top Control, Play Mode Toggle & Round Strip */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => handlePlayModeSwitch('classic')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                playMode === 'classic'
                  ? 'bg-[#6D28D9] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Classic Competitive
            </button>
            <button
              type="button"
              onClick={() => handlePlayModeSwitch('coop')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                playMode === 'coop'
                  ? 'bg-[#6D28D9] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Co-op: Composite Sketch
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={spawnInfiniteMonster}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Infinite Goofy Creature
            </button>
            <button
              type="button"
              onClick={drawNextCurated}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />
              Skip Creature
            </button>
            <button
              type="button"
              onClick={reshuffleDeck}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              title="Reshuffle all 64 curated doodle creatures"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5DFD3]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
              {playMode === 'coop'
                ? `Monster ${Math.min(coopHistory.length + (coopFinished ? 0 : 1), COOP_TARGET_MONSTERS)} of ${COOP_TARGET_MONSTERS}`
                : `Round ${round}`}
            </span>
            {sync.isLiveRoom && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                Live · {sync.members.length}
              </span>
            )}
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              {customMonster
                ? 'Infinite Goofy Creature'
                : `Doodle Creature #${(deckIdx % filteredDeck.length) + 1} of ${filteredDeck.length}`}
            </span>
            {witnessPlayer && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Eye className="w-3.5 h-3.5" />
                Witness: {witnessPlayer.name}
              </span>
            )}
          </div>
          {playMode === 'coop' && (
            <button
              type="button"
              onClick={resetCoopChallenge}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset 5-Monster Run
            </button>
          )}
        </div>

        {/* Co-op 5-Monster Composite Team HUD */}
        {playMode === 'coop' && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                  Monsters Logged
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {coopHistory.length} / {COOP_TARGET_MONSTERS}
                </div>
              </div>
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                  Traits Matched
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {coopLiveMatched}
                  <span className="text-sm font-bold text-[#525B6E]"> / {coopLiveTotal}</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                  Monster Accuracy
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {coopLiveTotal > 0 ? `${coopAccuracyPct}%` : '—'}
                </div>
              </div>
            </div>

            {/* 5-Monster Progress Slots */}
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: COOP_TARGET_MONSTERS }).map((_, idx) => {
                const rec = coopHistory[idx];
                const isCurrent = !coopFinished && idx === coopHistory.length;
                const pct = rec && rec.total > 0 ? Math.round((rec.matched / rec.total) * 100) : null;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl px-2 py-2 text-center border text-[11px] font-extrabold ${
                      rec
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                        : isCurrent
                          ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#6B7280]'
                    }`}
                  >
                    <div>#{idx + 1}</div>
                    <div className="text-[10px] font-bold truncate">
                      {rec ? `${rec.matched}/${rec.total} (${pct}%)` : isCurrent ? 'Active' : 'Next'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Co-op 5-Monster Finish / Rank Banner */}
      {playMode === 'coop' && coopFinished && (
        <div
          className="rounded-2xl border-2 p-5 sm:p-6 text-center space-y-3 shadow-sm"
          style={{ backgroundColor: coopRank.bg, borderColor: coopRank.border }}
        >
          <div
            className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider"
            style={{ color: coopRank.text }}
          >
            <Trophy className="w-4 h-4" />
            Composite Sketch Challenge Complete • {coopAccuracyPct}% Accuracy ({coopLiveMatched}/
            {coopLiveTotal} Traits)
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {coopRank.title}
          </h3>
          <p className="text-sm text-[#525B6E] max-w-lg mx-auto">{coopRank.subtitle}</p>

          {coopHistory.length > 0 && (
            <div className="max-w-lg mx-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-left pt-1">
              {coopHistory.map((rec, idx) => (
                <div
                  key={`${rec.monsterName}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white/90 border border-[#E5DFD3] text-xs"
                >
                  <span className="font-bold text-[#1F2430] truncate">
                    {idx + 1}. {rec.monsterName}
                  </span>
                  <span className="font-extrabold text-[#047857] shrink-0 tabular-nums">
                    {rec.matched}/{rec.total} ({Math.round((rec.matched / Math.max(1, rec.total)) * 100)}
                    %)
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveCoopLeaderboard}
              disabled={savedCoopLeaderboard}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs transition ${
                savedCoopLeaderboard
                  ? 'bg-white text-[#065F46] border border-[#A7F3D0] cursor-default'
                  : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-sm'
              }`}
            >
              <BookmarkCheck className="w-4 h-4" />
              {savedCoopLeaderboard ? 'Saved to Leaderboard' : 'Save to Leaderboard'}
            </button>
            <button
              type="button"
              onClick={resetCoopChallenge}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-xs text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition"
            >
              <RotateCcw className="w-4 h-4" />
              Start New 5-Monster Challenge
            </button>
          </div>
        </div>
      )}

      {/* 4-Step Round Phase Indicator */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
        {(
          [
            { id: 'briefing', label: '1. Witness Briefing' },
            { id: 'studying', label: '2. 20s Sighting' },
            {
              id: 'sketching',
              label: playMode === 'coop' ? '3. 2m Team Sketch' : '3. 2m Sketch & Pick',
            },
            {
              id: 'reveal',
              label: playMode === 'coop' ? '4. Reveal & Trait Checklist' : '4. Reveal & Vote',
            },
          ] as const
        ).map((step) => {
          const active = phase === step.id;
          return (
            <span
              key={step.id}
              className={`px-2.5 py-1 rounded-lg border ${
                active
                  ? 'bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]'
                  : 'bg-[#FAF7F2] text-[#6B7280] border-[#E5DFD3]'
              }`}
            >
              {step.label}
            </span>
          );
        })}
      </div>

      {/* PHASE 1: BRIEFING & WITNESS PRIVACY CURTAIN */}
      {phase === 'briefing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8">
            {sync.isLiveRoom && !hostIsWitness ? (
              /* Live Table where a GUEST is the Witness: Host plays fairly as a Sketch Artist! */
              <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-4">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] flex items-center justify-center">
                  <Radio className="w-7 h-7" />
                </div>
                <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  Zero-Peek Live Table Mode
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  {witnessPlayer?.name} Is the Witness on Their Phone!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  The doodle creature stays hidden from your screen so you can sketch fairly too!{' '}
                  <strong>{witnessPlayer?.name}</strong> can tap{' '}
                  <strong>Start 20-Second Sighting</strong> on their phone, or you can trigger it
                  for them below.
                </p>
                <button
                  type="button"
                  onClick={startWitnessSighting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-extrabold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition"
                >
                  <Eye className="w-4 h-4" />
                  Send Creature to {witnessPlayer?.name}&apos;s Phone (20s)
                </button>
              </div>
            ) : (
              <PrivacyCurtain
                mode="tap"
                playerName={witnessPlayer?.name}
                markerColorId={witnessPlayer?.colorId ?? 'plum'}
                resetKey={curtainKey}
                title={
                  witnessPlayer
                    ? sync.isLiveRoom
                      ? `You Are the Witness (${witnessPlayer.name})`
                      : `Hand Device to ${witnessPlayer.name} (Witness)`
                    : 'Hand Device to the Witness'
                }
                subtitle="Sketch Artists look away! Once the Witness opens this card and starts the 20-second sighting, the silly creature will vanish automatically."
                revealLabel="Open Witness Briefing"
                doneLabel="Close Without Viewing"
              >
                <div className="text-center py-4 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE] text-xs font-extrabold uppercase tracking-wider">
                    <Palette className="w-3.5 h-3.5" />
                    Doodle Card Ready · {currentMonster.difficulty} Difficulty
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                    Ready for Your 20-Second Sighting?
                  </h3>
                  <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                    Memorize the <strong>colors</strong>, <strong>body shape</strong>,{' '}
                    <strong>eye count</strong>, <strong>limbs</strong>, and{' '}
                    <strong>silly props</strong>. The image auto-hides the moment 20 seconds runs
                    out!
                  </p>
                  <button
                    type="button"
                    onClick={startWitnessSighting}
                    className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl font-extrabold text-base text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-md transition active:scale-[0.98]"
                  >
                    <Eye className="w-5 h-5" />
                    Start 20-Second Sighting!
                  </button>
                </div>
              </PrivacyCurtain>
            )}
          </div>

          {/* Setup Sidebar */}
          <div className="lg:col-span-4 cardstock-card rounded-2xl p-5 space-y-5">
            <div>
              <h3 className="font-display text-base font-bold text-[#1F2430] mb-2">
                Choose Active Witness
              </h3>
              {activeRoster.length === 0 ? (
                <p className="text-xs text-[#525B6E]">
                  Add players in the Scorekeeper to rotate the Witness automatically.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeRoster.map((p, idx) => {
                    const active = idx === witnessIndex % activeRoster.length;
                    const c = getMarkerColor(p.colorId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setWitnessIndex(idx);
                          setCurtainKey((k) => k + 1);
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                          active
                            ? 'text-white shadow-sm'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                        style={
                          active
                            ? { backgroundColor: c.buttonBg, borderColor: c.buttonBg }
                            : undefined
                        }
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: active ? '#FFFFFF' : c.hex }}
                        />
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#E5DFD3]">
              <h3 className="font-display text-base font-bold text-[#1F2430] mb-2">
                Doodle Creature Deck
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {(['All', 'Classic', 'Wild', 'Chaos'] as const).map((tier) => {
                  const active = difficultyFilter === tier && !customMonster;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        setCustomMonster(null);
                        setDifficultyFilter(tier);
                        setDeckIdx(0);
                        playClick(soundEnabled);
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'bg-[#1F2430] text-white border-[#1F2430]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                      }`}
                    >
                      {tier === 'All' ? `All (${CURATED_MONSTERS.length})` : tier}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5DFD3] text-xs text-[#525B6E] space-y-1.5">
              <p className="font-bold text-[#1F2430]">Colored Marker Tip:</p>
              <p>
                Put the rainbow pack of markers in the center! Every silly critter features
                multiple bright colors and goofy props to test the Witness&apos;s memory.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2: 20-SECOND LIVE WITNESS SIGHTING */}
      {phase === 'studying' && (
        hostIsWitness && hostVisibleMonster ? (
          <div className="cardstock-card rounded-2xl overflow-hidden border-2 border-[#7C3AED]">
            <div className="bg-[#F5F3FF] px-5 py-3.5 border-b border-[#DDD6FE] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#6D28D9] text-white">
                  <Eye className="w-3.5 h-3.5" />
                  Witness Eyes Only!
                </span>
                <span className="font-display font-bold text-[#1F2430] text-base">
                  {hostVisibleMonster.name}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`font-display text-2xl font-extrabold tabular-nums ${
                    peekRemaining <= 5 ? 'text-[#BE123C]' : 'text-[#5B21B6]'
                  }`}
                >
                  {peekRemaining}s
                </span>
                <button
                  type="button"
                  onClick={finishSightingEarly}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  Hide Early
                </button>
              </div>
            </div>

            <div className="h-2.5 w-full bg-[#EDE9FE]">
              <div
                className={`h-full transition-all duration-1000 ease-linear ${
                  peekRemaining <= 5 ? 'bg-[#E11D48]' : 'bg-[#7C3AED]'
                }`}
                style={{ width: `${(peekRemaining / 20) * 100}%` }}
              />
            </div>

            <div className="p-4 sm:p-6 bg-white flex flex-col items-center">
              <div className="w-full max-w-lg rounded-2xl overflow-hidden border-2 border-[#E5DFD3] shadow-inner">
                <MonsterSvg monster={hostVisibleMonster} />
              </div>
              <p className="mt-3 text-xs font-semibold text-[#525B6E]">
                Auto-locks when the countdown hits 0 — memorize colors, eyes, hat, limbs &amp; props!
              </p>
            </div>
          </div>
        ) : (
          /* Host is NOT the Witness in Live Table: Host does NOT see the monster! */
          <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center space-y-4 border-2 border-[#7C3AED]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              <Lock className="w-3.5 h-3.5" />
              Hidden From Your Screen — {witnessPlayer?.name} Is Studying!
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
              Grab Your Whiteboard &amp; Colored Markers!
            </h3>
            <div className="font-display text-6xl font-extrabold tabular-nums text-[#5B21B6]">
              {peekRemaining}s
            </div>
            <button
              type="button"
              onClick={finishSightingEarly}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <EyeOff className="w-3.5 h-3.5" />
              End Sighting Early
            </button>
          </div>
        )
      )}

      {/* PHASE 3: 2-MINUTE SKETCHING FRENZY & SECRET WITNESS PICK */}
      {phase === 'sketching' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 2-Minute Sketch Timer */}
          <div className="lg:col-span-7 cardstock-card rounded-2xl p-6 text-center flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] mb-3">
                <Lock className="w-3.5 h-3.5" />
                Creature Hidden — Describe From Memory!
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                Sketch Artists, Grab Your Markers!
              </h3>
              <p className="text-sm text-[#525B6E] mt-1">
                {witnessPlayer ? `${witnessPlayer.name}` : 'The Witness'} describes the creature
                verbally — <strong>no hand gestures or miming!</strong> Artists may ask questions.
              </p>
            </div>

            <div className="my-6 py-6 px-4 rounded-2xl bg-[#FAF7F2] border-2 border-[#E5DFD3]">
              <div
                className={`font-display text-6xl sm:text-7xl font-extrabold tabular-nums tracking-tight ${
                  sketchRemaining <= 10 ? 'text-[#BE123C]' : 'text-[#1F2430]'
                }`}
              >
                {formatClock(sketchRemaining)}
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#525B6E] mt-2">
                {sketchRemaining === 0
                  ? 'Markers Down! Hold Up Your Whiteboards!'
                  : sketchRunning
                    ? 'Sketching in Progress...'
                    : '2-Minute Sketch Artist Timer'}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {!sketchRunning ? (
                  <button
                    type="button"
                    onClick={() => {
                      const nextSecs = sketchRemaining === 0 ? sketchDuration : sketchRemaining;
                      setSketchRemaining(nextSecs);
                      setSketchEndAtMs(Date.now() + nextSecs * 1000);
                      setSketchRunning(true);
                      playChime(soundEnabled);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {sketchRemaining < sketchDuration && sketchRemaining > 0
                      ? 'Resume 2m Timer'
                      : 'Start 2-Minute Timer'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSketchRunning(false);
                      setSketchEndAtMs(null);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition"
                  >
                    <Pause className="w-4 h-4 fill-current" />
                    Pause
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSketchRunning(false);
                    setSketchEndAtMs(null);
                    setSketchRemaining(sketchDuration);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSketchRemaining((r) => r + 30);
                    if (sketchRunning && sketchEndAtMs) {
                      setSketchEndAtMs(sketchEndAtMs + 30 * 1000);
                    }
                    playClick(soundEnabled);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-3 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                  title="Add 30 extra seconds to this round only"
                >
                  <Timer className="w-3.5 h-3.5 text-[#2563EB]" />
                  +30s
                </button>
              </div>

              <div className="mt-3 flex items-center justify-center gap-1.5">
                {[90, 120, 150].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setSketchRunning(false);
                      setSketchEndAtMs(null);
                      setSketchDuration(sec);
                      setSketchRemaining(sec);
                      playClick(soundEnabled);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      sketchDuration === sec
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {formatClock(sec)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={revealMonster}
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl font-extrabold text-base text-white bg-[#047857] hover:bg-[#065F46] shadow-md transition"
            >
              <Eye className="w-5 h-5" />
              Reveal Silly Creature for Comparison!
            </button>
          </div>

          {/* Right Sidebar: Co-op Composite Guide OR Classic Secret Witness Pick */}
          {playMode === 'coop' ? (
            <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Co-op Composite Briefing
                </div>
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Work Together to Nail Every Trait!
                </h3>
                <p className="text-xs text-[#525B6E]">
                  No voting against each other! All Sketch Artists draw at once — ask the Witness
                  targeted questions to make sure your combined sketches capture all 6 details:
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    '1. Body Shape, Color & Pattern',
                    '2. Eye Count & Style',
                    '3. Mouth & Expression',
                    '4. Arms or Wings',
                    '5. Legs, Feet or Wheels',
                    '6. Hats, Horns, Outfits & Held Props',
                  ].map((cue) => (
                    <div
                      key={cue}
                      className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]"
                    >
                      {cue}
                    </div>
                  ))}
                </div>
              </div>
              <div className="pt-3 border-t border-[#E5DFD3] text-xs text-[#525B6E]">
                When time is up, reveal the creature and check off every trait your team accurately
                captured for <strong>+1 pt each</strong>!
              </div>
            </div>
          ) : (
          <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F2430] mb-1">
                Witness&apos;s Secret Pick
              </h3>
              <p className="text-xs text-[#525B6E] mb-4">
                When boards go up — <strong>before</strong> revealing the silly creature —{' '}
                {witnessPlayer ? witnessPlayer.name : 'the Witness'} taps the artist whose sketch
                looks closest to their memory!
              </p>

              {sketchArtists.length === 0 ? (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-xs text-[#525B6E]">
                  Add players in the Scorekeeper drawer to track Witness Picks &amp; Group Votes!
                </div>
              ) : !hostIsWitness ? (
                <div className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] p-4 text-center space-y-1.5">
                  <Lock className="w-5 h-5 text-[#6D28D9] mx-auto" />
                  <p className="text-sm font-bold text-[#1F2430]">
                    {witnessPickId
                      ? `${witnessPlayer?.name} Locked Their Secret Pick!`
                      : `Waiting for ${witnessPlayer?.name}'s Secret Pick`}
                  </p>
                  <p className="text-xs text-[#525B6E]">
                    Kept hidden on {witnessPlayer?.name}&apos;s phone until the Reveal so everyone
                    votes fairly!
                  </p>
                </div>
              ) : maskWitnessPick && witnessPickId ? (
                <div className="rounded-xl bg-[#F5F3FF] border-2 border-[#7C3AED] p-5 text-center space-y-3">
                  <Lock className="w-6 h-6 text-[#6D28D9] mx-auto" />
                  <div>
                    <p className="font-display text-base font-extrabold text-[#1F2430]">
                      Secret Witness Pick Locked!
                    </p>
                    <p className="text-xs text-[#525B6E] mt-0.5">
                      Hidden from the table until you reveal the creature.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMaskWitnessPick(false)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#FAF7F2] transition"
                  >
                    Show / Change Pick
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {sketchArtists.map((p) => {
                    const selected = witnessPickId === p.id;
                    const color = getMarkerColor(p.colorId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setWitnessPickId(p.id);
                          setMaskWitnessPick(true);
                          playClick(soundEnabled);
                        }}
                        className={`w-full flex items-center justify-between gap-2 p-3 rounded-xl border-2 text-left transition ${
                          selected
                            ? 'bg-[#F5F3FF] border-[#7C3AED] shadow-sm'
                            : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: color.hex }}
                          />
                          <span className="font-bold text-sm text-[#1F2430] truncate">
                            {p.name}
                          </span>
                        </div>
                        {selected ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#6D28D9] text-white">
                            <Check className="w-3.5 h-3.5" />
                            Picked
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-[#6B7280]">Select</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-[#E5DFD3] text-xs text-[#525B6E]">
              <strong>Credible Witness Bonus:</strong> If the Witness&apos;s pick matches the group
              vote winner after the reveal, the Witness earns <strong>+1 pt</strong> too!
            </div>
          </div>
          )}
        </div>
      )}

      {/* PHASE 4: DRAMATIC REVEAL & VOTE-TO-SCORE */}
      {phase === 'reveal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Revealed Monster Showcase */}
          <div className="lg:col-span-7 cardstock-card rounded-2xl overflow-hidden">
            <div className="bg-[#ECFDF5] px-5 py-3.5 border-b border-[#A7F3D0] flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                  Official Doodle Creature Comparison
                </span>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430] leading-tight">
                  {currentMonster.name}
                </h3>
                <p className="text-xs font-semibold text-[#525B6E]">{currentMonster.species}</p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-white text-[#065F46] border border-[#A7F3D0]">
                {currentMonster.difficulty}
              </span>
            </div>

            <div className="p-4 sm:p-5 bg-white">
              <div className="rounded-2xl overflow-hidden border-2 border-[#E5DFD3]">
                <MonsterSvg monster={currentMonster} />
              </div>

              <div className="mt-4 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#6B7280] mb-1">
                  Storybook Note
                </p>
                <p className="text-sm font-medium text-[#1F2430] italic">
                  &ldquo;{currentMonster.witnessNote}&rdquo;
                </p>
              </div>

              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E] mb-2">
                  Did Everyone Remember These Details?
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {traits.map((t) => (
                    <span
                      key={t.label}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-white border border-[#E5DFD3] text-[#1F2430]"
                    >
                      <span className="font-bold text-[#525B6E]">{t.label}:</span>
                      <span className="font-extrabold">{t.value}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Co-op Trait Checklist OR Classic Vote & Award Points */}
          {playMode === 'coop' ? (
            <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Creature Trait Checklist (+1 pt each)
                    </span>
                    <h3 className="font-display text-lg font-bold text-[#1F2430]">
                      Check Every Trait Your Team Nailed!
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] tabular-nums">
                    {coopCheckedTraitKeys.length} / {coopChecklist.length} (
                    {coopChecklist.length > 0
                      ? Math.round((coopCheckedTraitKeys.length / coopChecklist.length) * 100)
                      : 0}
                    %)
                  </span>
                </div>

                <p className="text-xs text-[#525B6E]">
                  Compare everyone&apos;s whiteboards to <strong>{currentMonster.name}</strong> and
                  check off each trait captured across your combined sketches!
                </p>

                <div className="space-y-2">
                  {coopChecklist.map((item) => {
                    const checked = coopCheckedTraitKeys.includes(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={coopFinished}
                        onClick={() => toggleCoopTrait(item.key)}
                        className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border-2 text-left transition disabled:opacity-60 ${
                          checked
                            ? 'bg-[#ECFDF5] border-[#059669] shadow-xs'
                            : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div
                            className={`text-[10px] font-extrabold uppercase tracking-wider ${
                              checked ? 'text-[#065F46]' : 'text-[#525B6E]'
                            }`}
                          >
                            {item.label}
                          </div>
                          <div className="font-bold text-sm text-[#1F2430] leading-snug">
                            {item.value}
                          </div>
                        </div>
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border-2 transition ${
                            checked
                              ? 'bg-[#047857] border-[#047857] text-white'
                              : 'bg-[#FAF7F2] border-[#D3C9B8] text-transparent'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!coopFinished && (
                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCoopCheckedTraitKeys(coopChecklist.map((c) => c.key));
                        playChime(soundEnabled);
                      }}
                      className="font-bold text-[#047857] hover:underline"
                    >
                      Check All ({coopChecklist.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCoopCheckedTraitKeys([]);
                        playClick(soundEnabled);
                      }}
                      className="font-bold text-[#525B6E] hover:text-[#1F2430] hover:underline"
                    >
                      Clear Checks
                    </button>
                  </div>
                )}
              </div>

              {!coopFinished && (
                <div className="pt-4 border-t border-[#E5DFD3] space-y-2">
                  {coopHistory.length + 1 >= COOP_TARGET_MONSTERS ? (
                    <button
                      type="button"
                      onClick={() => commitCoopMonsterAndContinue(true)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                    >
                      <Trophy className="w-4 h-4" />
                      Lock Monster #5 &amp; Reveal Team Rank!
                    </button>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          type="button"
                          onClick={() => commitCoopMonsterAndContinue(false, false)}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition"
                        >
                          Lock &amp; Monster #{coopHistory.length + 2}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => commitCoopMonsterAndContinue(false, true)}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-bold text-xs text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
                          title="Lock this monster and spawn a random goofy creature next!"
                        >
                          <Wand2 className="w-4 h-4" />
                          Random!
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => commitCoopMonsterAndContinue(true)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-[#525B6E] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        Finish Challenge Early &amp; See Rank
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
          <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Round {round} Vote &amp; Score
                </h3>
                <button
                  type="button"
                  onClick={openScorekeeper}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  Scoreboard
                </button>
              </div>

              {sketchArtists.length === 0 ? (
                <p className="text-sm text-[#525B6E]">
                  Compare everyone&apos;s whiteboards and vote on the closest sketch! Add players in
                  the Scorekeeper anytime to auto-tally points.
                </p>
              ) : (
                <>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                      1. Group Vote Winner(s) (+1 pt each · ties allowed)
                    </p>
                    <div className="space-y-1.5">
                      {sketchArtists.map((p) => {
                        const isVoted = groupWinnerIds.includes(p.id);
                        const isWitnessPick = witnessPickId === p.id;
                        const c = getMarkerColor(p.colorId);
                        return (
                          <div
                            key={p.id}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition ${
                              isVoted
                                ? 'bg-[#ECFDF5] border-[#059669]'
                                : 'bg-[#FAF7F2] border-[#E5DFD3]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: c.hex }}
                              />
                              <span className="text-sm font-bold text-[#1F2430] truncate">
                                {p.name}
                              </span>
                              {isWitnessPick && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE] shrink-0">
                                  Witness Pick
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={roundAwarded}
                                onClick={() => {
                                  setWitnessPickId(p.id);
                                  playClick(soundEnabled);
                                }}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
                                  isWitnessPick
                                    ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                                    : 'bg-white text-[#525B6E] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                                }`}
                                title="Set as Witness's Pick"
                              >
                                Witness
                              </button>
                              <button
                                type="button"
                                disabled={roundAwarded}
                                onClick={() => toggleGroupWinner(p.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                  isVoted
                                    ? 'bg-[#047857] text-white border-[#047857]'
                                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                                }`}
                              >
                                {isVoted ? '✓ Group +1' : 'Group Vote'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 space-y-1.5 text-xs">
                    <p className="font-extrabold text-[#1F2430] flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-[#D97706]" />
                      Round Payout Preview
                    </p>
                    <p className="text-[#525B6E]">
                      Group Vote (+1):{' '}
                      <strong className="text-[#1F2430]">
                        {groupWinnerIds.length > 0
                          ? groupWinnerIds
                              .map((id) => activeRoster.find((p) => p.id === id)?.name)
                              .filter(Boolean)
                              .join(', ')
                          : 'None selected'}
                      </strong>
                    </p>
                    <p className="text-[#525B6E]">
                      Witness Pick (+1):{' '}
                      <strong className="text-[#1F2430]">
                        {witnessPickId
                          ? activeRoster.find((p) => p.id === witnessPickId)?.name
                          : 'None selected'}
                      </strong>
                    </p>
                    {witnessPlayer && (
                      <p className="text-[#525B6E]">
                        Credible Witness ({witnessPlayer.name}):{' '}
                        <strong
                          className={
                            credibleWitnessEarned ? 'text-[#047857]' : 'text-[#6B7280]'
                          }
                        >
                          {credibleWitnessEarned ? '+1 pt earned!' : '0 pts (pick didn’t match)'}
                        </strong>
                      </p>
                    )}
                  </div>

                  {!roundAwarded ? (
                    <button
                      type="button"
                      onClick={commitRoundScores}
                      disabled={groupWinnerIds.length === 0 && !witnessPickId}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 shadow-sm transition"
                    >
                      <Check className="w-4 h-4" />
                      Award Round Points to Scorekeeper
                    </button>
                  ) : (
                    <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-xs font-bold text-[#065F46] flex items-center gap-2">
                      <Check className="w-4 h-4" />
                      Round {round} points added to the Scorekeeper!
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="pt-4 border-t border-[#E5DFD3] flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={advanceNextRound}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
              >
                Next Witness &amp; Creature
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRound((r) => r + 1);
                  if (activeRoster.length > 0) setWitnessIndex((w) => (w + 1) % activeRoster.length);
                  spawnInfiniteMonster();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-bold text-xs text-white bg-[#6D28D9] hover:bg-[#5B21B6] transition"
                title="Next round with a brand-new goofy creature!"
              >
                <Wand2 className="w-4 h-4" />
                Random!
              </button>
            </div>
          </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MonsDRAWsityModule;
