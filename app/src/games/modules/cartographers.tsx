import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Layers,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Trophy,
  Wind,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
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
                <polygon
                  points={`${cx},${y + 7} ${x + 9},${y + 21} ${x + cellSize - 9},${y + 21}`}
                  fill="#FFFFFF"
                  fillOpacity={0.22}
                />
                <line x1={cx} y1={y + 21} x2={cx} y2={y + cellSize - 6} />
              </g>
            )}
            {terrain === 'village' && (
              <g stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none">
                <polyline points={`${x + 8},${y + 16} ${cx},${y + 8} ${x + cellSize - 8},${y + 16}`} />
                <rect
                  x={x + 10}
                  y={y + 16}
                  width={cellSize - 20}
                  height={cellSize - 23}
                  fill="#FFFFFF"
                  fillOpacity={0.22}
                />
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
                <path d={`M${cx} ${cy} m -1 0 a 2 2 0 1 0 4 0 a 5 5 0 1 0 -10 0 a 8 8 0 1 0 15 2`} />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function WhiteboardMapBlueprint({ presetId }: { presetId: MapPresetId }) {
  const preset = CARTOGRAPHERS_MAP_PRESETS[presetId];
  const n = preset.size;
  const mountainSet = new Set(preset.mountains.map(([r, c]) => `${r},${c}`));
  const templeSet = new Set(preset.temples.map(([r, c]) => `${r},${c}`));
  const cell = n === 9 ? 26 : 22;
  const margin = 22;
  const total = margin + n * cell + 6;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-3">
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
              y={14}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="#525B6E"
            >
              {idx + 1}
            </text>
            <text
              x={10}
              y={margin + idx * cell + cell / 2 + 3.5}
              textAnchor="middle"
              fontSize="9.5"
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
                    points={`${cx},${y + 4} ${x + 4},${y + cell - 4} ${x + cell - 4},${y + cell - 4}`}
                    fill="#92400E"
                  />
                )}
                {isTpl && (
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fontSize={n === 9 ? '12' : '10'}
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

      <div className="text-xs text-[#525B6E] space-y-2 flex-1">
        <div className="flex flex-wrap items-center gap-1">
          <span className="px-2 py-0.5 rounded-md font-bold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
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
        <div className="flex flex-wrap items-center gap-1">
          <span className="px-2 py-0.5 rounded-md font-bold bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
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
        <p className="text-[11px]">
          Surround all 4 sides of a Mountain (▲) for <strong>+1 Gold Coin</strong>.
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

  const [edicts, setEdicts] = useState<Record<EdictSlot, RoyalEdict>>(() => dealRoyalEdicts());
  const [seasonIndex, setSeasonIndex] = useState(0);
  const [seasonTime, setSeasonTime] = useState(0);
  const [seasonComplete, setSeasonComplete] = useState(false);
  const [gameFinished, setGameFinished] = useState(false);

  const [stormOrder, setStormOrder] = useState<string[]>(() => shuffleArray(ALL_STORM_IDS));
  const [undrawnStormIds, setUndrawnStormIds] = useState<string[]>(() => [stormOrder[0]]);
  const [deck, setDeck] = useState<ExploreCard[]>(() => buildSeasonDeck([stormOrder[0]]));
  const [drawnHistoryIds, setDrawnHistoryIds] = useState<string[]>([]);
  const [currentCardId, setCurrentCardId] = useState<string | null>(null);
  const [templePending, setTemplePending] = useState(false);
  const [templeWildActive, setTempleWildActive] = useState(false);
  const [mapPreset, setMapPreset] = useState<MapPresetId>('cozy9');

  const [previewTerrainIdx, setPreviewTerrainIdx] = useState(0);

  const [seasonScores, setSeasonScores] = useState<
    Record<string, Partial<Record<SeasonId, number>>>
  >({});
  const [syncedTotals, setSyncedTotals] = useState<Record<string, number>>({});
  const [scoreNotice, setScoreNotice] = useState<string | null>(null);

  const [guestScoreDraft, setGuestScoreDraft] = useState<string>('');
  const [guestSubmittedSeason, setGuestSubmittedSeason] = useState<SeasonId | null>(null);

  const viewCurrentCardId = sync.isGuest ? (sync.publicState?.currentCardId ?? null) : currentCardId;
  useEffect(() => {
    setPreviewTerrainIdx(0);
  }, [viewCurrentCardId]);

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

  const drawNextCard = () => {
    const currentSeason = CARTOGRAPHERS_SEASONS[seasonIndex];
    if (seasonComplete || gameFinished || seasonTime >= currentSeason.timeThreshold) return;
    let workingDeck = deck;
    if (workingDeck.length === 0) {
      workingDeck = buildSeasonDeck(undrawnStormIds);
    }
    const [nextCard, ...rest] = workingDeck;
    if (!nextCard) return;

    const nextTime = seasonTime + nextCard.timeCost;
    const hitThreshold = nextTime >= currentSeason.timeThreshold;

    setDeck(rest);
    setCurrentCardId(nextCard.id);
    setDrawnHistoryIds((prev) => [...prev, nextCard.id]);
    setSeasonTime(nextTime);

    if (nextCard.kind === 'storm') {
      setUndrawnStormIds((prev) => prev.filter((id) => id !== nextCard.id));
      // Storms do NOT consume a pending Temple Ruins trigger!
      setTempleWildActive(false);
      playBuzzer(soundEnabled);
    } else if (nextCard.kind === 'temple') {
      setTemplePending(true);
      setTempleWildActive(false);
      playChime(soundEnabled);
    } else {
      setTempleWildActive(templePending);
      setTemplePending(false);
      playClick(soundEnabled);
    }

    if (hitThreshold) {
      playChime(soundEnabled);
    }
  };

  const finishCurrentSeason = () => {
    setSeasonComplete(true);
    playChime(soundEnabled);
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
    setTemplePending(false);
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
    setTemplePending(false);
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
      setScoreNotice(`Synced stars for ${awardedCount} cartographer${awardedCount === 1 ? '' : 's'}!`);
      playChime(soundEnabled);
    } else {
      setScoreNotice('All entered stars are already synced.');
      playClick(soundEnabled);
    }
  };

  const ps = sync.isGuest ? sync.publicState : null;
  const viewEdicts = sync.isGuest ? (ps?.edicts ?? edicts) : edicts;
  const viewSeasonIndex = sync.isGuest ? (ps?.seasonIndex ?? 0) : seasonIndex;
  const viewSeasonTime = sync.isGuest ? (ps?.seasonTime ?? 0) : seasonTime;
  const viewSeasonComplete = sync.isGuest ? (ps?.seasonComplete ?? false) : seasonComplete;
  const viewGameFinished = sync.isGuest ? (ps?.gameFinished ?? false) : gameFinished;
  const viewTempleWild = sync.isGuest ? (ps?.templeWildActive ?? false) : templeWildActive;
  const viewMapPreset = sync.isGuest ? (ps?.mapPreset ?? 'cozy9') : mapPreset;
  const viewSeasonScores = sync.isGuest ? (ps?.seasonScores ?? {}) : seasonScores;

  const activeSeason = CARTOGRAPHERS_SEASONS[viewSeasonIndex] ?? CARTOGRAPHERS_SEASONS[0];
  const currentCard = viewCurrentCardId ? (cardById.get(viewCurrentCardId) ?? null) : null;
  const activeTerrain: TerrainType = currentCard
    ? (currentCard.terrains[previewTerrainIdx % currentCard.terrains.length] ?? 'forest')
    : 'forest';

  const timePct = Math.min(100, Math.round((viewSeasonTime / activeSeason.timeThreshold) * 100));
  const isFinalSeasonCard = viewSeasonTime >= activeSeason.timeThreshold && !viewSeasonComplete;

  const submitGuestSeasonStars = () => {
    const num = Number(guestScoreDraft);
    if (!Number.isFinite(num) || guestScoreDraft.trim() === '') return;
    sync.sendAction('submit-season-score', { season: activeSeason.id, stars: num });
    setGuestSubmittedSeason(activeSeason.id);
    setGuestScoreDraft('');
    playChime(soundEnabled);
  };

  const renderScoreboardBody = () => (
    <div className="space-y-3">
      <p className="text-xs text-[#525B6E]">
        Season ★ = Active 2 Edicts + Gold Coins − Empty Squares Next to Storms (counted once each)
      </p>

      {sync.isGuest && (
        <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#1F2430]">
            Your {activeSeason.emoji} {activeSeason.name} ★:
          </span>
          <input
            type="number"
            value={guestScoreDraft}
            onChange={(e) => setGuestScoreDraft(e.target.value)}
            placeholder="e.g. 24"
            aria-label="Your season stars"
            className="w-20 px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#047857]"
          />
          <PrimaryButton
            size="sm"
            tone="emerald"
            icon={<Send className="w-3.5 h-3.5" />}
            onClick={submitGuestSeasonStars}
          >
            Send
          </PrimaryButton>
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
        <SecondaryButton fullWidth onClick={openScorekeeper}>
          Add Players to Track 4-Season Scores
        </SecondaryButton>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5DFD3] text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                  <th className="text-left py-2 pr-2">Player</th>
                  {CARTOGRAPHERS_SEASONS.map((s) => (
                    <th key={s.id} className="text-center py-2 px-1">
                      {s.emoji}
                    </th>
                  ))}
                  <th className="text-right py-2 pl-2">★</th>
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
                      <td className="py-2 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="font-bold text-[#1F2430] truncate max-w-[96px]">
                            {p.name}
                          </span>
                        </div>
                      </td>
                      {CARTOGRAPHERS_SEASONS.map((s) => (
                        <td key={s.id} className="py-1.5 px-1 text-center">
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
                              className="w-12 px-1 py-1 text-center rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#047857]"
                            />
                          )}
                        </td>
                      ))}
                      <td className="py-2 pl-2 text-right font-display font-extrabold text-[#047857] tabular-nums">
                        {total}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!sync.isGuest && (
            <PrimaryButton
              fullWidth
              size="sm"
              tone="emerald"
              icon={<Star className="w-3.5 h-3.5 fill-current" />}
              onClick={syncAllStarsToScorekeeper}
            >
              Sync Stars to Scoreboard
            </PrimaryButton>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Compact Season & Time Strip */}
      <div className="space-y-1.5">
        <CompactScoreStrip
          left={`${activeSeason.emoji} ${activeSeason.name}`}
          items={[
            {
              label: 'Time',
              value: `${viewSeasonTime}/${activeSeason.timeThreshold}`,
              tone: viewSeasonComplete ? 'amber' : 'emerald',
            },
            {
              label: 'Edicts',
              value: activeSeason.activeEdicts.join('+'),
              tone: 'cobalt',
            },
          ]}
        />
        <div className="h-2 w-full rounded-full bg-[#EDE7DC] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${timePct}%`, backgroundColor: activeSeason.badgeBg }}
          />
        </div>
      </div>

      {/* Options Disclosure: Map Blueprint, 9x9/11x11, New Kingdom */}
      <OptionsDisclosure
        summary={[viewMapPreset === 'cozy9' ? '9×9 Map' : '11×11 Map', 'Blueprint']}
      >
        {!sync.isGuest && (
          <div className="flex flex-wrap items-end justify-between gap-2">
            <ChoicePills
              label="Whiteboard Grid"
              value={mapPreset}
              onChange={(preset) => {
                setMapPreset(preset);
                playClick(soundEnabled);
              }}
              accentColor={game.accentColor}
              size="sm"
              options={[
                { value: 'cozy9', label: '9×9 Cozy' },
                { value: 'royal11', label: '11×11 Royal' },
              ]}
            />
            <ConfirmButton
              label="New Kingdom"
              confirmLabel="Confirm Reset?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={startNewKingdom}
            />
          </div>
        )}
        <WhiteboardMapBlueprint presetId={viewMapPreset} />
      </OptionsDisclosure>

      {/* End of Game */}
      {viewGameFinished ? (
        <>
          <RoundEndCard
            eyebrow="4 Seasons Complete"
            title="Kingdom Charted!"
            detail="Enter Winter stars below and sync to crown the winner."
            tone="emerald"
            primaryAction={
              !sync.isGuest
                ? {
                    label: 'Start New Kingdom',
                    onClick: startNewKingdom,
                    icon: <RotateCcw className="w-4 h-4" />,
                  }
                : undefined
            }
            waitingMessage={
              sync.isGuest ? 'Waiting for Host to start a new kingdom…' : undefined
            }
          />
          <StageCard title="4-Season Kingdom Scores" accentColor="#047857">
            {renderScoreboardBody()}
          </StageCard>
        </>
      ) : viewSeasonComplete ? (
        /* Step 2: Season Scoring */
        <>
          <RoundEndCard
            eyebrow={`${activeSeason.emoji} ${activeSeason.name} Complete`}
            title={`Score Edicts ${activeSeason.activeEdicts.join(' & ')}`}
            detail="Tally active edicts + Gold Coins − empty Storm edges."
            tone="amber"
            hideHallOfFame
            primaryAction={
              !sync.isGuest
                ? {
                    label:
                      viewSeasonIndex < 3
                        ? `Begin ${CARTOGRAPHERS_SEASONS[viewSeasonIndex + 1].name}`
                        : 'Finish Kingdom',
                    onClick: advanceToNextSeason,
                    icon: <ArrowRight className="w-4 h-4" />,
                  }
                : undefined
            }
            waitingMessage={
              sync.isGuest ? 'Waiting for Host to start the next season…' : undefined
            }
          />

          <StageCard title={`${activeSeason.name} Scores`} accentColor={activeSeason.badgeBg}>
            {renderScoreboardBody()}
          </StageCard>
        </>
      ) : (
        /* Step 1: Active Explore Card Stage */
        <StageCard
          accentColor={activeSeason.badgeBg}
          padding="compact"
          eyebrow={`${activeSeason.emoji} ${activeSeason.name} Explore Deck`}
          headerAction={
            <div className="flex items-center gap-1.5">
              {viewTempleWild && currentCard?.kind === 'explore' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#4338CA] text-white">
                  <Sparkles className="w-3 h-3" />✦ Wild
                </span>
              )}
              <ShowTableButton
                title={currentCard ? currentCard.name : `${activeSeason.name} Edicts`}
                subtitle={`${activeSeason.emoji} ${activeSeason.name} · Time ${viewSeasonTime}/${activeSeason.timeThreshold} · Edicts ${activeSeason.activeEdicts.join(' & ')}`}
                accentColor={activeSeason.badgeBg}
              >
                <div className="space-y-5">
                  {currentCard && (
                    <div
                      className="rounded-2xl border-2 p-5 sm:p-6 bg-white shadow-sm space-y-4"
                      style={{
                        borderColor:
                          currentCard.kind === 'storm'
                            ? '#C4B5FD'
                            : currentCard.kind === 'temple'
                              ? '#C7D2FE'
                              : TERRAIN_VISUALS[activeTerrain].borderHex,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="px-3 py-1 rounded-full text-xs font-extrabold text-white"
                            style={{
                              backgroundColor:
                                currentCard.kind === 'temple'
                                  ? '#4338CA'
                                  : TERRAIN_VISUALS[activeTerrain].badgeBg,
                            }}
                          >
                            {currentCard.kind === 'storm'
                              ? '🌀 Storm'
                              : currentCard.kind === 'temple'
                                ? '✦ Temple Wild'
                                : currentCard.terrains.length === 4
                                  ? '✨ Wild Terrain'
                                  : currentCard.terrains.length === 2
                                    ? currentCard.terrains
                                        .map((t) => TERRAIN_VISUALS[t].label)
                                        .join(' or ')
                                    : TERRAIN_VISUALS[currentCard.terrains[0]].label}
                          </span>
                          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#1F2430] text-white">
                            Time +{currentCard.timeCost}
                          </span>
                          {viewTempleWild && currentCard.kind === 'explore' && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#4338CA] text-white">
                              ✦ Must touch a Temple
                            </span>
                          )}
                        </div>
                        {currentCard.kind === 'storm' && currentCard.passDirection && (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-extrabold bg-[#6D28D9] text-white">
                            {currentCard.passDirection === 'left' ? '← Pass LEFT' : 'Pass RIGHT →'}
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                        {currentCard.name}
                      </h3>

                      <div
                        className={`grid gap-3 ${
                          currentCard.shapes.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        {currentCard.shapes.map((shape, idx) => (
                          <div
                            key={idx}
                            className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 flex flex-col items-center justify-center gap-2.5"
                          >
                            <div className="flex items-center gap-2 flex-wrap justify-center">
                              <span className="text-sm sm:text-base font-extrabold text-[#1F2430]">
                                {shape.label}
                              </span>
                              {shape.coinBonus && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-extrabold bg-[#B45309] text-white">
                                  <Coins className="w-3 h-3" /> +1 Coin
                                </span>
                              )}
                            </div>
                            <PolyominoSvg option={shape} terrain={activeTerrain} cellSize={48} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeSeason.activeEdicts.map((slot) => {
                      const edict = viewEdicts[slot];
                      return (
                        <div
                          key={`fs-${slot}`}
                          className="rounded-2xl bg-white border-2 p-4 flex items-start gap-3 shadow-xs"
                          style={{ borderColor: activeSeason.badgeBg }}
                        >
                          <span
                            className="w-9 h-9 rounded-xl font-display text-lg font-extrabold flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: activeSeason.badgeBg }}
                          >
                            {slot}
                          </span>
                          <div className="min-w-0">
                            <h4 className="font-display text-base sm:text-lg font-extrabold text-[#1F2430] leading-tight">
                              {edict.title}
                            </h4>
                            <p className="mt-1 text-xs sm:text-sm text-[#374151] leading-snug">
                              {edict.scoringRule}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </ShowTableButton>
            </div>
          }
          footer={
            !sync.isGuest ? (
              isFinalSeasonCard ? (
                <PrimaryButton
                  fullWidth
                  tone="amber"
                  size="lg"
                  icon={<ArrowRight className="w-4 h-4" />}
                  onClick={finishCurrentSeason}
                >
                  Finish {activeSeason.name} &amp; Score Edicts {activeSeason.activeEdicts.join(' & ')}
                </PrimaryButton>
              ) : (
                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  size="lg"
                  icon={<Layers className="w-4 h-4" />}
                  onClick={drawNextCard}
                >
                  {currentCard ? 'Flip Next Card' : `Flip First ${activeSeason.name} Card`}
                </PrimaryButton>
              )
            ) : undefined
          }
        >
          {!currentCard ? (
            <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] py-6 px-4 text-center space-y-1.5">
              <div className="w-10 h-10 mx-auto rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#047857]">
                <Layers className="w-5 h-5" />
              </div>
              <p className="font-display text-lg font-extrabold text-[#1F2430]">
                Ready for {activeSeason.name}
              </p>
              <p className="text-xs text-[#525B6E]">
                Flip to draw simultaneously on your grids.
              </p>
            </div>
          ) : (
            <div
              className="rounded-xl border-2 p-4 space-y-3"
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
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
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
                        ? '🌀 Storm'
                        : currentCard.kind === 'temple'
                          ? '✦ Temple Wild'
                          : currentCard.terrains.length === 4
                            ? '✨ Wild Terrain'
                            : currentCard.terrains.length === 2
                              ? 'Choice of 2'
                              : TERRAIN_VISUALS[currentCard.terrains[0]].label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1F2430] text-white">
                      Time +{currentCard.timeCost}
                    </span>
                    {isFinalSeasonCard && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#B45309] text-white">
                        Final Card of {activeSeason.name}!
                      </span>
                    )}
                    {viewTempleWild && currentCard.kind === 'explore' && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#4338CA] text-white">
                        ✦ Must Cover a Temple
                      </span>
                    )}
                  </div>
                  <h4 className="mt-1 font-display text-xl font-extrabold text-[#1F2430]">
                    {currentCard.name}
                  </h4>
                </div>

                {currentCard.kind === 'storm' && currentCard.passDirection && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#6D28D9] text-white">
                    {currentCard.passDirection === 'left' ? (
                      <>
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Pass LEFT
                      </>
                    ) : (
                      <>
                        Pass RIGHT
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </span>
                )}
              </div>

              {currentCard.terrains.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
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
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                          selected ? 'text-white' : 'bg-white text-[#1F2430]'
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

              <div
                className={`grid gap-2.5 ${
                  currentCard.shapes.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {currentCard.shapes.map((shape, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 flex flex-col items-center justify-center gap-2"
                  >
                    <div className="flex items-center gap-1.5 flex-wrap justify-center">
                      <span className="text-xs font-extrabold text-[#1F2430]">{shape.label}</span>
                      {shape.coinBonus && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#B45309] text-white">
                          <Coins className="w-2.5 h-2.5" /> +1
                        </span>
                      )}
                    </div>
                    <PolyominoSvg option={shape} terrain={activeTerrain} cellSize={32} />
                  </div>
                ))}
              </div>
              {currentCard.kind !== 'temple' && currentCard.shapes.some((s) => s.cells.length > 1) && (
                <p className="text-[11px] font-semibold text-[#525B6E] text-center">
                  Rotate or mirror-flip shapes freely to fit your grid.
                </p>
              )}

              <p className="text-xs text-[#374151] leading-snug bg-white/80 rounded-lg p-2.5 border border-[#E5DFD3]">
                {currentCard.kind === 'storm' && (
                  <Wind className="w-3.5 h-3.5 inline mr-1 text-[#6D28D9] -mt-0.5" />
                )}
                {currentCard.flavor}
              </p>
            </div>
          )}
        </StageCard>
      )}

      {/* Active Season's 2 Edicts ONLY */}
      {!viewGameFinished && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {activeSeason.activeEdicts.map((slot) => {
            const edict = viewEdicts[slot];
            return (
              <div
                key={slot}
                className="rounded-xl bg-white border-2 p-2.5 flex items-start gap-2.5 shadow-2xs"
                style={{ borderColor: activeSeason.badgeBg }}
              >
                <span
                  className="w-7 h-7 rounded-lg font-display text-sm font-extrabold flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: activeSeason.badgeBg }}
                >
                  {slot}
                </span>
                <div className="min-w-0">
                  <h4 className="font-display text-sm font-extrabold text-[#1F2430] leading-tight">
                    {edict.title}
                  </h4>
                  <p className="mt-0.5 text-xs text-[#374151] leading-snug">{edict.scoringRule}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Collapsed All 4 Royal Edicts */}
      <CollapsiblePanel title="All 4 Royal Edicts" badge="A–D">
        <div className="space-y-2">
          {EDICT_SLOTS.map((slot) => {
            const edict = viewEdicts[slot];
            const isActive = activeSeason.activeEdicts.includes(slot) && !viewGameFinished;
            return (
              <div
                key={slot}
                className={`rounded-xl p-3 border flex items-start gap-2.5 ${
                  isActive ? 'bg-white border-[#047857]' : 'bg-[#FAF7F2] border-[#E5DFD3]'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-md font-display text-xs font-extrabold flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: isActive ? activeSeason.badgeBg : '#64748B' }}
                >
                  {slot}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#1F2430]">{edict.title}</div>
                  <p className="text-xs text-[#525B6E] leading-snug mt-0.5">{edict.scoringRule}</p>
                  <p className="text-[11px] text-[#047857] italic leading-snug mt-1">
                    Tip: {edict.tip}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </CollapsiblePanel>

      {/* Mid-Season Collapsed Scores Panel */}
      {!viewSeasonComplete && !viewGameFinished && (
        <CollapsiblePanel title="Kingdom Scores" icon={<Trophy className="w-4 h-4" />}>
          {renderScoreboardBody()}
        </CollapsiblePanel>
      )}
    </div>
  );
};

export default CartographersCompanion;
