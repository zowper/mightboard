import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PartyProvider } from './context/PartyContext';
import { LeaderboardProvider, useLeaderboard } from './context/LeaderboardContext';
import { RoomProvider, useRoom } from './context/RoomContext';
import { TopNav } from './components/TopNav';
import { GameLibrary } from './components/GameLibrary';
import { GameWorkspace, type WorkspaceTab } from './components/GameWorkspace';
import { ScorekeeperDrawer } from './components/ScorekeeperDrawer';
import { TimerDrawer } from './components/TimerWidget';
import { PartyToolkit } from './components/PartyToolkit';
import { HallOfFameModal } from './components/HallOfFameModal';
import { RoomModal } from './components/RoomModal';
import { getAllGames, getGameBySlug } from './games/registry';
import { canonicalizeGameSlug } from './games/slugs';
import { MQTT_BROKERS, normalizeRoomCode } from './sync/transport';
import {
  getGameTheme,
  getGameThemeCssVars,
  getMotifClass,
} from './utils/gameThemes';

interface ParsedRoute {
  slug: string | null;
  tab: WorkspaceTab;
}

function resolveGameEntry(slug: string | null) {
  if (!slug) return undefined;
  return getGameBySlug(canonicalizeGameSlug(slug));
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
  const { setHallOfFameOpen } = useLeaderboard();
  const {
    setPendingJoinCode,
    setPendingBrokerIndex,
    setRoomModalOpen,
    notifyHostRouteGame,
    registerHostGameFollower,
  } = useRoom();

  const allGames = useMemo(() => getAllGames(), []);
  const [route, setRoute] = useState<ParsedRoute>(() => parseRouteFromLocation());
  const routeSlugRef = useRef<string | null>(route.slug);
  routeSlugRef.current = route.slug;

  // Detect ?room=CODE&b=INDEX on initial load and open Join modal pre-filled
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawCode = params.get('room');
    if (rawCode) {
      const clean = normalizeRoomCode(rawCode);
      if (clean.length === 4) {
        setPendingJoinCode(clean);
        const rawBroker = params.get('b');
        const parsedBroker = rawBroker !== null ? Number.parseInt(rawBroker, 10) : NaN;
        if (
          rawBroker !== null &&
          /^\d+$/.test(rawBroker.trim()) &&
          Number.isInteger(parsedBroker) &&
          parsedBroker >= 0 &&
          parsedBroker < MQTT_BROKERS.length
        ) {
          setPendingBrokerIndex(parsedBroker);
        } else {
          setPendingBrokerIndex(null);
        }
        setRoomModalOpen(true);
      }
    }
  }, [setPendingJoinCode, setPendingBrokerIndex, setRoomModalOpen]);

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
  const activeTheme = useMemo(
    () => (activeEntry ? getGameTheme(activeEntry.definition.id) : null),
    [activeEntry]
  );
  const activeThemeVars = useMemo(
    () => (activeEntry ? getGameThemeCssVars(activeEntry.definition.id) : undefined),
    [activeEntry]
  );

  // Sync Host's active game route to RoomContext
  useEffect(() => {
    notifyHostRouteGame(activeEntry?.definition.id ?? null);
  }, [activeEntry?.definition.id, notifyHostRouteGame]);

  // Keep browser tab title accurate for active game
  useEffect(() => {
    document.title = activeEntry
      ? `${activeEntry.definition.title} — Mightboard Games`
      : 'Mightboard Games';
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
    <div
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        activeTheme
          ? `${getMotifClass(activeTheme.motif)}`
          : 'tabletop-canvas text-[#221D1A]'
      }`}
      style={
        activeTheme
          ? {
              ...activeThemeVars,
              backgroundColor: activeTheme.pageBg,
              color: activeTheme.ink,
            }
          : undefined
      }
    >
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

      {/* Warm Tabletop Footer */}
      <footer
        className="mt-10 border-t backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
        style={
          activeTheme
            ? {
                borderColor: activeTheme.border,
                backgroundColor: activeTheme.surface,
              }
            : {
                borderColor: '#E5D9C5',
                backgroundColor: 'rgba(255, 253, 249, 0.85)',
              }
        }
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[#5C5249]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-display font-bold text-sm text-[#221D1A]">
              {activeEntry ? 'Mightboard Games' : 'Mightboard Games • Made for Melinda'}
            </span>
            {activeTheme && (
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border"
                style={{
                  backgroundColor: activeTheme.badgeBg,
                  color: activeTheme.badgeText,
                  borderColor: activeTheme.border,
                }}
              >
                {activeTheme.vibeLabel}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setRoomModalOpen(true)}
              className="px-3 py-1.5 rounded-lg font-bold border transition"
              style={
                activeTheme
                  ? {
                      backgroundColor: activeTheme.badgeBg,
                      color: activeTheme.badgeText,
                      borderColor: activeTheme.border,
                    }
                  : {
                      backgroundColor: '#EFF6FF',
                      color: '#1E40AF',
                      borderColor: '#BFDBFE',
                    }
              }
            >
              Live Table
            </button>
            <button
              type="button"
              onClick={() => setHallOfFameOpen(true)}
              className="px-3 py-1.5 rounded-lg font-bold bg-[#FEF3C7] text-[#78350F] border border-[#F3D299] hover:bg-[#FDE68A] transition"
            >
              Hall of Fame
            </button>
          </div>
        </div>
      </footer>

      {/* Universal Party Overlays */}
      <ScorekeeperDrawer />
      <TimerDrawer />
      <PartyToolkit />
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
