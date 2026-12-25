import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Layers,
  Map as MapIcon,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Trophy,
  Wind,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import {
  buildSeasonDeck,
  CARTOGRAPHERS_CARDS,
  CARTOGRAPHERS_MAP_PRESETS,
  CARTOGRAPHERS_SEASONS,
  dealRoyalEdicts,
  shuffleArray,
  TERRAIN_VISUALS,
  type EdictSlot,
  type ExploreCard,
  type MapPresetId,
  type PolyominoOption,
  type RoyalEdict,
  type SeasonId,
  type TerrainType,
} from '../data/cartographers';

const EDICT_SLOTS: EdictSlot[] = ['A', 'B', 'C', 'D'];
const ALL_STORM_IDS = CARTOGRAPHERS_CARDS.filter((c) => c.kind === 'storm').map((c) => c.id);

interface CartographersPublicState {
  edicts: Record<EdictSlot, RoyalEdict>;
  seasonIndex: number;
  seasonTime: number;
  seasonComplete: boolean;
  gameFinished: boolean;
  currentCardId: string | null;
  drawnHistoryIds: string[];
  deckCount: number;
  templeWildActive: boolean;
  mapPreset: MapPresetId;
  seasonScores: Record<string, Partial<Record<SeasonId, number>>>;
}

/**
 * Renders a crisp, proportional SVG polyomino shape with terrain color & custom icon glyphs.
 */
function PolyominoSvg({
  option,
  terrain,
  cellSize = 34,
}: {
  option: PolyominoOption;
  terrain: TerrainType;
  cellSize?: number;
}) {
  const vis = TERRAIN_VISUALS[terrain];
  const maxR = Math.max(...option.cells.map(([r]) => r));
  const maxC = Math.max(...option.cells.map(([, c]) => c));
  const rows = maxR + 1;
  const cols = maxC + 1;
  const pad = 6;
  const gap = 3;
  const width = cols * cellSize + (cols - 1) * gap + pad * 2;
  const height = rows * cellSize + (rows - 1) * gap + pad * 2;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="max-w-full h-auto"
      role="img"
      aria-label={`${option.label} shape in ${vis.label}`}
    >
      {option.cells.map(([r, c], idx) => {
        const x = pad + c * (cellSize + gap);
        const y = pad + r * (cellSize + gap);
        const cx = x + cellSize / 2;
        const cy = y + cellSize / 2;

        return (
          <g key={idx}>
            <rect
              x={x}
              y={y}
              width={cellSize}
              height={cellSize}
              rx={7}
              fill={vis.fillHex}
              stroke={vis.strokeHex}
              strokeWidth={2.2}
            />
            {terrain === 'forest' && (
              <g stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none">
                <polygon points={`${cx},${y + 7} ${x + 9},${y + 21} ${x + cellSize - 9},${y + 21}`} fill="#FFFFFF" fillOpacity={0.22} />
                <line x1={cx} y1={y + 21} x2={cx} y2={y + cellSize - 6} />
              </g>
            )}
            {terrain === 'village' && (
              <g stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none">
                <polyline points={`${x + 8},${y + 16} ${cx},${y + 8} ${x + cellSize - 8},${y + 16}`} />
                <rect x={x + 10} y={y + 16} width={cellSize - 20} height={cellSize - 23} fill="#FFFFFF" fillOpacity={0.22} />
              </g>
            )}
            {terrain === 'farm' && (
              <g stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" fill="none">
                <line x1={cx} y1={y + 7} x2={cx} y2={y + cellSize - 7} />
                <path d={`M${cx} ${y + 13} L${cx - 5} ${y + 10} M${cx} ${y + 13} L${cx + 5} ${y + 10}`} />
                <path d={`M${cx} ${y + 19} L${cx - 5} ${y + 16} M${cx} ${y + 19} L${cx + 5} ${y + 16}`} />
              </g>
            )}
            {terrain === 'water' && (
              <g stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" fill="none">
                <path d={`M${x + 7} ${cy - 3} Q${cx - 4} ${cy - 8} ${cx} ${cy - 3} T${x + cellSize - 7} ${cy - 3}`} />
                <path d={`M${x + 7} ${cy + 5} Q${cx - 4} ${cy} ${cx} ${cy + 5} T${x + cellSize - 7} ${cy + 5}`} />
              </g>
            )}
            {terrain === 'storm' && (
              <g stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" fill="none">
                <path
                  d={`M${cx} ${cy} m -1 0 a 2 2 0 1 0 4 0 a 5 5 0 1 0 -10 0 a 8 8 0 1 0 15 2`}
                />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Crisp Whiteboard Map Setup Guide SVG showing exact Mountain (▲) and Temple (✦) positions.
 */
function WhiteboardMapBlueprint({ presetId }: { presetId: MapPresetId }) {
  const preset = CARTOGRAPHERS_MAP_PRESETS[presetId];
  const n = preset.size;
  const mountainSet = new Set(preset.mountains.map(([r, c]) => `${r},${c}`));
  const templeSet = new Set(preset.temples.map(([r, c]) => `${r},${c}`));
  const cell = n === 9 ? 28 : 24;
  const margin = 24;
  const total = margin + n * cell + 8;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <svg
        width={total}
        height={total}
        viewBox={`0 0 ${total} ${total}`}
        className="max-w-full h-auto shrink-0 rounded-xl bg-white border border-[#D3C9B8] p-1"
        role="img"
        aria-label={`${preset.label} whiteboard setup blueprint`}
      >
        {Array.from({ length: n }).map((_, idx) => (
          <g key={`lbl-${idx}`}>
            <text
              x={margin + idx * cell + cell / 2}
              y={15}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#525B6E"
            >
              {idx + 1}
            </text>
            <text
              x={11}
              y={margin + idx * cell + cell / 2 + 3.5}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#525B6E"
            >
              {String.fromCharCode(65 + idx)}
            </text>
          </g>
        ))}

        {Array.from({ length: n }).map((_, r) =>
          Array.from({ length: n }).map((__, c) => {
            const key = `${r},${c}`;
            const isMtn = mountainSet.has(key);
            const isTpl = templeSet.has(key);
            const x = margin + c * cell;
            const y = margin + r * cell;
            const cx = x + cell / 2;
            const cy = y + cell / 2;

            return (
              <g key={key}>
                <rect
                  x={x}
                  y={y}
                  width={cell}
                  height={cell}
                  fill={isMtn ? '#FEF3C7' : isTpl ? '#EEF2FF' : '#FFFFFF'}
                  stroke="#D3C9B8"
                  strokeWidth={1}
                />
                {isMtn && (
                  <polygon
                    points={`${cx},${y + 5} ${x + 5},${y + cell - 5} ${x + cell - 5},${y + cell - 5}`}
                    fill="#92400E"
                  />
                )}
                {isTpl && (
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fontSize={n === 9 ? '13' : '11'}
                    fontWeight="800"
                    fill="#4338CA"
                  >
                    ✦
                  </text>
                )}
              </g>
            );
          })
        )}
      </svg>

      <div className="text-xs text-[#525B6E] space-y-2.5 flex-1">
        <p className="font-bold text-[#1F2430] text-sm">{preset.label}</p>
        <p>{preset.subtitle}</p>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
              ▲ Mountains:
            </span>
            {preset.mountains.map(([r, c]) => (
              <span
                key={`m-${r}-${c}`}
                className="px-1.5 py-0.5 rounded bg-white border border-[#E5DFD3] font-mono font-bold text-[#1F2430]"
              >
                {String.fromCharCode(65 + r)}
                {c + 1}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
              ✦ Temples:
            </span>
            {preset.temples.map(([r, c]) => (
              <span
                key={`t-${r}-${c}`}
                className="px-1.5 py-0.5 rounded bg-white border border-[#E5DFD3] font-mono font-bold text-[#1F2430]"
              >
                {String.fromCharCode(65 + r)}
                {c + 1}
              </span>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-[#525B6E]">
          Surround all 4 orthogonal sides of any Mountain (▲) to earn <strong>+1 Gold Coin</strong> (scores every remaining season!).
        </p>
      </div>
    </div>
  );
}

const CartographersCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<CartographersPublicState>(game.id);

  // Host-authoritative game state
  const [edicts, setEdicts] = useState<Record<EdictSlot, RoyalEdict>>(() => dealRoyalEdicts());
  const [seasonIndex, setSeasonIndex] = useState(0); // 0..3
  const [seasonTime, setSeasonTime] = useState(0);
  const [seasonComplete, setSeasonComplete] = useState(false);
  const [gameFinished, setGameFinished] = useState(false);

  // Storm queue: 4 storms shuffled; 1 enters deck in Spring, +1 more each season!
  const [stormOrder, setStormOrder] = useState<string[]>(() => shuffleArray(ALL_STORM_IDS));
  const [undrawnStormIds, setUndrawnStormIds] = useState<string[]>(() => [stormOrder[0]]);
  const [deck, setDeck] = useState<ExploreCard[]>(() => buildSeasonDeck([stormOrder[0]]));
  const [drawnHistoryIds, setDrawnHistoryIds] = useState<string[]>([]);
  const [currentCardId, setCurrentCardId] = useState<string | null>(null);
  const [templeWildActive, setTempleWildActive] = useState(false);
  const [mapPreset, setMapPreset] = useState<MapPresetId>('cozy9');

  // Local UI helpers
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [previewTerrainIdx, setPreviewTerrainIdx] = useState(0);

  // 4-Season Scoreboard (playerId -> { spring, summer, fall, winter })
  const [seasonScores, setSeasonScores] = useState<
    Record<string, Partial<Record<SeasonId, number>>>
  >({});
  const [syncedTotals, setSyncedTotals] = useState<Record<string, number>>({});
  const [scoreNotice, setScoreNotice] = useState<string | null>(null);

  // Guest self-score submission draft
  const [guestScoreDraft, setGuestScoreDraft] = useState<string>('');
  const [guestSubmittedSeason, setGuestSubmittedSeason] = useState<SeasonId | null>(null);

  // Reset terrain preview when card changes
  const viewCurrentCardId = sync.isGuest ? (sync.publicState?.currentCardId ?? null) : currentCardId;
  useEffect(() => {
    setPreviewTerrainIdx(0);
  }, [viewCurrentCardId]);

  // Host handles Guest season score submission
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'submit-season-score') {
        const data = (payload ?? {}) as { season?: SeasonId; stars?: number };
        const season = data.season ?? CARTOGRAPHERS_SEASONS[seasonIndex].id;
        const stars = Math.max(-20, Math.min(200, Math.round(Number(data.stars) || 0)));
        const matched = players.find(
          (p) => p.id === from.id || p.name.toLowerCase() === from.name.toLowerCase()
        );
        if (matched) {
          setSeasonScores((prev) => ({
            ...prev,
            [matched.id]: {
              ...(prev[matched.id] ?? {}),
              [season]: stars,
            },
          }));
          setScoreNotice(`Recorded ${from.name}'s ${season} score (${stars} ★)!`);
          playChime(soundEnabled);
        }
      }
    });
  }, [sync, players, seasonIndex, soundEnabled]);

  // Host publishes live public state
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.publishState({
      edicts,
      seasonIndex,
      seasonTime,
      seasonComplete,
      gameFinished,
      currentCardId,
      drawnHistoryIds,
      deckCount: deck.length,
      templeWildActive,
      mapPreset,
      seasonScores,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    edicts,
    seasonIndex,
    seasonTime,
    seasonComplete,
    gameFinished,
    currentCardId,
    drawnHistoryIds,
    deck.length,
    templeWildActive,
    mapPreset,
    seasonScores,
  ]);

  const cardById = useMemo(() => {
    const map = new Map<string, ExploreCard>();
    CARTOGRAPHERS_CARDS.forEach((c) => map.set(c.id, c));
    return map;
  }, []);

  // Host Actions
  const drawNextCard = () => {
    if (seasonComplete || gameFinished) return;
    let workingDeck = deck;
    if (workingDeck.length === 0) {
      workingDeck = buildSeasonDeck(undrawnStormIds);
    }
    const [nextCard, ...rest] = workingDeck;
    if (!nextCard) return;

    const currentSeason = CARTOGRAPHERS_SEASONS[seasonIndex];
    const nextTime = seasonTime + nextCard.timeCost;
    const hitThreshold = nextTime >= currentSeason.timeThreshold;

    setDeck(rest);
    setCurrentCardId(nextCard.id);
    setDrawnHistoryIds((prev) => [...prev, nextCard.id]);
    setSeasonTime(nextTime);

    if (nextCard.kind === 'storm') {
      // Remove drawn storm permanently so it doesn't repeat in later seasons
      setUndrawnStormIds((prev) => prev.filter((id) => id !== nextCard.id));
      setTempleWildActive(false);
      playBuzzer(soundEnabled);
    } else if (nextCard.kind === 'temple') {
      setTempleWildActive(true);
      playChime(soundEnabled);
    } else {
      // Normal explore card consumes any pending temple wild if previously triggered?
      // Actually keep Temple Wild highlighted ON this drawn Explore card so players see it applies right now!
      const prevCardId = drawnHistoryIds[drawnHistoryIds.length - 1];
      const prevCard = prevCardId ? cardById.get(prevCardId) : null;
      setTempleWildActive(prevCard?.kind === 'temple');
      playClick(soundEnabled);
    }

    if (hitThreshold) {
      setSeasonComplete(true);
      playChime(soundEnabled);
    }
  };

  const advanceToNextSeason = () => {
    if (seasonIndex >= 3) {
      setGameFinished(true);
      playChime(soundEnabled);
      return;
    }
    const nextSeasonIdx = seasonIndex + 1;
    const newStormForSeason = stormOrder[nextSeasonIdx];
    const nextPool = Array.from(
      new Set([...undrawnStormIds, ...(newStormForSeason ? [newStormForSeason] : [])])
    );

    setSeasonIndex(nextSeasonIdx);
    setSeasonTime(0);
    setSeasonComplete(false);
    setCurrentCardId(null);
    setDrawnHistoryIds([]);
    setTempleWildActive(false);
    setUndrawnStormIds(nextPool);
    setDeck(buildSeasonDeck(nextPool));
    playChime(soundEnabled);
  };

  const startNewKingdom = () => {
    const freshStorms = shuffleArray(ALL_STORM_IDS);
    setEdicts(dealRoyalEdicts());
    setStormOrder(freshStorms);
    setUndrawnStormIds([freshStorms[0]]);
    setDeck(buildSeasonDeck([freshStorms[0]]));
    setSeasonIndex(0);
    setSeasonTime(0);
    setSeasonComplete(false);
    setGameFinished(false);
    setCurrentCardId(null);
    setDrawnHistoryIds([]);
    setTempleWildActive(false);
    setSeasonScores({});
    setSyncedTotals({});
    setScoreNotice(null);
    playChime(soundEnabled);
  };

  const updatePlayerSeasonScore = (playerId: string, seasonId: SeasonId, raw: string) => {
    const cleaned = raw.trim();
    const parsed = cleaned === '' || cleaned === '-' ? undefined : Number(cleaned);
    setSeasonScores((prev) => ({
      ...prev,
      [playerId]: {
        ...(prev[playerId] ?? {}),
        [seasonId]: parsed !== undefined && Number.isFinite(parsed) ? parsed : undefined,
      },
    }));
  };

  const syncAllStarsToScorekeeper = () => {
    let awardedCount = 0;
    const nextSynced = { ...syncedTotals };

    players.forEach((p) => {
      const rec = seasonScores[p.id] ?? {};
      const total =
        (rec.spring ?? 0) + (rec.summer ?? 0) + (rec.fall ?? 0) + (rec.winter ?? 0);
      const alreadySynced = nextSynced[p.id] ?? 0;
      const delta = total - alreadySynced;
      if (delta !== 0) {
        awardPoints(p.id, delta, `Cartographers Kingdom Stars (Total ${total} ★)`);
        nextSynced[p.id] = total;
        awardedCount += 1;
      }
    });

    setSyncedTotals(nextSynced);
    if (awardedCount > 0) {
      setScoreNotice(`Synced stars for ${awardedCount} cartographer${awardedCount === 1 ? '' : 's'} to the global Scorekeeper!`);
      playChime(soundEnabled);
    } else {
      setScoreNotice('All entered Kingdom Stars are already synced with the Scorekeeper.');
      playClick(soundEnabled);
    }
  };

  // Unified View Model
  const ps = sync.isGuest ? sync.publicState : null;
  const viewEdicts = sync.isGuest ? (ps?.edicts ?? edicts) : edicts;
  const viewSeasonIndex = sync.isGuest ? (ps?.seasonIndex ?? 0) : seasonIndex;
  const viewSeasonTime = sync.isGuest ? (ps?.seasonTime ?? 0) : seasonTime;
  const viewSeasonComplete = sync.isGuest ? (ps?.seasonComplete ?? false) : seasonComplete;
  const viewGameFinished = sync.isGuest ? (ps?.gameFinished ?? false) : gameFinished;
  const viewDrawnIds = sync.isGuest ? (ps?.drawnHistoryIds ?? []) : drawnHistoryIds;
  const viewTempleWild = sync.isGuest ? (ps?.templeWildActive ?? false) : templeWildActive;
  const viewMapPreset = sync.isGuest ? (ps?.mapPreset ?? 'cozy9') : mapPreset;
  const viewSeasonScores = sync.isGuest ? (ps?.seasonScores ?? {}) : seasonScores;

  const activeSeason = CARTOGRAPHERS_SEASONS[viewSeasonIndex] ?? CARTOGRAPHERS_SEASONS[0];
  const currentCard = viewCurrentCardId ? cardById.get(viewCurrentCardId) ?? null : null;
  const activeTerrain: TerrainType = currentCard
    ? currentCard.terrains[previewTerrainIdx % currentCard.terrains.length] ?? 'forest'
    : 'forest';

  const timePct = Math.min(100, Math.round((viewSeasonTime / activeSeason.timeThreshold) * 100));

  const submitGuestSeasonStars = () => {
    const num = Number(guestScoreDraft);
    if (!Number.isFinite(num) || guestScoreDraft.trim() === '') return;
    sync.sendAction('submit-season-score', { season: activeSeason.id, stars: num });
    setGuestSubmittedSeason(activeSeason.id);
    setGuestScoreDraft('');
    playChime(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* 4-Season Engine Header Ribbon */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold text-white"
              style={{ backgroundColor: activeSeason.badgeBg }}
            >
              <span>{activeSeason.emoji}</span>
              {activeSeason.name} · Season {viewSeasonIndex + 1} of 4
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]">
              Scoring Edicts: <strong>{activeSeason.activeEdicts.join(' + ')}</strong>
            </span>
            {sync.isLiveRoom && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                {sync.isHost ? 'Live Table Host' : 'Synced Map Deck'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSetupGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#047857]" />
              Whiteboard Setup Guide
              {showSetupGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {!sync.isGuest && (
              <button
                type="button"
                onClick={startNewKingdom}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#525B6E] bg-[#FAF7F2] border border-[#E5DFD3] hover:bg-[#F5EFE6] hover:text-[#1F2430] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New Kingdom
              </button>
            )}
          </div>
        </div>

        {/* 4 Season Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {CARTOGRAPHERS_SEASONS.map((s, idx) => {
            const isCurrent = idx === viewSeasonIndex && !viewGameFinished;
            const isDone = idx < viewSeasonIndex || viewGameFinished;
            return (
              <div
                key={s.id}
                className={`rounded-xl px-3 py-2 border transition ${
                  isCurrent
                    ? 'shadow-xs'
                    : isDone
                      ? 'bg-[#FAF7F2] border-[#E5DFD3] opacity-75'
                      : 'bg-white border-[#E5DFD3] opacity-65'
                }`}
                style={
                  isCurrent
                    ? { backgroundColor: s.softBg, borderColor: s.borderHex }
                    : undefined
                }
              >
                <div className="flex items-center justify-between text-xs font-extrabold text-[#1F2430]">
                  <span>
                    {s.emoji} {s.name}
                  </span>
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-extrabold text-white"
                    style={{ backgroundColor: isCurrent ? s.badgeBg : '#64748B' }}
                  >
                    {s.activeEdicts.join('+')}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] font-semibold text-[#525B6E]">
                  Time {s.timeThreshold} {isDone ? '· Scored' : isCurrent ? `· ${viewSeasonTime}/${s.timeThreshold}` : ''}
                </p>
              </div>
            );
          })}
        </div>

        {/* Season Time Track */}
        <div>
          <div className="flex items-center justify-between text-xs font-bold text-[#525B6E] mb-1.5">
            <span>
              {activeSeason.name} Season Time: <strong className="text-[#1F2430]">{viewSeasonTime}</strong> /{' '}
              {activeSeason.timeThreshold}
            </span>
            <span>{viewDrawnIds.length} cards explored</span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#EDE7DC] overflow-hidden border border-[#E5DFD3]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${timePct}%`, backgroundColor: activeSeason.badgeBg }}
            />
          </div>
        </div>
      </div>

      {/* Collapsible Whiteboard Map Setup Guide */}
      {showSetupGuide && (
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 bg-[#FAF7F2] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                20-Second Whiteboard Map Setup Guide
              </h3>
              <p className="text-xs text-[#525B6E]">
                Draw your grid lines, then drop Mountains (▲) &amp; optional Temples (✦) in these exact squares.
              </p>
            </div>
            {!sync.isGuest && (
              <div className="inline-flex rounded-xl border border-[#D3C9B8] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMapPreset('cozy9');
                    playClick(soundEnabled);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    mapPreset === 'cozy9' ? 'bg-[#047857] text-white' : 'text-[#1F2430] hover:bg-[#FAF7F2]'
                  }`}
                >
                  9×9 Cozy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMapPreset('royal11');
                    playClick(soundEnabled);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    mapPreset === 'royal11' ? 'bg-[#047857] text-white' : 'text-[#1F2430] hover:bg-[#FAF7F2]'
                  }`}
                >
                  11×11 Royal
                </button>
              </div>
            )}
          </div>
          <WhiteboardMapBlueprint presetId={viewMapPreset} />
        </div>
      )}

      {/* Main Split: Active Explore Card Stage + 4 Public Royal Edicts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Explore Card Stage */}
        <div className="lg:col-span-7 cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#047857]" />
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                Explore Deck
              </h3>
            </div>
            {viewTempleWild && currentCard?.kind === 'explore' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#4338CA] text-white">
                <Sparkles className="w-3.5 h-3.5" />
                ✦ Temple Wild Active!
              </span>
            )}
          </div>

          {/* Season Complete Callout */}
          {viewSeasonComplete && !viewGameFinished && (
            <div
              className="rounded-2xl p-4 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: activeSeason.softBg,
                borderColor: activeSeason.borderHex,
              }}
            >
              <div>
                <p className="font-display font-bold text-base text-[#1F2430]">
                  {activeSeason.emoji} {activeSeason.name} Complete! Score Edicts{' '}
                  {activeSeason.activeEdicts.join(' & ')}!
                </p>
                <p className="text-xs text-[#525B6E] mt-0.5">
                  Tally Edict {activeSeason.activeEdicts[0]} + Edict {activeSeason.activeEdicts[1]} + total Gold Coins − 1 ★ per empty edge touching a Storm!
                </p>
              </div>
              {!sync.isGuest && (
                <button
                  type="button"
                  onClick={advanceToNextSeason}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs text-white shadow-sm transition whitespace-nowrap"
                  style={{ backgroundColor: activeSeason.badgeBg }}
                >
                  {viewSeasonIndex < 3
                    ? `Begin ${CARTOGRAPHERS_SEASONS[viewSeasonIndex + 1].name}`
                    : 'Finish Kingdom & Crown Winner'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {viewGameFinished && (
            <div className="rounded-2xl p-4 bg-[#ECFDF5] border-2 border-[#A7F3D0] text-center space-y-1.5">
              <p className="font-display text-lg font-extrabold text-[#065F46]">
                👑 All 4 Seasons Complete!
              </p>
              <p className="text-xs sm:text-sm text-[#065F46]">
                Enter Winter scores below and sync your final Kingdom Stars to the Scorekeeper!
              </p>
            </div>
          )}

          {/* Active Card Display */}
          {!currentCard ? (
            <div className="rounded-2xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#047857]">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <p className="font-display text-lg font-bold text-[#1F2430]">
                  Ready for {activeSeason.name}!
                </p>
                <p className="text-xs sm:text-sm text-[#525B6E] max-w-md mx-auto mt-1">
                  Flip the first Explore card to reveal a polyomino shape and terrain color for everyone to draw simultaneously.
                </p>
              </div>
            </div>
          ) : (
            <div
              className="rounded-2xl border-2 p-4 sm:p-5 space-y-4 transition"
              style={{
                backgroundColor:
                  currentCard.kind === 'storm'
                    ? '#F5F3FF'
                    : currentCard.kind === 'temple'
                      ? '#EEF2FF'
                      : '#FFFFFF',
                borderColor:
                  currentCard.kind === 'storm'
                    ? '#C4B5FD'
                    : currentCard.kind === 'temple'
                      ? '#C7D2FE'
                      : TERRAIN_VISUALS[activeTerrain].borderHex,
              }}
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white"
                      style={{
                        backgroundColor:
                          currentCard.kind === 'temple'
                            ? '#4338CA'
                            : TERRAIN_VISUALS[activeTerrain].badgeBg,
                      }}
                    >
                      {currentCard.kind === 'storm'
                        ? '🌀 Mischievous Storm'
                        : currentCard.kind === 'temple'
                          ? '✦ Temple Ruins Wild'
                          : currentCard.terrains.length === 4
                            ? '✨ Wild Terrain'
                            : currentCard.terrains.length === 2
                              ? 'Choice of 2 Terrains'
                              : TERRAIN_VISUALS[currentCard.terrains[0]].label}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1F2430] text-white">
                      Time +{currentCard.timeCost}
                    </span>
                  </div>
                  <h4 className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold text-[#1F2430]">
                    {currentCard.name}
                  </h4>
                </div>

                {currentCard.kind === 'storm' && currentCard.passDirection && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#6D28D9] text-white shadow-xs">
                    {currentCard.passDirection === 'left' ? (
                      <>
                        <ArrowLeft className="w-4 h-4" />
                        Pass Boards LEFT!
                      </>
                    ) : (
                      <>
                        Pass Boards RIGHT!
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </span>
                )}
              </div>

              {/* Terrain Picker Pills (for Dual-Terrain / Wild Cards) */}
              {currentCard.terrains.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#525B6E]">Choose terrain:</span>
                  {currentCard.terrains.map((t, idx) => {
                    const vis = TERRAIN_VISUALS[t];
                    const selected = idx === previewTerrainIdx % currentCard.terrains.length;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setPreviewTerrainIdx(idx);
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition ${
                          selected ? 'text-white shadow-xs' : 'bg-white text-[#1F2430]'
                        }`}
                        style={
                          selected
                            ? { backgroundColor: vis.badgeBg, borderColor: vis.badgeBg }
                            : { borderColor: vis.borderHex }
                        }
                      >
                        <span>{vis.symbol}</span>
                        {vis.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Polyomino Shape Diagram(s) */}
              <div
                className={`grid gap-3 ${
                  currentCard.shapes.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {currentCard.shapes.map((shape, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 flex flex-col items-center justify-center gap-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#1F2430]">{shape.label}</span>
                      {shape.coinBonus && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#B45309] text-white">
                          <Coins className="w-3 h-3" /> +1 Coin
                        </span>
                      )}
                    </div>
                    <PolyominoSvg option={shape} terrain={activeTerrain} cellSize={36} />
                    <span className="text-[11px] font-semibold text-[#525B6E]">
                      Rotate or flip freely on your whiteboard
                    </span>
                  </div>
                ))}
              </div>

              {/* Card Flavor / Rule */}
              <p className="text-xs sm:text-sm text-[#374151] leading-relaxed bg-white/80 rounded-xl p-3 border border-[#E5DFD3]">
                {currentCard.kind === 'storm' && (
                  <Wind className="w-4 h-4 inline mr-1.5 text-[#6D28D9] -mt-0.5" />
                )}
                {currentCard.flavor}
              </p>
            </div>
          )}

          {/* Flip Card Button (Host) */}
          {!sync.isGuest && !viewGameFinished && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {!viewSeasonComplete ? (
                <button
                  type="button"
                  onClick={drawNextCard}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                >
                  <Layers className="w-4 h-4" />
                  {currentCard ? 'Flip Next Explore Card' : `Flip First ${activeSeason.name} Card`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={advanceToNextSeason}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-bold text-sm text-white shadow-sm transition"
                  style={{ backgroundColor: activeSeason.badgeBg }}
                >
                  {viewSeasonIndex < 3
                    ? `Start ${CARTOGRAPHERS_SEASONS[viewSeasonIndex + 1].name} Season`
                    : 'Complete Winter & Finalize Scores'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Terrain Marker Legend */}
          <div className="pt-3 border-t border-[#E5DFD3] flex flex-wrap items-center justify-center gap-2">
            {(['forest', 'village', 'farm', 'water', 'storm'] as TerrainType[]).map((t) => {
              const vis = TERRAIN_VISUALS[t];
              return (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border"
                  style={{
                    backgroundColor: vis.softBg,
                    color: vis.softText,
                    borderColor: vis.borderHex,
                  }}
                >
                  <span>{vis.symbol}</span>
                  {vis.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Right: 4 Public Royal Scoring Edicts (A, B, C, D) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display text-base font-bold text-[#1F2430]">
              Royal Scoring Edicts (A–D)
            </h3>
            <span className="text-xs font-bold text-[#047857]">
              {activeSeason.name} scores {activeSeason.activeEdicts.join(' & ')}
            </span>
          </div>

          {EDICT_SLOTS.map((slot) => {
            const edict = viewEdicts[slot];
            const isScoringNow = activeSeason.activeEdicts.includes(slot) && !viewGameFinished;
            return (
              <div
                key={slot}
                className={`rounded-2xl p-4 border-2 transition ${
                  isScoringNow
                    ? 'bg-white shadow-sm'
                    : 'bg-[#FAF7F2]/80 border-[#E5DFD3] opacity-80'
                }`}
                style={
                  isScoringNow
                    ? { borderColor: activeSeason.badgeBg }
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-8 h-8 rounded-xl font-display text-base font-extrabold flex items-center justify-center text-white shrink-0"
                      style={{
                        backgroundColor: isScoringNow ? activeSeason.badgeBg : '#64748B',
                      }}
                    >
                      {slot}
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                        {edict.categoryLabel}
                      </p>
                      <h4 className="font-display text-base font-bold text-[#1F2430] leading-tight">
                        {edict.title}
                      </h4>
                    </div>
                  </div>
                  {isScoringNow && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shrink-0"
                      style={{ backgroundColor: activeSeason.badgeBg }}
                    >
                      ACTIVE NOW
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs sm:text-sm text-[#1F2430] leading-snug">
                  {edict.scoringRule}
                </p>
                <p className="mt-1.5 text-[11px] text-[#525B6E] italic">
                  Tip: {edict.tip}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4-Season Kingdom Scoreboard */}
      <div className="cardstock-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#047857]" />
            <div>
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                4-Season Kingdom Scoreboard (★)
              </h3>
              <p className="text-xs text-[#525B6E]">
                Season Score = Active 2 Edicts + Gold Coins − Empty Storm Edges
              </p>
            </div>
          </div>

          {!sync.isGuest && players.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={syncAllStarsToScorekeeper}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
              >
                <Star className="w-3.5 h-3.5 fill-current" />
                Sync Stars to Scorekeeper
              </button>
              <button
                type="button"
                onClick={openScorekeeper}
                className="px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                Scorekeeper
              </button>
            </div>
          )}
        </div>

        {/* Guest quick season score submission */}
        {sync.isGuest && (
          <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-bold text-[#1F2430]">
              Submit your {activeSeason.emoji} {activeSeason.name} Stars:
            </span>
            <input
              type="number"
              value={guestScoreDraft}
              onChange={(e) => setGuestScoreDraft(e.target.value)}
              placeholder="e.g. 24"
              aria-label="Your season stars"
              className="w-24 px-3 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#047857]"
            />
            <button
              type="button"
              onClick={submitGuestSeasonStars}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
            >
              <Send className="w-3.5 h-3.5" />
              Send to Host
            </button>
            {guestSubmittedSeason === activeSeason.id && (
              <span className="text-xs font-bold text-[#065F46]">Sent!</span>
            )}
          </div>
        )}

        {scoreNotice && !sync.isGuest && (
          <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
            {scoreNotice}
          </p>
        )}

        {players.length === 0 ? (
          <button
            type="button"
            onClick={openScorekeeper}
            className="w-full py-3 rounded-xl text-sm font-bold text-[#1F2430] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            Add Players in Scorekeeper to Track 4-Season Scores
          </button>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5DFD3] text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                  <th className="text-left py-2 pr-3">Cartographer</th>
                  {CARTOGRAPHERS_SEASONS.map((s) => (
                    <th key={s.id} className="text-center py-2 px-1.5">
                      {s.emoji} {s.name}
                    </th>
                  ))}
                  <th className="text-right py-2 pl-3">Total ★</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0]">
                {players.map((p) => {
                  const col = getMarkerColor(p.colorId);
                  const rec = viewSeasonScores[p.id] ?? {};
                  const total =
                    (rec.spring ?? 0) + (rec.summer ?? 0) + (rec.fall ?? 0) + (rec.winter ?? 0);

                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="font-bold text-[#1F2430] whitespace-nowrap">
                            {p.name}
                          </span>
                        </div>
                      </td>
                      {CARTOGRAPHERS_SEASONS.map((s) => (
                        <td key={s.id} className="py-2 px-1.5 text-center">
                          {sync.isGuest ? (
                            <span className="font-bold tabular-nums text-[#1F2430]">
                              {rec[s.id] ?? '—'}
                            </span>
                          ) : (
                            <input
                              type="number"
                              value={rec[s.id] ?? ''}
                              onChange={(e) => updatePlayerSeasonScore(p.id, s.id, e.target.value)}
                              placeholder="0"
                              aria-label={`${p.name} ${s.name} stars`}
                              className="w-16 px-2 py-1.5 text-center rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#047857]"
                            />
                          )}
                        </td>
                      ))}
                      <td className="py-2.5 pl-3 text-right font-display text-base font-extrabold text-[#047857] tabular-nums">
                        {total} ★
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default CartographersCompanion;
