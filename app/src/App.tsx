import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PartyProvider, useParty } from './context/PartyContext';
import { LeaderboardProvider, useLeaderboard } from './context/LeaderboardContext';
import { RoomProvider, useRoom } from './context/RoomContext';
import { TopNav } from './components/TopNav';
import { GameLibrary } from './components/GameLibrary';
import { GameWorkspace, type WorkspaceTab } from './components/GameWorkspace';
import { ScorekeeperDrawer } from './components/ScorekeeperDrawer';
import { TimerDrawer } from './components/TimerWidget';
import { PartyToolkit } from './components/PartyToolkit';
import { GiftBoxModal } from './components/GiftBoxModal';
import { HallOfFameModal } from './components/HallOfFameModal';
import { RoomModal } from './components/RoomModal';
import { getAllGames, getGameBySlug } from './games/registry';
import { normalizeRoomCode } from './sync/transport';

interface ParsedRoute {
  slug: string | null;
  tab: WorkspaceTab;
}

const SLUG_ALIASES: Record<string, string> = {
  medium: 'word-bridges',
  'phantom-ink': 'invisible-ink',
};

function resolveGameEntry(slug: string | null) {
  if (!slug) return undefined;
  return (
    getGameBySlug(slug) ??
    (SLUG_ALIASES[slug] ? getGameBySlug(SLUG_ALIASES[slug]) : undefined)
  );
}

function parseRouteFromLocation(): ParsedRoute {
  // Support #/game/:slug and #/game/:slug/:tab (offline/static friendly) as well as /game/:slug
  const hashMatch = window.location.hash.match(
    /^#\/game\/([^/?#]+)(?:\/(play|rules|leaderboard))?/
  );
  if (hashMatch && hashMatch[1]) {
    const rawSlug = decodeURIComponent(hashMatch[1]);
    return {
      slug: resolveGameEntry(rawSlug)?.definition.id ?? rawSlug,
      tab: (hashMatch[2] as WorkspaceTab) || 'play',
    };
  }
  const pathMatch = window.location.pathname.match(
    /\/game\/([^/?#]+)(?:\/(play|rules|leaderboard))?/
  );
  if (pathMatch && pathMatch[1]) {
    const rawSlug = decodeURIComponent(pathMatch[1]);
    return {
      slug: resolveGameEntry(rawSlug)?.definition.id ?? rawSlug,
      tab: (pathMatch[2] as WorkspaceTab) || 'play',
    };
  }
  return { slug: null, tab: 'play' };
}

function AppShell() {
  const { setGiftGuideOpen } = useParty();
  const { setHallOfFameOpen } = useLeaderboard();
  const {
    setPendingJoinCode,
    setRoomModalOpen,
    notifyHostRouteGame,
    registerHostGameFollower,
  } = useRoom();

  const allGames = useMemo(() => getAllGames(), []);
  const [route, setRoute] = useState<ParsedRoute>(() => parseRouteFromLocation());
  const routeSlugRef = useRef<string | null>(route.slug);
  routeSlugRef.current = route.slug;

  // Detect ?room=CODE on initial load and open Join modal pre-filled
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawCode = params.get('room');
    if (rawCode) {
      const clean = normalizeRoomCode(rawCode);
      if (clean.length === 4) {
        setPendingJoinCode(clean);
        setRoomModalOpen(true);
      }
    }
  }, [setPendingJoinCode, setRoomModalOpen]);

  useEffect(() => {
    const onRouteChange = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  const activeEntry = resolveGameEntry(route.slug);

  // Sync Host's active game route to RoomContext
  useEffect(() => {
    notifyHostRouteGame(activeEntry?.definition.id ?? null);
  }, [activeEntry?.definition.id, notifyHostRouteGame]);

  // Keep browser tab title accurate for active game
  useEffect(() => {
    document.title = activeEntry
      ? `${activeEntry.definition.title} — Mightboard Games`
      : "Mightboard Games — Melinda's Whiteboard Party Box";
  }, [activeEntry]);

  const navigateHome = useCallback(() => {
    setRoute({ slug: null, tab: 'play' });
    // Keep subpath (e.g. /mightboard/) intact by updating only the hash
    if (window.location.hash !== '#/') {
      window.location.hash = '/';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToGame = useCallback(
    (slug: string, tab: WorkspaceTab = 'play') => {
      const resolvedSlug = resolveGameEntry(slug)?.definition.id ?? slug;
      const encoded = encodeURIComponent(resolvedSlug);
      const nextHash = tab === 'play' ? `/game/${encoded}` : `/game/${encoded}/${tab}`;
      setRoute({ slug: resolvedSlug, tab });
      if (window.location.hash !== `#${nextHash}`) {
        window.location.hash = nextHash;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleWorkspaceTabChange = useCallback(
    (tab: WorkspaceTab) => {
      const currentSlug = routeSlugRef.current;
      if (!currentSlug) return;
      const encoded = encodeURIComponent(currentSlug);
      const nextHash = tab === 'play' ? `#/game/${encoded}` : `#/game/${encoded}/${tab}`;
      setRoute((prev) => (prev.tab === tab ? prev : { ...prev, tab }));
      if (window.location.hash !== nextHash) {
        try {
          window.history.replaceState(null, '', nextHash);
        } catch {
          window.location.hash = nextHash.slice(1);
        }
      }
    },
    []
  );

  // Auto-follow Host's active game on Guest phones (without overriding local tab if already on that game)
  useEffect(() => {
    return registerHostGameFollower((hostSlug) => {
      const resolvedHostSlug = hostSlug
        ? resolveGameEntry(hostSlug)?.definition.id ?? hostSlug
        : null;
      if (routeSlugRef.current === resolvedHostSlug) return;
      if (resolvedHostSlug) {
        window.location.hash = `/game/${encodeURIComponent(resolvedHostSlug)}`;
        setRoute({ slug: resolvedHostSlug, tab: 'play' });
      } else {
        window.location.hash = '/';
        setRoute({ slug: null, tab: 'play' });
      }
    });
  }, [registerHostGameFollower]);

  return (
    <div className="min-h-screen flex flex-col paper-canvas text-[#1F2430]">
      <TopNav
        onGoHome={navigateHome}
        activeGameTitle={activeEntry?.definition.title}
      />

      <div className="flex-1">
        {activeEntry ? (
          <GameWorkspace
            key={activeEntry.definition.id}
            entry={activeEntry}
            initialTab={route.tab}
            onTabChange={handleWorkspaceTabChange}
            onBack={navigateHome}
          />
        ) : (
          <GameLibrary entries={allGames} onSelectGame={(slug) => navigateToGame(slug, 'play')} />
        )}
      </div>

      {/* Subtle Footer */}
      <footer className="mt-12 border-t border-[#E5DFD3] bg-white/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#525B6E]">
          <span className="font-semibold text-[#1F2430]">
            Mightboard Games • Melinda&apos;s Whiteboard Party Box
          </span>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span>100% Offline-Ready PWA • Live Multi-Phone Sync</span>
            <button
              type="button"
              onClick={() => setRoomModalOpen(true)}
              className="font-bold text-[#1D4ED8] hover:underline"
            >
              Live Table
            </button>
            <button
              type="button"
              onClick={() => setHallOfFameOpen(true)}
              className="font-bold text-[#B45309] hover:underline"
            >
              Hall of Fame
            </button>
            <button
              type="button"
              onClick={() => setGiftGuideOpen(true)}
              className="font-bold text-[#047857] hover:underline"
            >
              Gift Box &amp; Install Guide
            </button>
          </div>
        </div>
      </footer>

      {/* Universal Party Overlays */}
      <ScorekeeperDrawer />
      <TimerDrawer />
      <PartyToolkit />
      <GiftBoxModal onSelectGame={(slug) => navigateToGame(slug, 'play')} />
      <HallOfFameModal
        onOpenGameLeaderboard={(slug) => navigateToGame(slug, 'leaderboard')}
      />
      <RoomModal />
    </div>
  );
}

export function App() {
  return (
    <PartyProvider>
      <LeaderboardProvider>
        <RoomProvider>
          <AppShell />
        </RoomProvider>
      </LeaderboardProvider>
    </PartyProvider>
  );
}

export default App;
