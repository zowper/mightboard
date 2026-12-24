import type React from 'react';
import { useState } from 'react';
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
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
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

const DecryptoModule: React.FC<GameCompanionProps> = ({
  openScorekeeper,
  soundEnabled,
}) => {
  const [teams, setTeams] = useState(() => createInitialTeams());
  const [round, setRound] = useState(1);
  const [activeTeamTab, setActiveTeamTab] = useState<TeamKey>('white');
  const [vaultResetKey, setVaultResetKey] = useState(0);
  const [showAllKeywordsFinale, setShowAllKeywordsFinale] = useState(false);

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

  const activeTeam = teams[activeTeamTab];
  const currentCode = activeTeam.codeDeck[activeTeam.codePointer % activeTeam.codeDeck.length];

  // Victory / Defeat / Tiebreaker calculation
  const whiteWon = teams.white.interceptions >= 2;
  const blackWon = teams.black.interceptions >= 2;
  const whiteLost = teams.white.miscommunications >= 2;
  const blackLost = teams.black.miscommunications >= 2;
  const roundLimitReached = round > 8;

  const whiteNet = teams.white.interceptions - teams.white.miscommunications;
  const blackNet = teams.black.interceptions - teams.black.miscommunications;

  const gameOverStatus = (() => {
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
  })();

  const dealFreshGame = () => {
    setTeams(createInitialTeams());
    setRound(1);
    setClueInputs({ white: ['', '', ''], black: ['', '', ''] });
    setCodeRevealedThisRound({ white: false, black: false });
    setLoggedThisRound({ white: false, black: false });
    setShowAllKeywordsFinale(false);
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

  const revealAndLogClues = (teamKey: TeamKey) => {
    const team = teams[teamKey];
    const code = team.codeDeck[team.codePointer % team.codeDeck.length];
    const drafts = clueInputs[teamKey];

    setCodeRevealedThisRound((prev) => ({ ...prev, [teamKey]: true }));

    if (!loggedThisRound[teamKey]) {
      const nextCols = {
        1: [...team.columns[1]],
        2: [...team.columns[2]],
        3: [...team.columns[3]],
        4: [...team.columns[4]],
      };
      code.forEach((digit, idx) => {
        const cleaned = drafts[idx].trim();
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
          <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${badgeBg}`}>
            {label}
          </span>
          <span className="text-xs font-bold text-[#525B6E]">
            Net: <strong className="text-[#1F2430]">{team.interceptions - team.miscommunications}</strong>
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
                    adjustToken(teamKey, 'interceptions', active && team.interceptions === n ? n - 1 : n)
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

  return (
    <div className="space-y-5">
      {/* Top Espionage Status Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
            <Radio className="w-3.5 h-3.5" />
            Round {Math.min(round, 8)} / 8
          </span>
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
          className={`cardstock-card rounded-2xl p-5 border-2 text-center space-y-2 ${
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
        </div>
      )}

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

        {/* Two Guarded Vaults Side-by-Side: Team Keywords + Round Code Card */}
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
                    {i < 2 && <span className="font-extrabold text-[#94A3B8]">—</span>}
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
                onClick={() => revealAndLogClues(activeTeamTab)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                {loggedThisRound[activeTeamTab]
                  ? `Revealed (${formatCode(currentCode)})`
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
                      <p className="text-xs text-[#94A3B8] italic text-center pt-5">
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
          <button
            type="button"
            onClick={() => {
              setShowAllKeywordsFinale((v) => !v);
              playClick(soundEnabled);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            {showAllKeywordsFinale ? (
              <>
                <EyeOff className="w-3.5 h-3.5" /> Hide All Keywords
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" /> Reveal All 8 Keywords
              </>
            )}
          </button>
        </div>

        {showAllKeywordsFinale && (
          <div className="mt-4 pt-4 border-t border-[#E5DFD3] grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF] mb-2">
                White Team Keywords
              </p>
              <div className="grid grid-cols-2 gap-2">
                {teams.white.keywords.map((w, i) => (
                  <div key={w} className="bg-white rounded-lg px-3 py-2 text-xs font-extrabold text-[#1F2430] border border-[#BFDBFE]">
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
                  <div key={w} className="bg-white rounded-lg px-3 py-2 text-xs font-extrabold text-[#1F2430] border border-[#CBD5E1]">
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
