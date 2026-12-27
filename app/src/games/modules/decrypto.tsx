import type React from 'react';
import { useEffect, useState } from 'react';
import {
  Shield,
  KeyRound,
  RefreshCw,
  AlertTriangle,
  Check,
  Plus,
  Eye,
  EyeOff,
  Trophy,
  ArrowRight,
  Lock,
  Users,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import {
  ALL_DECRYPTO_CODES,
  DECRYPTO_KEYWORDS,
  formatCode,
  shuffleArray,
  type DecryptoCode,
} from '../data/decrypto';

type TeamKey = 'white' | 'black';

interface LoggedClue {
  round: number;
  clue: string;
}

interface TeamDossierState {
  keywords: [string, string, string, string];
  codeDeck: DecryptoCode[];
  codePointer: number;
  interceptions: number; // 0..2 (2 = WIN)
  miscommunications: number; // 0..2 (2 = LOSE)
  columns: {
    1: LoggedClue[];
    2: LoggedClue[];
    3: LoggedClue[];
    4: LoggedClue[];
  };
}

interface DecryptoSeatAssignment {
  team: TeamKey;
  isEncryptor: boolean;
}

interface DecryptoPublicSeat {
  memberId: string;
  name: string;
  colorId: MarkerColorId;
  team: TeamKey | null;
  isEncryptor: boolean;
}

interface DecryptoPublicTeamView {
  interceptions: number;
  miscommunications: number;
  columns: {
    1: LoggedClue[];
    2: LoggedClue[];
    3: LoggedClue[];
    4: LoggedClue[];
  };
  /** STRICTLY null until that team's code for the round is revealed! */
  revealedCodeThisRound: DecryptoCode | null;
}

interface DecryptoPublicState {
  round: number;
  activeTeamTurn: TeamKey;
  seats: DecryptoPublicSeat[];
  white: DecryptoPublicTeamView;
  black: DecryptoPublicTeamView;
  /** STRICTLY null unless Host explicitly opens the End-of-Game 8-Keyword Finale! */
  finaleKeywords: {
    white: [string, string, string, string];
    black: [string, string, string, string];
  } | null;
}

interface DecryptoPrivateState {
  team: TeamKey | null;
  isEncryptor: boolean;
  /** ONLY the player's OWN team's 4 keywords! */
  keywords: [string, string, string, string] | null;
  /** ONLY populated when isEncryptor === true! */
  activeCode: DecryptoCode | null;
}

const WIZARD_STEPS = ['Keywords', 'Code', 'Log Clues', 'Tokens'];

function createInitialTeams(): { white: TeamDossierState; black: TeamDossierState } {
  const words = shuffleArray(DECRYPTO_KEYWORDS);
  return {
    white: {
      keywords: [words[0], words[1], words[2], words[3]],
      codeDeck: shuffleArray(ALL_DECRYPTO_CODES),
      codePointer: 0,
      interceptions: 0,
      miscommunications: 0,
      columns: { 1: [], 2: [], 3: [], 4: [] },
    },
    black: {
      keywords: [words[4], words[5], words[6], words[7]],
      codeDeck: shuffleArray(ALL_DECRYPTO_CODES),
      codePointer: 0,
      interceptions: 0,
      miscommunications: 0,
      columns: { 1: [], 2: [], 3: [], 4: [] },
    },
  };
}

function computeGameOverStatus(
  round: number,
  white: { interceptions: number; miscommunications: number },
  black: { interceptions: number; miscommunications: number }
) {
  const whiteWon = white.interceptions >= 2;
  const blackWon = black.interceptions >= 2;
  const whiteLost = white.miscommunications >= 2;
  const blackLost = black.miscommunications >= 2;
  const roundLimitReached = round > 8;
  const whiteNet = white.interceptions - white.miscommunications;
  const blackNet = black.interceptions - black.miscommunications;

  const whiteWinTrigger = whiteWon || blackLost;
  const blackWinTrigger = blackWon || whiteLost;

  if (whiteWinTrigger && blackWinTrigger) {
    if (whiteNet > blackNet) {
      return {
        title: 'White Team Wins on Tiebreaker!',
        detail: `Net tokens: White ${whiteNet} vs Black ${blackNet}.`,
        tone: 'cobalt' as const,
      };
    }
    if (blackNet > whiteNet) {
      return {
        title: 'Black Team Wins on Tiebreaker!',
        detail: `Net tokens: Black ${blackNet} vs White ${whiteNet}.`,
        tone: 'neutral' as const,
      };
    }
    return {
      title: 'Deadlock Tiebreaker!',
      detail: 'Net tokens tied — guess the rival’s 4 secret keywords to win!',
      tone: 'amber' as const,
    };
  }

  if (whiteWinTrigger) {
    return {
      title: 'White Team Wins!',
      detail: whiteWon
        ? 'White Team collected 2 Interceptions.'
        : 'Black Team suffered 2 Miscommunications.',
      tone: 'cobalt' as const,
    };
  }

  if (blackWinTrigger) {
    return {
      title: 'Black Team Wins!',
      detail: blackWon
        ? 'Black Team collected 2 Interceptions.'
        : 'White Team suffered 2 Miscommunications.',
      tone: 'neutral' as const,
    };
  }

  if (roundLimitReached) {
    if (whiteNet > blackNet) {
      return {
        title: 'White Team Wins (8 Rounds)',
        detail: `Net tokens: White ${whiteNet} vs Black ${blackNet}.`,
        tone: 'cobalt' as const,
      };
    }
    if (blackNet > whiteNet) {
      return {
        title: 'Black Team Wins (8 Rounds)',
        detail: `Net tokens: Black ${blackNet} vs White ${whiteNet}.`,
        tone: 'neutral' as const,
      };
    }
    return {
      title: '8 Rounds Complete — Tiebreaker!',
      detail: 'Net tokens tied — guess the rival’s 4 secret keywords!',
      tone: 'amber' as const,
    };
  }

  return null;
}

const DecryptoModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<DecryptoPublicState, DecryptoPrivateState>(game.id);

  const [teams, setTeams] = useState(() => createInitialTeams());
  const [round, setRound] = useState(1);
  const [activeTeamTab, setActiveTeamTab] = useState<TeamKey>('white');
  const [wizardStep, setWizardStep] = useState(0); // 0=Keywords, 1=Code, 2=Log Clues, 3=Tokens
  const [keywordsChecked, setKeywordsChecked] = useState<Record<TeamKey, boolean>>({
    white: false,
    black: false,
  });
  const [vaultResetKey, setVaultResetKey] = useState(0);
  const [showAllKeywordsFinale, setShowAllKeywordsFinale] = useState(false);
  const [winAwardedToScorekeeper, setWinAwardedToScorekeeper] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);

  // Live Table team & Encryptor seat map (memberId -> { team, isEncryptor })
  const [seatMap, setSeatMap] = useState<Record<string, DecryptoSeatAssignment>>({});
  const [hideMyVault, setHideMyVault] = useState(false);
  const [guestDossierTab, setGuestDossierTab] = useState<TeamKey>('white');

  // Per-team clue entry drafts for the current round
  const [clueInputs, setClueInputs] = useState<Record<TeamKey, [string, string, string]>>({
    white: ['', '', ''],
    black: ['', '', ''],
  });
  const [codeRevealedThisRound, setCodeRevealedThisRound] = useState<Record<TeamKey, boolean>>({
    white: false,
    black: false,
  });
  const [loggedThisRound, setLoggedThisRound] = useState<Record<TeamKey, boolean>>({
    white: false,
    black: false,
  });

  // Guest Encryptor optional clue draft
  const [guestClueDraft, setGuestClueDraft] = useState<[string, string, string]>(['', '', '']);

  const activeTeam = teams[activeTeamTab];
  const currentCode = activeTeam.codeDeck[activeTeam.codePointer % activeTeam.codeDeck.length];

  // Auto-open Clue Dossier on Step 3 (index 2), auto-collapse on Steps 1-2
  useEffect(() => {
    setDossierOpen(wizardStep === 2);
  }, [wizardStep]);

  const applySeatUpdate = (memberId: string, team: TeamKey, isEncryptor: boolean) => {
    setSeatMap((prev) => {
      const next: Record<string, DecryptoSeatAssignment> = { ...prev };
      if (isEncryptor) {
        Object.keys(next).forEach((id) => {
          if (id !== memberId && next[id]?.team === team && next[id]?.isEncryptor) {
            next[id] = { ...next[id], isEncryptor: false };
          }
        });
      }
      next[memberId] = { team, isEncryptor };
      return next;
    });
    playClick(soundEnabled);
  };

  const logCluesForTeam = (teamKey: TeamKey, clues: [string, string, string]) => {
    const team = teams[teamKey];
    const code = team.codeDeck[team.codePointer % team.codeDeck.length];

    setCodeRevealedThisRound((prev) => ({ ...prev, [teamKey]: true }));
    setClueInputs((prev) => ({ ...prev, [teamKey]: clues }));

    const hasAnyClue = clues.some((c) => c.trim().length > 0);
    if (hasAnyClue) {
      const nextCols = {
        1: team.columns[1].filter((entry) => entry.round !== round),
        2: team.columns[2].filter((entry) => entry.round !== round),
        3: team.columns[3].filter((entry) => entry.round !== round),
        4: team.columns[4].filter((entry) => entry.round !== round),
      };
      code.forEach((digit, idx) => {
        const cleaned = (clues[idx] ?? '').trim();
        if (cleaned) {
          nextCols[digit].push({ round, clue: cleaned });
        }
      });

      setTeams((prev) => ({
        ...prev,
        [teamKey]: {
          ...prev[teamKey],
          columns: nextCols,
        },
      }));
      setLoggedThisRound((prev) => ({ ...prev, [teamKey]: true }));
    }
    playChime(soundEnabled);
  };

  // Host listens for Guest seat changes (`set-seat`) & Guest Encryptor clue logging (`log-clues`)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'set-seat') {
        const data = payload as { team?: TeamKey; isEncryptor?: boolean } | undefined;
        if (data?.team === 'white' || data?.team === 'black') {
          applySeatUpdate(from.id, data.team, Boolean(data.isEncryptor));
        }
      } else if (type === 'log-clues') {
        const data = payload as { team?: TeamKey; clues?: [string, string, string] } | undefined;
        const seat = seatMap[from.id];
        if (
          seat?.isEncryptor &&
          (data?.team === 'white' || data?.team === 'black') &&
          seat.team === data.team &&
          Array.isArray(data.clues)
        ) {
          logCluesForTeam(data.team, [
            String(data.clues[0] ?? ''),
            String(data.clues[1] ?? ''),
            String(data.clues[2] ?? ''),
          ]);
        }
      }
    });
  });

  // Reset Guest Encryptor clue inputs on new round
  const guestRoundNum = sync.publicState?.round ?? 1;
  useEffect(() => {
    if (!sync.isGuest) return;
    setGuestClueDraft(['', '', '']);
  }, [sync.isGuest, guestRoundNum]);

  // Host publishes Live Table state with STRICT ZERO-LEAK PRIVACY
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const whiteCode = teams.white.codeDeck[teams.white.codePointer % teams.white.codeDeck.length];
    const blackCode = teams.black.codeDeck[teams.black.codePointer % teams.black.codeDeck.length];

    const publicSeats: DecryptoPublicSeat[] = sync.members.map((m) => ({
      memberId: m.id,
      name: m.name,
      colorId: m.colorId,
      team: seatMap[m.id]?.team ?? null,
      isEncryptor: Boolean(seatMap[m.id]?.isEncryptor),
    }));

    const publicState: DecryptoPublicState = {
      round,
      activeTeamTurn: activeTeamTab,
      seats: publicSeats,
      white: {
        interceptions: teams.white.interceptions,
        miscommunications: teams.white.miscommunications,
        columns: teams.white.columns,
        revealedCodeThisRound: codeRevealedThisRound.white ? whiteCode : null,
      },
      black: {
        interceptions: teams.black.interceptions,
        miscommunications: teams.black.miscommunications,
        columns: teams.black.columns,
        revealedCodeThisRound: codeRevealedThisRound.black ? blackCode : null,
      },
      finaleKeywords: showAllKeywordsFinale
        ? {
            white: teams.white.keywords,
            black: teams.black.keywords,
          }
        : null,
    };

    const privateByMemberId: Record<string, DecryptoPrivateState> = {};
    sync.members.forEach((m) => {
      const seat = seatMap[m.id];
      if (!seat) {
        privateByMemberId[m.id] = {
          team: null,
          isEncryptor: false,
          keywords: null,
          activeCode: null,
        };
      } else if (seat.team === 'white') {
        privateByMemberId[m.id] = {
          team: 'white',
          isEncryptor: seat.isEncryptor,
          keywords: teams.white.keywords,
          activeCode: seat.isEncryptor ? whiteCode : null,
        };
      } else {
        privateByMemberId[m.id] = {
          team: 'black',
          isEncryptor: seat.isEncryptor,
          keywords: teams.black.keywords,
          activeCode: seat.isEncryptor ? blackCode : null,
        };
      }
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    round,
    activeTeamTab,
    seatMap,
    teams,
    codeRevealedThisRound,
    showAllKeywordsFinale,
  ]);

  // Shared Personal Espionage Vault Card (Live Table mode)
  const renderPersonalLiveVault = (
    priv: DecryptoPrivateState | null,
    publicSeats: DecryptoPublicSeat[],
    currentRound: number,
    onSelectSeat: (team: TeamKey, isEncryptor: boolean) => void
  ) => {
    const myTeam = priv?.team ?? null;
    const amEncryptor = Boolean(priv?.isEncryptor);
    const whiteMembers = publicSeats.filter((s) => s.team === 'white');
    const blackMembers = publicSeats.filter((s) => s.team === 'black');

    return (
      <StageCard
        title="Your Team Vault"
        hint={myTeam ? undefined : 'Join a team to see your 4 secret keywords.'}
        accentColor="#2563EB"
        padding="compact"
        headerAction={
          myTeam ? (
            <SecondaryButton
              size="sm"
              variant="outline"
              icon={hideMyVault ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              onClick={() => setHideMyVault((h) => !h)}
            >
              {hideMyVault ? 'Show' : 'Hide'}
            </SecondaryButton>
          ) : undefined
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSelectSeat('white', myTeam === 'white' ? amEncryptor : false)}
              className={`px-3 py-2.5 rounded-xl text-xs font-extrabold border-2 transition ${
                myTeam === 'white'
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#EFF6FF]'
              }`}
            >
              {myTeam === 'white' ? '✓ White' : 'Join White'} ({whiteMembers.length})
            </button>
            <button
              type="button"
              onClick={() => onSelectSeat('black', myTeam === 'black' ? amEncryptor : false)}
              className={`px-3 py-2.5 rounded-xl text-xs font-extrabold border-2 transition ${
                myTeam === 'black'
                  ? 'bg-[#1F2430] text-white border-[#1F2430]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F1F5F9]'
              }`}
            >
              {myTeam === 'black' ? '✓ Black' : 'Join Black'} ({blackMembers.length})
            </button>
          </div>

          {myTeam && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => onSelectSeat(myTeam, !amEncryptor)}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border-2 transition ${
                  amEncryptor
                    ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                    : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5F3FF]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                {amEncryptor
                  ? `✓ Encryptor (Round ${Math.min(currentRound, 8)})`
                  : 'Become Round Encryptor'}
              </button>
              <p className="text-[11px] font-semibold text-[#525B6E] text-center">
                Encryptor gives 3 clues for their team&apos;s secret 3-digit code.
              </p>
            </div>
          )}

          {publicSeats.some((s) => s.team !== null) && (
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {publicSeats
                .filter((s) => s.team !== null)
                .map((s) => (
                  <span
                    key={s.memberId}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-bold text-[#1F2430] ${
                      s.team === 'white'
                        ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                        : 'bg-[#F1F5F9] border-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: getMarkerColor(s.colorId).hex }}
                    />
                    {s.name}
                    {s.isEncryptor && <span className="text-[#6D28D9] font-extrabold">★</span>}
                  </span>
                ))}
            </div>
          )}

          {myTeam && priv?.keywords && !hideMyVault && (
            <div className="pt-2.5 border-t border-[#E5DFD3] space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {priv.keywords.map((word, idx) => (
                  <div
                    key={word}
                    className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2 text-center"
                  >
                    <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-[#1F2430] text-white mb-0.5">
                      #{idx + 1}
                    </span>
                    <p className="font-display text-sm sm:text-base font-extrabold text-[#1F2430] leading-tight break-words">
                      {word}
                    </p>
                  </div>
                ))}
              </div>

              {amEncryptor && priv.activeCode && (
                <div className="rounded-xl p-3 border-2 border-[#7C3AED] bg-[#F5F3FF] space-y-2 text-center">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                    Encryptor Code — Round {Math.min(currentRound, 8)}
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    {priv.activeCode.map((digit, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="w-10 h-10 rounded-xl bg-[#1F2430] text-white font-display text-xl font-extrabold flex items-center justify-center">
                          {digit}
                        </span>
                        {i < 2 && <span className="font-extrabold text-[#525B6E]">—</span>}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {priv.activeCode.map((digit, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg bg-white border border-[#DDD6FE] px-1.5 py-1"
                      >
                        <p className="text-[10px] font-extrabold text-[#6B7280]">#{digit}</p>
                        <p className="font-bold text-[11px] sm:text-xs text-[#1F2430] leading-tight break-words">
                          {priv.keywords?.[digit - 1]}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </StageCard>
    );
  };

  const renderDossierGrid = (
    teamKey: TeamKey,
    columns: TeamDossierState['columns'],
    revealedCode: DecryptoCode | null,
    roundNum: number
  ) => (
    <div className="space-y-2.5">
      {revealedCode && (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#059669] text-xs font-extrabold text-[#065F46]">
          <Check className="w-3.5 h-3.5" />
          R{Math.min(roundNum, 8)} Code: {formatCode(revealedCode)}
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {([1, 2, 3, 4] as const).map((colNum) => {
          const entries = columns[colNum];
          return (
            <div
              key={colNum}
              className="rounded-xl bg-white border border-[#E5DFD3] overflow-hidden flex flex-col min-h-[104px]"
            >
              <div
                className={`px-2.5 py-1.5 text-center font-extrabold text-[11px] uppercase tracking-wider border-b ${
                  teamKey === 'white'
                    ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                    : 'bg-[#F1F5F9] text-[#1F2430] border-[#CBD5E1]'
                }`}
              >
                Keyword #{colNum}
              </div>
              <div className="p-2 space-y-1 flex-1">
                {entries.length === 0 ? (
                  <p className="text-[11px] text-[#6B7280] italic text-center pt-3">—</p>
                ) : (
                  entries.map((item, i) => (
                    <div
                      key={`${item.round}-${i}`}
                      className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                    >
                      <span className="font-bold text-[#1F2430] break-words min-w-0">
                        {item.clue}
                      </span>
                      <span className="text-[10px] font-extrabold text-[#6B7280] shrink-0">
                        R{item.round}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return <GuestSyncCard title="Syncing Decrypto…" />;
    }

    const guestGameOver = computeGameOverStatus(pub.round, pub.white, pub.black);
    const viewedTeam = pub[guestDossierTab];

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          left={`Rd ${Math.min(pub.round, 8)}/8`}
          items={[
            {
              label: 'White',
              value: `${pub.white.interceptions} Int · ${pub.white.miscommunications} Miss`,
              dotColor: '#2563EB',
            },
            {
              label: 'Black',
              value: `${pub.black.interceptions} Int · ${pub.black.miscommunications} Miss`,
              dotColor: '#1F2430',
            },
          ]}
          right={
            pub.round === 1 ? (
              <span
                title="Round 1: teammates only — rivals can't intercept yet"
                className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]"
              >
                R1: No Intercept
              </span>
            ) : undefined
          }
        />

        {pub.round === 1 && !guestGameOver && (
          <p className="text-[11px] font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-1.5">
            Round 1: teammates only — rivals can&apos;t intercept yet.
          </p>
        )}

        {guestGameOver && (
          <RoundEndCard
            eyebrow="Transmission Complete"
            title={guestGameOver.title}
            detail={guestGameOver.detail}
            tone={guestGameOver.tone}
            waitingMessage="Waiting for Host to start a new mission…"
          />
        )}

        {renderPersonalLiveVault(priv, pub.seats, pub.round, (team, isEncryptor) => {
          sync.sendAction('set-seat', { team, isEncryptor });
          setGuestDossierTab(team);
          playClick(soundEnabled);
        })}

        {priv?.isEncryptor && priv.team && (
          <StageCard
            title={
              pub[priv.team].revealedCodeThisRound
                ? `Code ${formatCode(pub[priv.team].revealedCodeThisRound!)} — Log Clues`
                : 'Log Your 3 Clues'
            }
            padding="compact"
          >
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {([0, 1, 2] as const).map((idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={guestClueDraft[idx]}
                    onChange={(e) => {
                      const next: [string, string, string] = [...guestClueDraft] as [
                        string,
                        string,
                        string,
                      ];
                      next[idx] = e.target.value;
                      setGuestClueDraft(next);
                    }}
                    placeholder={`Clue #${idx + 1}`}
                    className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                ))}
              </div>
              <PrimaryButton
                fullWidth
                icon={<Plus className="w-4 h-4" />}
                onClick={() =>
                  sync.sendAction('log-clues', { team: priv.team, clues: guestClueDraft })
                }
              >
                {pub[priv.team].revealedCodeThisRound
                  ? 'Update Clues on Table'
                  : 'Reveal Code & Log Clues'}
              </PrimaryButton>
            </div>
          </StageCard>
        )}

        <CollapsiblePanel title="Clue Dossier" icon={<Shield className="w-4 h-4" />} defaultOpen>
          <div className="space-y-3">
            <ChoicePills
              size="sm"
              options={[
                { value: 'white' as TeamKey, label: 'White Dossier' },
                { value: 'black' as TeamKey, label: 'Black Dossier' },
              ]}
              value={guestDossierTab}
              onChange={setGuestDossierTab}
            />
            {renderDossierGrid(
              guestDossierTab,
              viewedTeam.columns,
              viewedTeam.revealedCodeThisRound,
              pub.round
            )}
          </div>
        </CollapsiblePanel>

        {pub.finaleKeywords && (
          <StageCard title="All 8 Secret Keywords" padding="compact">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['white', 'black'] as const).map((tk) => (
                <div
                  key={tk}
                  className={`rounded-xl p-3 border ${
                    tk === 'white'
                      ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                      : 'bg-[#F1F5F9] border-[#CBD5E1]'
                  }`}
                >
                  <p className="text-[11px] font-extrabold uppercase text-[#1F2430] mb-2">
                    {tk === 'white' ? 'White Team' : 'Black Team'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {pub.finaleKeywords![tk].map((w, i) => (
                      <div
                        key={w}
                        className="bg-white rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-[#1F2430] border border-[#E5DFD3]"
                      >
                        #{i + 1}: {w}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </StageCard>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const gameOverStatus = computeGameOverStatus(round, teams.white, teams.black);

  const dealFreshGame = () => {
    setTeams(createInitialTeams());
    setRound(1);
    setActiveTeamTab('white');
    setWizardStep(0);
    setKeywordsChecked({ white: false, black: false });
    setClueInputs({ white: ['', '', ''], black: ['', '', ''] });
    setCodeRevealedThisRound({ white: false, black: false });
    setLoggedThisRound({ white: false, black: false });
    setShowAllKeywordsFinale(false);
    setWinAwardedToScorekeeper(false);
    setSeatMap((prev) => {
      const next: Record<string, DecryptoSeatAssignment> = {};
      Object.entries(prev).forEach(([id, seat]) => {
        next[id] = { ...seat, isEncryptor: false };
      });
      return next;
    });
    setVaultResetKey((k) => k + 1);
    playChime(soundEnabled);
  };

  const adjustToken = (
    teamKey: TeamKey,
    field: 'interceptions' | 'miscommunications',
    nextVal: number
  ) => {
    const clamped = Math.max(0, Math.min(2, nextVal));
    setTeams((prev) => ({
      ...prev,
      [teamKey]: {
        ...prev[teamKey],
        [field]: clamped,
      },
    }));
    if (clamped === 2) {
      playBuzzer(soundEnabled);
    } else {
      playClick(soundEnabled);
    }
  };

  const drawNewCodeForTeam = (teamKey: TeamKey) => {
    setTeams((prev) => ({
      ...prev,
      [teamKey]: {
        ...prev[teamKey],
        codePointer: (prev[teamKey].codePointer + 1) % prev[teamKey].codeDeck.length,
      },
    }));
    setCodeRevealedThisRound((prev) => ({ ...prev, [teamKey]: false }));
    setVaultResetKey((k) => k + 1);
    playClick(soundEnabled);
  };

  const updateClueDraft = (teamKey: TeamKey, slotIdx: 0 | 1 | 2, val: string) => {
    setClueInputs((prev) => {
      const next: [string, string, string] = [...prev[teamKey]] as [string, string, string];
      next[slotIdx] = val;
      return { ...prev, [teamKey]: next };
    });
  };

  const advanceRound = () => {
    setRound((r) => r + 1);
    setActiveTeamTab('white');
    setWizardStep(1); // Rd 2+ starts right at Step 2: Encryptor Code (Step 1 Keywords remains clickable!)
    setTeams((prev) => ({
      white: {
        ...prev.white,
        codePointer: (prev.white.codePointer + 1) % prev.white.codeDeck.length,
      },
      black: {
        ...prev.black,
        codePointer: (prev.black.codePointer + 1) % prev.black.codeDeck.length,
      },
    }));
    setClueInputs({ white: ['', '', ''], black: ['', '', ''] });
    setCodeRevealedThisRound({ white: false, black: false });
    setLoggedThisRound({ white: false, black: false });
    setSeatMap((prev) => {
      const next: Record<string, DecryptoSeatAssignment> = {};
      Object.entries(prev).forEach(([id, seat]) => {
        next[id] = { ...seat, isEncryptor: false };
      });
      return next;
    });
    setVaultResetKey((k) => k + 1);
    playChime(soundEnabled);
  };

  const switchTeam = (nextTeam: TeamKey) => {
    setActiveTeamTab(nextTeam);
    setVaultResetKey((k) => k + 1);
    playClick(soundEnabled);
  };

  const hostPublicSeats: DecryptoPublicSeat[] = sync.members.map((m) => ({
    memberId: m.id,
    name: m.name,
    colorId: m.colorId,
    team: seatMap[m.id]?.team ?? null,
    isEncryptor: Boolean(seatMap[m.id]?.isEncryptor),
  }));

  const otherTeam: TeamKey = activeTeamTab === 'white' ? 'black' : 'white';
  const totalLoggedCount =
    activeTeam.columns[1].length +
    activeTeam.columns[2].length +
    activeTeam.columns[3].length +
    activeTeam.columns[4].length;

  return (
    <div className="space-y-3">
      {/* Compact Score Strip */}
      <CompactScoreStrip
        left={`Rd ${Math.min(round, 8)}/8`}
        items={[
          {
            label: 'White',
            value: `${teams.white.interceptions} Int · ${teams.white.miscommunications} Miss`,
            dotColor: '#2563EB',
            highlight: activeTeamTab === 'white',
          },
          {
            label: 'Black',
            value: `${teams.black.interceptions} Int · ${teams.black.miscommunications} Miss`,
            dotColor: '#1F2430',
            highlight: activeTeamTab === 'black',
          },
        ]}
        right={
          round === 1 ? (
            <span
              title="Round 1: teammates only — rivals can't intercept yet"
              className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]"
            >
              R1: No Intercept
            </span>
          ) : undefined
        }
      />

      {/* 4-Step Round Wizard Bar */}
      <GameStepBar
        steps={WIZARD_STEPS}
        currentStep={wizardStep}
        allowFutureJump
        onStepClick={(idx) => {
          setWizardStep(idx);
          setVaultResetKey((k) => k + 1);
          playClick(soundEnabled);
        }}
        onBack={() => {
          setWizardStep((s) => Math.max(0, s - 1));
          playClick(soundEnabled);
        }}
        accentColor={game.accentColor}
        rightSlot={
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
              activeTeamTab === 'white'
                ? 'bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]'
                : 'bg-[#F1F5F9] text-[#1F2430] border border-[#CBD5E1]'
            }`}
          >
            {activeTeamTab === 'white' ? 'White' : 'Black'}
          </span>
        }
      />

      {/* Progressive Disclosure Options */}
      <OptionsDisclosure
        summary={[
          `${DECRYPTO_KEYWORDS.length} Keywords`,
          showAllKeywordsFinale ? '8 Words Open' : 'Reveal All 8',
        ]}
      >
        <div className="flex flex-wrap gap-2">
          <SecondaryButton
            size="sm"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={() => drawNewCodeForTeam(activeTeamTab)}
          >
            Redraw {activeTeamTab === 'white' ? 'White' : 'Black'} Code
          </SecondaryButton>

          <ConfirmButton
            label="New Mission"
            confirmLabel="Confirm New Mission?"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
            onConfirm={dealFreshGame}
          />

          {showAllKeywordsFinale ? (
            <SecondaryButton
              size="sm"
              icon={<EyeOff className="w-3.5 h-3.5" />}
              onClick={() => {
                setShowAllKeywordsFinale(false);
                playClick(soundEnabled);
              }}
            >
              Hide All 8 Keywords
            </SecondaryButton>
          ) : gameOverStatus ? (
            <SecondaryButton
              size="sm"
              icon={<Eye className="w-3.5 h-3.5" />}
              onClick={() => {
                setShowAllKeywordsFinale(true);
                playClick(soundEnabled);
              }}
            >
              Reveal All 8
            </SecondaryButton>
          ) : (
            <ConfirmButton
              label="Reveal All 8"
              confirmLabel="Confirm Reveal All 8?"
              icon={<Eye className="w-3.5 h-3.5" />}
              onConfirm={() => {
                setShowAllKeywordsFinale(true);
                playClick(soundEnabled);
              }}
            />
          )}
        </div>
      </OptionsDisclosure>

      {/* Game Over Card */}
      {gameOverStatus && (
        <RoundEndCard
          eyebrow="Transmission Complete"
          title={gameOverStatus.title}
          detail={gameOverStatus.detail}
          tone={gameOverStatus.tone}
          primaryAction={{
            label: 'New Mission (8 Fresh Keywords)',
            onClick: dealFreshGame,
            icon: <RefreshCw className="w-4 h-4" />,
          }}
          secondaryAction={
            !showAllKeywordsFinale
              ? {
                  label: 'Reveal All 8 Keywords',
                  onClick: () => {
                    setShowAllKeywordsFinale(true);
                    playClick(soundEnabled);
                  },
                  icon: <Eye className="w-4 h-4" />,
                }
              : undefined
          }
        >
          {(!codeRevealedThisRound.white || !codeRevealedThisRound.black) && round <= 8 && (
            <p className="text-xs font-bold text-[#92400E] mb-2">
              Finish both White &amp; Black turns in Round {round} in case both teams trigger end-game.
            </p>
          )}
          {gameOverStatus.tone !== 'amber' &&
            (() => {
              const winningTeam: TeamKey = gameOverStatus.tone === 'cobalt' ? 'white' : 'black';
              const winnerIds = Object.entries(seatMap)
                .filter(([, s]) => s.team === winningTeam)
                .map(([id]) => id)
                .filter((id) => players.some((p) => p.id === id));
              if (winnerIds.length === 0) return null;
              return !winAwardedToScorekeeper ? (
                <PrimaryButton
                  size="sm"
                  tone="emerald"
                  icon={<Trophy className="w-3.5 h-3.5" />}
                  onClick={() => {
                    winnerIds.forEach((id) =>
                      awardPoints(
                        id,
                        1,
                        `Decrypto Win (${winningTeam === 'white' ? 'White' : 'Black'} Team)`
                      )
                    );
                    setWinAwardedToScorekeeper(true);
                    playChime(soundEnabled);
                  }}
                >
                  Award +1 Win to {winningTeam === 'white' ? 'White' : 'Black'} Team
                </PrimaryButton>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-bold text-[#065F46]">
                  <Check className="w-3.5 h-3.5" />
                  Victory Recorded
                </span>
              );
            })()}
        </RoundEndCard>
      )}

      {/* Live Table Mode: Host's Own Fair Personal Vault */}
      {sync.isLiveRoom &&
        sync.me &&
        renderPersonalLiveVault(sync.myPrivate, hostPublicSeats, round, (team, isEncryptor) => {
          applySeatUpdate(sync.me!.id, team, isEncryptor);
        })}

      {/* STEP 1: SECRET KEYWORDS */}
      {wizardStep === 0 && (
        <div className="space-y-3">
          {!sync.isLiveRoom ? (
            <>
              <StageCard
                title="Team Secret Keywords"
                hint={
                  round === 1
                    ? "Round 1: teammates only — rivals can't intercept yet."
                    : 'Each team memorizes their 4 fixed words privately.'
                }
                accentColor={game.accentColor}
                padding="compact"
              >
                <ChoicePills
                  options={[
                    {
                      value: 'white' as TeamKey,
                      label: 'White Team',
                      badge: keywordsChecked.white ? '✓' : undefined,
                    },
                    {
                      value: 'black' as TeamKey,
                      label: 'Black Team',
                      badge: keywordsChecked.black ? '✓' : undefined,
                    },
                  ]}
                  value={activeTeamTab}
                  onChange={switchTeam}
                  accentColor={activeTeamTab === 'white' ? '#1D4ED8' : '#1F2430'}
                />
              </StageCard>

              <PassPhoneCard
                mode="tap"
                playerName={activeTeamTab === 'white' ? 'White Team' : 'Black Team'}
                markerColorId={activeTeamTab === 'white' ? 'cobalt' : 'slate'}
                resetKey={`kw-${activeTeamTab}-${vaultResetKey}`}
                title={`${activeTeamTab === 'white' ? 'White' : 'Black'} Team Keywords`}
                hint="Only this team should look."
                revealLabel={`Reveal ${activeTeamTab === 'white' ? 'White' : 'Black'} Keywords`}
                doneLabel={
                  !keywordsChecked[otherTeam]
                    ? `Hide & Pass to ${otherTeam === 'white' ? 'White' : 'Black'} Team`
                    : 'Hide & Continue to Code'
                }
                onDone={() => {
                  const nextChecked = { ...keywordsChecked, [activeTeamTab]: true };
                  setKeywordsChecked(nextChecked);
                  if (!nextChecked[otherTeam]) {
                    setActiveTeamTab(otherTeam);
                    setVaultResetKey((k) => k + 1);
                  } else {
                    setActiveTeamTab('white');
                    setWizardStep(1);
                    setVaultResetKey((k) => k + 1);
                  }
                  playClick(soundEnabled);
                }}
              >
                <div className="grid grid-cols-2 gap-2.5">
                  {activeTeam.keywords.map((word, idx) => (
                    <div
                      key={word}
                      className="rounded-xl bg-[#FAF7F2] border-2 border-[#E5DFD3] p-3 text-center"
                    >
                      <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-[#1F2430] text-white mb-1">
                        #{idx + 1}
                      </span>
                      <p className="font-display text-lg sm:text-xl font-extrabold text-[#1F2430]">
                        {word}
                      </p>
                    </div>
                  ))}
                </div>
              </PassPhoneCard>

              <SecondaryButton
                fullWidth
                variant="warm"
                trailingIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => {
                  setWizardStep(1);
                  playClick(soundEnabled);
                }}
              >
                Skip to Round {Math.min(round, 8)} Code
              </SecondaryButton>
            </>
          ) : (
            <StageCard
              title="Teams Ready?"
              hint="Everyone joins White or Black above to see their 4 keywords privately."
              padding="compact"
            >
              <PrimaryButton
                fullWidth
                trailingIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => {
                  setWizardStep(1);
                  playClick(soundEnabled);
                }}
              >
                Start Round {Math.min(round, 8)} — Encryptor Code
              </PrimaryButton>
            </StageCard>
          )}
        </div>
      )}

      {/* STEP 2: ENCRYPTOR 3-DIGIT CODE */}
      {wizardStep === 1 && (
        <div className="space-y-3">
          <StageCard
            title={`Round ${Math.min(round, 8)} Encryptor`}
            hint="Encryptor gives 3 clues matching their team's secret 3-digit code."
            accentColor={game.accentColor}
            padding="compact"
          >
            <ChoicePills
              options={[
                {
                  value: 'white' as TeamKey,
                  label: 'White Turn',
                  badge: codeRevealedThisRound.white ? '✓' : undefined,
                },
                {
                  value: 'black' as TeamKey,
                  label: 'Black Turn',
                  badge: codeRevealedThisRound.black ? '✓' : undefined,
                },
              ]}
              value={activeTeamTab}
              onChange={switchTeam}
              accentColor={activeTeamTab === 'white' ? '#1D4ED8' : '#1F2430'}
            />
          </StageCard>

          {!sync.isLiveRoom ? (
            <PassPhoneCard
              mode="hold"
              playerName={`${activeTeamTab === 'white' ? 'White' : 'Black'} Encryptor`}
              markerColorId={activeTeamTab === 'white' ? 'indigo' : 'plum'}
              resetKey={`code-${activeTeamTab}-${vaultResetKey}`}
              title={`${activeTeamTab === 'white' ? 'White' : 'Black'} Encryptor Code`}
              hint="Hold privately to see your 3-digit code."
              revealLabel="Hold to Peek 3-Digit Code"
            >
              <div className="space-y-3 text-center">
                <div className="flex items-center justify-center gap-2">
                  {currentCode.map((digit, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-12 h-12 rounded-2xl bg-[#1F2430] text-white font-display text-2xl font-extrabold flex items-center justify-center">
                        {digit}
                      </span>
                      {i < 2 && <span className="font-extrabold text-[#525B6E]">—</span>}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {currentCode.map((digit, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-2 py-2"
                    >
                      <p className="text-[10px] font-extrabold uppercase text-[#6B7280]">
                        Clue {idx + 1} (#{digit})
                      </p>
                      <p className="font-bold text-[11px] sm:text-sm text-[#1F2430] leading-tight break-words">
                        {activeTeam.keywords[digit - 1]}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </PassPhoneCard>
          ) : (
            <StageCard
              title={`${activeTeamTab === 'white' ? 'White' : 'Black'} Encryptor Transmitting`}
              hint="Encryptor toggles Become Round Encryptor in their Vault above to view the code privately."
              padding="compact"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#525B6E]">
                <Users className="w-4 h-4 text-[#6D28D9]" />
                {hostPublicSeats.find((s) => s.team === activeTeamTab && s.isEncryptor)?.name
                  ? `Active Encryptor: ${hostPublicSeats.find((s) => s.team === activeTeamTab && s.isEncryptor)?.name}`
                  : 'Waiting for an Encryptor to claim the seat…'}
              </div>
            </StageCard>
          )}

          <PrimaryButton
            fullWidth
            size="lg"
            trailingIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => {
              setWizardStep(2);
              playClick(soundEnabled);
            }}
          >
            Next: Guess &amp; Log Clues
          </PrimaryButton>
        </div>
      )}

      {/* STEP 3: GUESS & LOG CLUES */}
      {wizardStep === 2 && (
        <StageCard
          title={`${activeTeamTab === 'white' ? 'White' : 'Black'} Team Clues (Rd ${Math.min(round, 8)})`}
          hint={
            round === 1
              ? "Round 1: teammates only — rivals can't intercept yet."
              : 'Rivals intercept first, then own team decodes.'
          }
          accentColor={game.accentColor}
          padding="compact"
          footer={
            <>
              <PrimaryButton
                fullWidth={!codeRevealedThisRound[activeTeamTab]}
                className={codeRevealedThisRound[activeTeamTab] ? 'flex-1' : ''}
                icon={<Plus className="w-4 h-4" />}
                onClick={() => logCluesForTeam(activeTeamTab, clueInputs[activeTeamTab])}
              >
                {loggedThisRound[activeTeamTab]
                  ? `Update Clues (${formatCode(currentCode)})`
                  : codeRevealedThisRound[activeTeamTab]
                    ? `Log Clues (${formatCode(currentCode)})`
                    : 'Reveal Code & Log Clues'}
              </PrimaryButton>
              {codeRevealedThisRound[activeTeamTab] && (
                <SecondaryButton
                  variant="warm"
                  trailingIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => {
                    if (!codeRevealedThisRound[otherTeam]) {
                      setActiveTeamTab(otherTeam);
                      setWizardStep(1);
                      setVaultResetKey((k) => k + 1);
                    } else {
                      setWizardStep(3);
                    }
                    playClick(soundEnabled);
                  }}
                >
                  {!codeRevealedThisRound[otherTeam]
                    ? `Next: ${otherTeam === 'white' ? 'White' : 'Black'} Turn`
                    : 'Score Tokens'}
                </SecondaryButton>
              )}
            </>
          }
        >
          <div className="space-y-3">
            <ChoicePills
              size="sm"
              options={[
                {
                  value: 'white' as TeamKey,
                  label: 'White',
                  badge: codeRevealedThisRound.white ? '✓' : undefined,
                },
                {
                  value: 'black' as TeamKey,
                  label: 'Black',
                  badge: codeRevealedThisRound.black ? '✓' : undefined,
                },
              ]}
              value={activeTeamTab}
              onChange={switchTeam}
              accentColor={activeTeamTab === 'white' ? '#1D4ED8' : '#1F2430'}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {([0, 1, 2] as const).map((slotIdx) => (
                <div key={slotIdx}>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1">
                    Clue {slotIdx + 1}
                  </label>
                  <input
                    type="text"
                    value={clueInputs[activeTeamTab][slotIdx]}
                    onChange={(e) => updateClueDraft(activeTeamTab, slotIdx, e.target.value)}
                    placeholder={`Spoken clue #${slotIdx + 1}`}
                    className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              ))}
            </div>

            {codeRevealedThisRound[activeTeamTab] && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ECFDF5] border border-[#059669] px-3.5 py-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#065F46]">
                  <Check className="w-4 h-4" />
                  True Code: {formatCode(currentCode)}
                </span>
                <span className="text-[11px] font-bold text-[#065F46]">
                  {currentCode.map((d) => `#${d}`).join(' · ')}
                </span>
              </div>
            )}
          </div>
        </StageCard>
      )}

      {/* STEP 4: TOKENS & NEXT ROUND */}
      {wizardStep === 3 && (
        <StageCard
          title={`Round ${Math.min(round, 8)} Tokens`}
          hint="Tap tokens earned this round (2 Interceptions = Win, 2 Miscommunications = Loss)."
          accentColor={game.accentColor}
          padding="compact"
          footer={
            <PrimaryButton
              fullWidth
              size="lg"
              tone="emerald"
              trailingIcon={<ArrowRight className="w-4 h-4" />}
              onClick={advanceRound}
            >
              Finish Round {Math.min(round, 8)} → Next Round
            </PrimaryButton>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(['white', 'black'] as const).map((teamKey) => {
              const team = teams[teamKey];
              const isWhite = teamKey === 'white';
              return (
                <div
                  key={teamKey}
                  className={`rounded-xl border p-3 space-y-2.5 ${
                    isWhite
                      ? 'bg-[#EFF6FF]/70 border-[#BFDBFE]'
                      : 'bg-[#F1F5F9] border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${
                        isWhite ? 'bg-[#1D4ED8] text-white' : 'bg-[#1F2430] text-white'
                      }`}
                    >
                      {isWhite ? 'White Team' : 'Black Team'}
                    </span>
                    <span className="text-xs font-bold text-[#525B6E]">
                      Net {team.interceptions - team.miscommunications}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-[#E5DFD3]">
                    <span className="text-xs font-extrabold text-[#065F46]">Interceptions</span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2].map((n) => {
                        const active = team.interceptions >= n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() =>
                              adjustToken(
                                teamKey,
                                'interceptions',
                                active && team.interceptions === n ? n - 1 : n
                              )
                            }
                            className={`w-8 h-8 rounded-lg font-extrabold text-xs border-2 transition flex items-center justify-center ${
                              active
                                ? 'bg-[#047857] text-white border-[#047857]'
                                : 'bg-[#FAF7F2] text-[#525B6E] border-[#D3C9B8]'
                            }`}
                          >
                            {active ? <Check className="w-3.5 h-3.5" /> : n}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-[#E5DFD3]">
                    <span className="text-xs font-extrabold text-[#9F1239]">Miscomms</span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2].map((n) => {
                        const active = team.miscommunications >= n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() =>
                              adjustToken(
                                teamKey,
                                'miscommunications',
                                active && team.miscommunications === n ? n - 1 : n
                              )
                            }
                            className={`w-8 h-8 rounded-lg font-extrabold text-xs border-2 transition flex items-center justify-center ${
                              active
                                ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                : 'bg-[#FAF7F2] text-[#525B6E] border-[#D3C9B8]'
                            }`}
                          >
                            {active ? <AlertTriangle className="w-3.5 h-3.5" /> : n}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </StageCard>
      )}

      {/* 4-Column Clue Dossier (Collapsed on Steps 1-2, Auto-Open on Step 3) */}
      <CollapsiblePanel
        title={`${activeTeamTab === 'white' ? 'White' : 'Black'} Clue Dossier`}
        badge={totalLoggedCount > 0 ? `${totalLoggedCount} clues` : undefined}
        icon={<Shield className="w-4 h-4" />}
        open={dossierOpen}
        onOpenChange={setDossierOpen}
      >
        <div className="space-y-3">
          <ChoicePills
            size="sm"
            options={[
              { value: 'white' as TeamKey, label: 'White' },
              { value: 'black' as TeamKey, label: 'Black' },
            ]}
            value={activeTeamTab}
            onChange={switchTeam}
            accentColor={activeTeamTab === 'white' ? '#1D4ED8' : '#1F2430'}
          />
          {renderDossierGrid(
            activeTeamTab,
            activeTeam.columns,
            codeRevealedThisRound[activeTeamTab] ? currentCode : null,
            round
          )}
        </div>
      </CollapsiblePanel>

      {/* End-of-Game 8-Keyword Reveal (shown ONLY when toggled open) */}
      {showAllKeywordsFinale && (
        <StageCard
          title="All 8 Secret Keywords"
          padding="compact"
          headerAction={
            <SecondaryButton
              size="sm"
              icon={<EyeOff className="w-3.5 h-3.5" />}
              onClick={() => {
                setShowAllKeywordsFinale(false);
                playClick(soundEnabled);
              }}
            >
              Hide
            </SecondaryButton>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(['white', 'black'] as const).map((tk) => (
              <div
                key={tk}
                className={`rounded-xl p-3 border ${
                  tk === 'white'
                    ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                    : 'bg-[#F1F5F9] border-[#CBD5E1]'
                }`}
              >
                <p className="text-[11px] font-extrabold uppercase text-[#1F2430] mb-2 flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  {tk === 'white' ? 'White Team' : 'Black Team'}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {teams[tk].keywords.map((w, i) => (
                    <div
                      key={w}
                      className="bg-white rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-[#1F2430] border border-[#E5DFD3]"
                    >
                      #{i + 1}: {w}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </StageCard>
      )}
    </div>
  );
};

export default DecryptoModule;
