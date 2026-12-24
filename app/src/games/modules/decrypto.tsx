import type React from 'react';
import { useEffect, useState } from 'react';
import {
  Shield,
  KeyRound,
  RefreshCw,
  AlertTriangle,
  Radio,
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
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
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
        detail: `Both teams triggered end-game! White Team leads net tokens (${whiteNet} vs ${blackNet}).`,
        tone: 'cobalt' as const,
      };
    }
    if (blackNet > whiteNet) {
      return {
        title: 'Black Team Wins on Tiebreaker!',
        detail: `Both teams triggered end-game! Black Team leads net tokens (${blackNet} vs ${whiteNet}).`,
        tone: 'slate' as const,
      };
    }
    return {
      title: 'DEADLOCK TIEBREAKER!',
      detail:
        'Net tokens are tied! Each team now guesses the opposing team’s 4 secret Keywords — most correct wins!',
      tone: 'amber' as const,
    };
  }

  if (whiteWinTrigger) {
    return {
      title: 'WHITE TEAM WINS!',
      detail: whiteWon
        ? 'White Team collected 2 Interception Tokens!'
        : 'Black Team suffered 2 Miscommunication Tokens!',
      tone: 'cobalt' as const,
    };
  }

  if (blackWinTrigger) {
    return {
      title: 'BLACK TEAM WINS!',
      detail: blackWon
        ? 'Black Team collected 2 Interception Tokens!'
        : 'White Team suffered 2 Miscommunication Tokens!',
      tone: 'slate' as const,
    };
  }

  if (roundLimitReached) {
    if (whiteNet > blackNet) {
      return {
        title: '8 Rounds Complete — White Team Wins!',
        detail: `Net score (Interceptions − Miscommunications): White ${whiteNet} vs Black ${blackNet}.`,
        tone: 'cobalt' as const,
      };
    }
    if (blackNet > whiteNet) {
      return {
        title: '8 Rounds Complete — Black Team Wins!',
        detail: `Net score (Interceptions − Miscommunications): Black ${blackNet} vs White ${whiteNet}.`,
        tone: 'slate' as const,
      };
    }
    return {
      title: '8 Rounds Complete — Keyword Tiebreaker!',
      detail:
        'Net scores are tied! Each team guesses the rival’s 4 secret Keywords to break the tie!',
      tone: 'amber' as const,
    };
  }

  return null;
}

const DecryptoModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<DecryptoPublicState, DecryptoPrivateState>(game.id);

  const [teams, setTeams] = useState(() => createInitialTeams());
  const [round, setRound] = useState(1);
  const [activeTeamTab, setActiveTeamTab] = useState<TeamKey>('white');
  const [vaultResetKey, setVaultResetKey] = useState(0);
  const [showAllKeywordsFinale, setShowAllKeywordsFinale] = useState(false);
  const [confirmEarlyKeywordReveal, setConfirmEarlyKeywordReveal] = useState(false);
  const [winAwardedToScorekeeper, setWinAwardedToScorekeeper] = useState(false);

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

  const applySeatUpdate = (memberId: string, team: TeamKey, isEncryptor: boolean) => {
    setSeatMap((prev) => {
      const next: Record<string, DecryptoSeatAssignment> = { ...prev };
      // If becoming Encryptor for a team, clear Encryptor flag from teammates on the same team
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
      // Replace any entries for this exact round so clues can be edited/added safely after reveal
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

  // Host listens for Guest seat changes (`set-seat`) & Guest Encryptor clue logging (`log-clues`)!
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

  // Host publishes Live Table state with STRICT ZERO-LEAK PRIVACY!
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
      // STRICTLY null unless Host opens the End-of-Game 8-Keyword Finale!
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

  // Shared Personal Espionage Vault Card (used by BOTH Host and Guests in Live Table mode!)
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
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4 border-2 border-[#2563EB]/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#1D4ED8]" />
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#1F2430] leading-tight">
                Your Codebreaker Seat &amp; Private Team Vault
              </h3>
              <p className="text-xs text-[#525B6E]">
                Join White or Black Team to unlock ONLY your team&apos;s 4 secret keywords — toggle
                Encryptor on your turn to see the 3-digit code!
              </p>
            </div>
          </div>
          {myTeam && (
            <button
              type="button"
              onClick={() => setHideMyVault((h) => !h)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              {hideMyVault ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {hideMyVault ? 'Show My Vault' : 'Hide Vault'}
            </button>
          )}
        </div>

        {/* Team + Encryptor Self-Service Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectSeat('white', myTeam === 'white' ? amEncryptor : false)}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold border-2 transition ${
              myTeam === 'white'
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-sm'
                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#EFF6FF]'
            }`}
          >
            {myTeam === 'white' ? '✓ White Team' : 'Join White Team'} ({whiteMembers.length})
          </button>
          <button
            type="button"
            onClick={() => onSelectSeat('black', myTeam === 'black' ? amEncryptor : false)}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold border-2 transition ${
              myTeam === 'black'
                ? 'bg-[#1F2430] text-white border-[#1F2430] shadow-sm'
                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F1F5F9]'
            }`}
          >
            {myTeam === 'black' ? '✓ Black Team' : 'Join Black Team'} ({blackMembers.length})
          </button>

          {myTeam && (
            <button
              type="button"
              onClick={() => onSelectSeat(myTeam, !amEncryptor)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold border-2 transition ${
                amEncryptor
                  ? 'bg-[#6D28D9] text-white border-[#6D28D9] shadow-sm'
                  : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5F3FF]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {amEncryptor ? '✓ I Am Encryptor (Round ' + Math.min(currentRound, 8) + ')' : 'Become Round Encryptor'}
            </button>
          )}
        </div>

        {/* Team Roster Chips */}
        {publicSeats.some((s) => s.team !== null) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 flex flex-wrap items-center gap-1.5">
              <span className="font-extrabold text-[#1E40AF] uppercase mr-1">White:</span>
              {whiteMembers.length === 0 ? (
                <span className="text-[#6B7280] italic">No agents yet</span>
              ) : (
                whiteMembers.map((s) => (
                  <span
                    key={s.memberId}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#BFDBFE] font-bold text-[#1F2430]"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: getMarkerColor(s.colorId).hex }}
                    />
                    {s.name}
                    {s.isEncryptor && (
                      <span className="text-[10px] font-extrabold text-[#6D28D9]">★ENC</span>
                    )}
                  </span>
                ))
              )}
            </div>
            <div className="rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] px-3 py-2 flex flex-wrap items-center gap-1.5">
              <span className="font-extrabold text-[#1F2430] uppercase mr-1">Black:</span>
              {blackMembers.length === 0 ? (
                <span className="text-[#6B7280] italic">No agents yet</span>
              ) : (
                blackMembers.map((s) => (
                  <span
                    key={s.memberId}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#CBD5E1] font-bold text-[#1F2430]"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: getMarkerColor(s.colorId).hex }}
                    />
                    {s.name}
                    {s.isEncryptor && (
                      <span className="text-[10px] font-extrabold text-[#6D28D9]">★ENC</span>
                    )}
                  </span>
                ))
              )}
            </div>
          </div>
        )}

        {/* Private Keywords & Encryptor Code Display */}
        {myTeam && priv?.keywords && !hideMyVault && (
          <div className="pt-3 border-t border-[#E5DFD3] grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div
              className={`rounded-xl p-4 border-2 ${
                myTeam === 'white'
                  ? 'bg-[#EFF6FF]/70 border-[#2563EB]'
                  : 'bg-[#F1F5F9] border-[#334155]'
              }`}
            >
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1F2430] mb-2.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                {myTeam === 'white' ? 'White Team' : 'Black Team'} Secret Keywords (#1–#4)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {priv.keywords.map((word, idx) => (
                  <div
                    key={word}
                    className="rounded-xl bg-white border border-[#E5DFD3] p-2.5 text-center"
                  >
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-extrabold bg-[#1F2430] text-white mb-0.5">
                      #{idx + 1}
                    </span>
                    <p className="font-display text-base sm:text-lg font-extrabold text-[#1F2430]">
                      {word}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {amEncryptor && priv.activeCode ? (
              <div className="rounded-xl p-4 border-2 border-[#7C3AED] bg-[#F5F3FF]/80 space-y-3 text-center flex flex-col justify-center">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                  Encryptor Eyes Only — Round {Math.min(currentRound, 8)} Code Card
                </p>
                <div className="flex items-center justify-center gap-2">
                  {priv.activeCode.map((digit, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-11 h-11 rounded-2xl bg-[#1F2430] text-white font-display text-2xl font-extrabold flex items-center justify-center shadow-sm">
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
                      className="rounded-lg bg-white border border-[#DDD6FE] px-2 py-1.5"
                    >
                      <p className="text-[10px] font-extrabold uppercase text-[#6B7280]">
                        Clue {idx + 1} (#{digit})
                      </p>
                      <p className="font-bold text-xs text-[#1F2430] truncate">
                        {priv.keywords?.[digit - 1]}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl p-4 border border-dashed border-[#D3C9B8] bg-[#FAF7F2] flex flex-col items-center justify-center text-center text-xs text-[#525B6E]">
                <KeyRound className="w-6 h-6 text-[#94A3B8] mb-1.5" />
                <p className="font-bold text-[#1F2430]">Decoder Mode</p>
                <p className="mt-0.5">
                  Tap <strong>Become Round Encryptor</strong> above when it&apos;s your turn to
                  transmit this round&apos;s secret 3-digit code!
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Establishing Encrypted Decrypto Channel…
          </h3>
        </div>
      );
    }

    const guestGameOver = computeGameOverStatus(pub.round, pub.white, pub.black);
    const viewedTeam = pub[guestDossierTab];

    return (
      <div className="space-y-5">
        {/* Top Bar */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Live · Round {Math.min(pub.round, 8)} / 8
            </span>
            {pub.round === 1 && (
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                Round 1: No Interception Attempt!
              </span>
            )}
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

        {/* Game Over Banner */}
        {guestGameOver && (
          <div className="cardstock-card rounded-2xl p-5 border-2 border-[#2563EB] bg-[#EFF6FF] text-center space-y-1">
            <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
              {guestGameOver.title}
            </h3>
            <p className="text-sm text-[#525B6E]">{guestGameOver.detail}</p>
          </div>
        )}

        {/* Guest Self-Service Seat & Private Vault */}
        {renderPersonalLiveVault(priv, pub.seats, pub.round, (team, isEncryptor) => {
          sync.sendAction('set-seat', { team, isEncryptor });
          setGuestDossierTab(team);
          playClick(soundEnabled);
        })}

        {/* Guest Encryptor Quick Clue Logger (stays open after reveal so blank/edited clues can still be logged!) */}
        {priv?.isEncryptor && priv.team && (
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3 bg-[#FAF7F2]">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
              {pub[priv.team].revealedCodeThisRound
                ? `Code Revealed (${formatCode(pub[priv.team].revealedCodeThisRound!)}) — Log or Update Your 3 Clues`
                : 'Encryptor Action: Log Your 3 Spoken Clues After Teams Guess'}
            </p>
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
                  placeholder={`Clue #${idx + 1}...`}
                  className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                sync.sendAction('log-clues', { team: priv.team, clues: guestClueDraft })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              {pub[priv.team].revealedCodeThisRound
                ? 'Log / Update Clues on Table'
                : 'Reveal True Code & Log Clues to Table'}
            </button>
          </div>
        )}

        {/* Read-Only Token Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['white', 'black'] as const).map((tk) => {
            const t = pub[tk];
            return (
              <div
                key={tk}
                className={`rounded-2xl border-2 p-4 flex items-center justify-between gap-2 ${
                  tk === 'white'
                    ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                    : 'bg-[#F1F5F9] border-[#CBD5E1]'
                }`}
              >
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase ${
                    tk === 'white' ? 'bg-[#1D4ED8] text-white' : 'bg-[#1F2430] text-white'
                  }`}
                >
                  {tk === 'white' ? 'White Team' : 'Black Team'}
                </span>
                <div className="flex items-center gap-3 text-xs font-extrabold">
                  <span className="text-[#065F46]">INT: {t.interceptions}/2</span>
                  <span className="text-[#9F1239]">MIS: {t.miscommunications}/2</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Public 4-Column Clue Dossiers */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] gap-1">
              <button
                type="button"
                onClick={() => setGuestDossierTab('white')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  guestDossierTab === 'white'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-[#1F2430] hover:bg-white'
                }`}
              >
                White Dossier
              </button>
              <button
                type="button"
                onClick={() => setGuestDossierTab('black')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  guestDossierTab === 'black'
                    ? 'bg-[#1F2430] text-white'
                    : 'text-[#1F2430] hover:bg-white'
                }`}
              >
                Black Dossier
              </button>
            </div>
            {viewedTeam.revealedCodeThisRound && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#059669] text-xs font-extrabold text-[#065F46]">
                <Check className="w-3.5 h-3.5" />
                R{pub.round} Code: {formatCode(viewedTeam.revealedCodeThisRound)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {([1, 2, 3, 4] as const).map((colNum) => {
              const entries = viewedTeam.columns[colNum];
              return (
                <div
                  key={colNum}
                  className="rounded-xl bg-white border-2 border-[#E5DFD3] overflow-hidden flex flex-col min-h-[120px]"
                >
                  <div
                    className={`px-3 py-2 text-center font-extrabold text-xs uppercase tracking-widest border-b ${
                      guestDossierTab === 'white'
                        ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                        : 'bg-[#F1F5F9] text-[#1F2430] border-[#CBD5E1]'
                    }`}
                  >
                    Keyword #{colNum}
                  </div>
                  <div className="p-2.5 space-y-1.5 flex-1">
                    {entries.length === 0 ? (
                      <p className="text-xs text-[#525B6E] italic text-center pt-4">No clues yet</p>
                    ) : (
                      entries.map((item, i) => (
                        <div
                          key={`${item.round}-${i}`}
                          className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                        >
                          <span className="font-bold text-[#1F2430] break-words">{item.clue}</span>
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

        {/* End-of-Game Finale 8-Keyword Reveal (ONLY if Host opened it) */}
        {pub.finaleKeywords && (
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF] mb-2">
                White Team Keywords
              </p>
              <div className="grid grid-cols-2 gap-2">
                {pub.finaleKeywords.white.map((w, i) => (
                  <div
                    key={w}
                    className="bg-white rounded-lg px-3 py-2 text-xs font-extrabold text-[#1F2430] border border-[#BFDBFE]"
                  >
                    #{i + 1}: {w}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] p-3.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430] mb-2">
                Black Team Keywords
              </p>
              <div className="grid grid-cols-2 gap-2">
                {pub.finaleKeywords.black.map((w, i) => (
                  <div
                    key={w}
                    className="bg-white rounded-lg px-3 py-2 text-xs font-extrabold text-[#1F2430] border border-[#CBD5E1]"
                  >
                    #{i + 1}: {w}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const gameOverStatus = computeGameOverStatus(round, teams.white, teams.black);

  const dealFreshGame = () => {
    setTeams(createInitialTeams());
    setRound(1);
    setClueInputs({ white: ['', '', ''], black: ['', '', ''] });
    setCodeRevealedThisRound({ white: false, black: false });
    setLoggedThisRound({ white: false, black: false });
    setShowAllKeywordsFinale(false);
    setConfirmEarlyKeywordReveal(false);
    setWinAwardedToScorekeeper(false);
    // Clear Encryptor flags while preserving White/Black team assignments for fast rematches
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
    // Clear Encryptor roles so previous round's Encryptors don't peek at next round's secret code!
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

  const renderTokenTrackerCard = (teamKey: TeamKey) => {
    const team = teams[teamKey];
    const isWhite = teamKey === 'white';
    const label = isWhite ? 'White Team' : 'Black Team';
    const accentBg = isWhite ? 'bg-[#EFF6FF] border-[#BFDBFE]' : 'bg-[#F1F5F9] border-[#CBD5E1]';
    const badgeBg = isWhite ? 'bg-[#1D4ED8] text-white' : 'bg-[#1F2430] text-white';

    return (
      <div className={`rounded-2xl border-2 p-4 space-y-3 ${accentBg}`}>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${badgeBg}`}
          >
            {label}
          </span>
          <span className="text-xs font-bold text-[#525B6E]">
            Net:{' '}
            <strong className="text-[#1F2430]">
              {team.interceptions - team.miscommunications}
            </strong>
          </span>
        </div>

        {/* Interception Tokens (2 = Win) */}
        <div className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2.5 border border-[#E5DFD3]">
          <div>
            <p className="text-xs font-extrabold text-[#065F46]">Interceptions</p>
            <p className="text-[11px] text-[#525B6E]">2 = Instant Win!</p>
          </div>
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
                  className={`w-9 h-9 rounded-xl font-extrabold text-xs border-2 transition flex items-center justify-center ${
                    active
                      ? 'bg-[#047857] text-white border-[#047857] shadow-sm'
                      : 'bg-[#FAF7F2] text-[#6B7280] border-[#D3C9B8] hover:border-[#059669]'
                  }`}
                  title={`Set ${label} Interceptions to ${n}`}
                >
                  {active ? <Check className="w-4 h-4" /> : n}
                </button>
              );
            })}
          </div>
        </div>

        {/* Miscommunication Tokens (2 = Lose) */}
        <div className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2.5 border border-[#E5DFD3]">
          <div>
            <p className="text-xs font-extrabold text-[#9F1239]">Miscommunications</p>
            <p className="text-[11px] text-[#525B6E]">2 = Instant Loss!</p>
          </div>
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
                  className={`w-9 h-9 rounded-xl font-extrabold text-xs border-2 transition flex items-center justify-center ${
                    active
                      ? 'bg-[#BE123C] text-white border-[#BE123C] shadow-sm'
                      : 'bg-[#FAF7F2] text-[#6B7280] border-[#D3C9B8] hover:border-[#E11D48]'
                  }`}
                  title={`Set ${label} Miscommunications to ${n}`}
                >
                  {active ? <AlertTriangle className="w-4 h-4" /> : n}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const hostPublicSeats: DecryptoPublicSeat[] = sync.members.map((m) => ({
    memberId: m.id,
    name: m.name,
    colorId: m.colorId,
    team: seatMap[m.id]?.team ?? null,
    isEncryptor: Boolean(seatMap[m.id]?.isEncryptor),
  }));

  return (
    <div className="space-y-5">
      {/* Top Espionage Status Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
            <Radio className="w-3.5 h-3.5" />
            Round {Math.min(round, 8)} / 8
          </span>
          {sync.isLiveRoom && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              Live · {sync.members.length} Agents
            </span>
          )}
          {round === 1 && (
            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              Round 1 Rule: No Interception Attempt!
            </span>
          )}
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]">
            {DECRYPTO_KEYWORDS.length}-Word Pool · 24 Code Permutations
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
            Scorekeeper
          </button>
          <button
            type="button"
            onClick={dealFreshGame}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            New Mission (8 Fresh Keywords)
          </button>
        </div>
      </div>

      {/* Victory / Defeat / Tiebreaker Banner */}
      {gameOverStatus && (
        <div
          className={`cardstock-card rounded-2xl p-5 border-2 text-center space-y-2.5 ${
            gameOverStatus.tone === 'cobalt'
              ? 'bg-[#EFF6FF] border-[#2563EB]'
              : gameOverStatus.tone === 'amber'
                ? 'bg-[#FFFBEB] border-[#D97706]'
                : 'bg-[#F1F5F9] border-[#334155]'
          }`}
        >
          <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#1F2430] text-white">
            Transmission Complete
          </span>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {gameOverStatus.title}
          </h3>
          <p className="text-sm text-[#525B6E] max-w-xl mx-auto">{gameOverStatus.detail}</p>
          {(!codeRevealedThisRound.white || !codeRevealedThisRound.black) && round <= 8 && (
            <p className="text-xs font-bold text-[#92400E]">
              Reminder: finish BOTH White &amp; Black transmissions in Round {round} before
              finalizing in case both teams trigger end-game in the same round!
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
                <button
                  type="button"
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
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  Award +1 Win to {winningTeam === 'white' ? 'White' : 'Black'} Team in Scorekeeper
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-bold text-[#065F46]">
                  <Check className="w-3.5 h-3.5" />
                  Team Victory Recorded in Scorekeeper!
                </span>
              );
            })()}
        </div>
      )}

      {/* Live Table Mode: Host's OWN Fair Personal Vault (strictly zero-leak — Host NEVER sees rival secrets!) */}
      {sync.isLiveRoom &&
        sync.me &&
        renderPersonalLiveVault(sync.myPrivate, hostPublicSeats, round, (team, isEncryptor) => {
          applySeatUpdate(sync.me!.id, team, isEncryptor);
        })}

      {/* Token Trackers: White Team vs. Black Team */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderTokenTrackerCard('white')}
        {renderTokenTrackerCard('black')}
      </div>

      {/* Active Team Console Switcher */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5DFD3]">
          <div className="inline-flex p-1 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveTeamTab('white');
                setVaultResetKey((k) => k + 1);
                playClick(soundEnabled);
              }}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition ${
                activeTeamTab === 'white'
                  ? 'bg-[#1D4ED8] text-white shadow-sm'
                  : 'text-[#1F2430] hover:bg-white'
              }`}
            >
              White Team Console
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTeamTab('black');
                setVaultResetKey((k) => k + 1);
                playClick(soundEnabled);
              }}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition ${
                activeTeamTab === 'black'
                  ? 'bg-[#1F2430] text-white shadow-sm'
                  : 'text-[#1F2430] hover:bg-white'
              }`}
            >
              Black Team Console
            </button>
          </div>

          <button
            type="button"
            onClick={advanceRound}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
          >
            Finish Round {Math.min(round, 8)} → Next Round
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Official 4-Step Round Flow Strip */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
          {[
            '1. Encryptor Draws Code',
            round === 1 ? '2. Skip Interception (R1)' : '2. Rival Intercepts First',
            '3. Own Team Decodes',
            '4. Reveal & Log #1–#4',
          ].map((label, idx) => (
            <span
              key={label}
              className={`px-2.5 py-1 rounded-lg border ${
                idx === 1 && round === 1
                  ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                  : idx === 3 && codeRevealedThisRound[activeTeamTab]
                    ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                    : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3]'
              }`}
            >
              {label}
            </span>
          ))}
        </div>

        {/* Solo Mode Guarded Vaults (In Live Table mode, each team views secrets privately in their own Personal Vault above!) */}
        {!sync.isLiveRoom && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Team 4 Secret Keywords Vault */}
            <PrivacyCurtain
              mode="tap"
              playerName={activeTeamTab === 'white' ? 'White Team' : 'Black Team'}
              markerColorId={activeTeamTab === 'white' ? 'cobalt' : 'slate'}
              resetKey={`kw-${activeTeamTab}-${vaultResetKey}`}
              title={`${activeTeamTab === 'white' ? 'White Team' : 'Black Team'} — 4 Secret Keywords`}
              subtitle={`ONLY ${activeTeamTab === 'white' ? 'White Team' : 'Black Team'} members may look! These 4 numbered words stay fixed for the entire game.`}
              revealLabel={`Reveal ${activeTeamTab === 'white' ? 'White' : 'Black'} Team Keywords`}
              doneLabel="Lock Keyword Vault"
            >
              <div className="grid grid-cols-2 gap-2.5 py-1">
                {activeTeam.keywords.map((word, idx) => (
                  <div
                    key={word}
                    className="rounded-xl bg-[#FAF7F2] border-2 border-[#E5DFD3] p-3 text-center"
                  >
                    <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-[#1F2430] text-white mb-1">
                      #{idx + 1}
                    </span>
                    <p className="font-display text-lg sm:text-xl font-extrabold text-[#1F2430] tracking-wide">
                      {word}
                    </p>
                  </div>
                ))}
              </div>
            </PrivacyCurtain>

            {/* 2. Encryptor 3-Digit Code Card Vault */}
            <PrivacyCurtain
              mode="hold"
              playerName={`${activeTeamTab === 'white' ? 'White' : 'Black'} Encryptor`}
              markerColorId={activeTeamTab === 'white' ? 'indigo' : 'plum'}
              resetKey={`code-${activeTeamTab}-${vaultResetKey}`}
              title={`Round ${Math.min(round, 8)} Encryptor Code Card`}
              subtitle="Press & hold privately to see your secret 3-digit code and the matching keywords in exact order!"
              revealLabel="Hold to Peek 3-Digit Code"
            >
              <div className="space-y-3 text-center py-1">
                <div className="flex items-center justify-center gap-2">
                  {currentCode.map((digit, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-12 h-12 rounded-2xl bg-[#1F2430] text-white font-display text-2xl font-extrabold flex items-center justify-center shadow-sm">
                        {digit}
                      </span>
                      {i < 2 && <span className="font-extrabold text-[#525B6E]">—</span>}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  {currentCode.map((digit, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-2 py-2"
                    >
                      <p className="text-[10px] font-extrabold uppercase text-[#6B7280]">
                        Clue {idx + 1} (#{digit})
                      </p>
                      <p className="font-bold text-xs sm:text-sm text-[#1F2430] truncate">
                        {activeTeam.keywords[digit - 1]}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </PrivacyCurtain>
          </div>
        )}

        {/* Round Clue Logger & Code Reveal */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#1D4ED8]" />
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                Round {Math.min(round, 8)} Clues —{' '}
                {activeTeamTab === 'white' ? 'White Team' : 'Black Team'} Transmission
              </h3>
            </div>
            <button
              type="button"
              onClick={() => drawNewCodeForTeam(activeTeamTab)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Draw Different Code Card
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {([0, 1, 2] as const).map((slotIdx) => (
              <div key={slotIdx}>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1">
                  Clue {slotIdx + 1}
                </label>
                <input
                  type="text"
                  value={clueInputs[activeTeamTab][slotIdx]}
                  onChange={(e) => updateClueDraft(activeTeamTab, slotIdx, e.target.value)}
                  placeholder={`Spoken clue #${slotIdx + 1}...`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#525B6E]">
              {round === 1
                ? 'Round 1: Own team decodes first — no opponent Interception yet!'
                : 'Round 2+: Rival team guesses Interception FIRST, then own team decodes!'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {codeRevealedThisRound[activeTeamTab] && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#059669] text-xs font-extrabold text-[#065F46]">
                  <Check className="w-4 h-4" />
                  True Code: {formatCode(currentCode)}
                </span>
              )}
              <button
                type="button"
                onClick={() => logCluesForTeam(activeTeamTab, clueInputs[activeTeamTab])}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                {loggedThisRound[activeTeamTab]
                  ? `Update Logged Clues (${formatCode(currentCode)})`
                  : codeRevealedThisRound[activeTeamTab]
                    ? `Log Clues to #1–#4 (${formatCode(currentCode)})`
                    : 'Reveal True Code & Log to #1–#4'}
              </button>
            </div>
          </div>
        </div>

        {/* 4-Column Clue History Dossier for Active Team */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base font-bold text-[#1F2430] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#1D4ED8]" />
              {activeTeamTab === 'white' ? 'White Team' : 'Black Team'} Public Clue Dossier (#1–#4)
            </h4>
            <span className="text-xs text-[#525B6E]">
              Rivals study these columns to intercept future codes!
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {([1, 2, 3, 4] as const).map((colNum) => {
              const entries = activeTeam.columns[colNum];
              return (
                <div
                  key={colNum}
                  className="rounded-xl bg-white border-2 border-[#E5DFD3] overflow-hidden flex flex-col min-h-[140px]"
                >
                  <div
                    className={`px-3 py-2 text-center font-extrabold text-xs uppercase tracking-widest border-b ${
                      activeTeamTab === 'white'
                        ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                        : 'bg-[#F1F5F9] text-[#1F2430] border-[#CBD5E1]'
                    }`}
                  >
                    Keyword #{colNum}
                  </div>
                  <div className="p-2.5 space-y-1.5 flex-1">
                    {entries.length === 0 ? (
                      <p className="text-xs text-[#525B6E] italic text-center pt-5">
                        No clues logged yet
                      </p>
                    ) : (
                      entries.map((item, i) => (
                        <div
                          key={`${item.round}-${i}`}
                          className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                        >
                          <span className="font-bold text-[#1F2430] break-words">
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
      </div>

      {/* End-of-Game / Tiebreaker Full 8-Keyword Reveal Drawer */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#525B6E]" />
            <div>
              <h4 className="font-display text-sm font-bold text-[#1F2430]">
                End-of-Game / Tiebreaker Keyword Reveal
              </h4>
              <p className="text-xs text-[#525B6E]">
                Only open once the game is completely over to verify all 8 secret keywords!
              </p>
            </div>
          </div>
          {showAllKeywordsFinale ? (
            <button
              type="button"
              onClick={() => {
                setShowAllKeywordsFinale(false);
                setConfirmEarlyKeywordReveal(false);
                playClick(soundEnabled);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <EyeOff className="w-3.5 h-3.5" /> Hide All Keywords
            </button>
          ) : !gameOverStatus && !confirmEarlyKeywordReveal ? (
            <button
              type="button"
              onClick={() => {
                setConfirmEarlyKeywordReveal(true);
                playClick(soundEnabled);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Eye className="w-3.5 h-3.5" /> Reveal All 8 Keywords
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {!gameOverStatus && (
                <button
                  type="button"
                  onClick={() => setConfirmEarlyKeywordReveal(false)}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-[#525B6E] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowAllKeywordsFinale(true);
                  setConfirmEarlyKeywordReveal(false);
                  playClick(soundEnabled);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                  gameOverStatus
                    ? 'text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    : 'text-white bg-[#BE123C] hover:bg-[#9F1239]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {gameOverStatus ? 'Reveal All 8 Keywords' : 'Confirm: Reveal Early'}
              </button>
            </div>
          )}
        </div>

        {showAllKeywordsFinale && (
          <div className="mt-4 pt-4 border-t border-[#E5DFD3] grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF] mb-2">
                White Team Keywords
              </p>
              <div className="grid grid-cols-2 gap-2">
                {teams.white.keywords.map((w, i) => (
                  <div
                    key={w}
                    className="bg-white rounded-lg px-3 py-2 text-xs font-extrabold text-[#1F2430] border border-[#BFDBFE]"
                  >
                    #{i + 1}: {w}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] p-3.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430] mb-2">
                Black Team Keywords
              </p>
              <div className="grid grid-cols-2 gap-2">
                {teams.black.keywords.map((w, i) => (
                  <div
                    key={w}
                    className="bg-white rounded-lg px-3 py-2 text-xs font-extrabold text-[#1F2430] border border-[#CBD5E1]"
                  >
                    #{i + 1}: {w}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DecryptoModule;
