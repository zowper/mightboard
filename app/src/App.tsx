import { useCallback, useEffect, useMemo, useState } from 'react';
import { PartyProvider, useParty } from './context/PartyContext';
import { TopNav } from './components/TopNav';
import { GameLibrary } from './components/GameLibrary';
import { GameWorkspace } from './components/GameWorkspace';
import { ScorekeeperDrawer } from './components/ScorekeeperDrawer';
import { TimerDrawer } from './components/TimerWidget';
import { PartyToolkit } from './components/PartyToolkit';
import { GiftBoxModal } from './components/GiftBoxModal';
import { getAllGames, getGameBySlug } from './games/registry';

function parseSlugFromLocation(): string | null {
  // Support both #/game/:slug (offline/static friendly) and /game/:slug
  const hashMatch = window.location.hash.match(/^#\/game\/([^/?#]+)/);
  if (hashMatch && hashMatch[1]) {
    return decodeURIComponent(hashMatch[1]);
  }
  const pathMatch = window.location.pathname.match(/\/game\/([^/?#]+)/);
  if (pathMatch && pathMatch[1]) {
    return decodeURIComponent(pathMatch[1]);
  }
  return null;
}

function AppShell() {
  const { setGiftGuideOpen } = useParty();
  const allGames = useMemo(() => getAllGames(), []);
  const [activeSlug, setActiveSlug] = useState<string | null>(() =>
    parseSlugFromLocation()
  );

  useEffect(() => {
    const onRouteChange = () => {
      setActiveSlug(parseSlugFromLocation());
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  const navigateHome = useCallback(() => {
    setActiveSlug(null);
    // Keep subpath (e.g. /mightboard/) intact by updating only the hash
    if (window.location.hash !== '#/') {
      window.location.hash = '/';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToGame = useCallback((slug: string) => {
    setActiveSlug(slug);
    window.location.hash = `/game/${encodeURIComponent(slug)}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const activeEntry = activeSlug ? getGameBySlug(activeSlug) : undefined;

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
            onBack={navigateHome}
          />
        ) : (
          <GameLibrary entries={allGames} onSelectGame={navigateToGame} />
        )}
      </div>

      {/* Subtle Footer */}
      <footer className="mt-12 border-t border-[#E5DFD3] bg-white/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#525B6E]">
          <span className="font-semibold text-[#1F2430]">
            Mightboard Games • Melinda&apos;s Whiteboard Party Box
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span>100% Offline-Ready PWA • 20 Games for 12 Whiteboards</span>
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
      <GiftBoxModal onSelectGame={navigateToGame} />
    </div>
  );
}

export function App() {
  return (
    <PartyProvider>
      <AppShell />
    </PartyProvider>
  );
}

export default App;
