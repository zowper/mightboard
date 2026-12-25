import { useEffect, useState } from 'react';
import {
  Gift,
  X,
  Printer,
  Sparkles,
  CheckCircle2,
  Users,
  Palette,
  BookOpen,
  Smartphone,
  ArrowUpRight,
  Copy,
  Check,
  Download,
} from 'lucide-react';
import { useParty } from '../context/PartyContext';

const LIVE_APP_URL = 'https://zowper.github.io/mightboard/';

interface GiftBoxModalProps {
  onSelectGame: (slug: string) => void;
}

const RECOMMENDATIONS = [
  {
    vibe: 'Loud Verbal & Team Classics',
    accent: '#9F1239',
    softBg: '#FFF1F2',
    border: '#FECDD3',
    picks: [
      { id: 'codenames', label: 'Codenames' },
      { id: 'catch-phrase', label: 'Catch Phrase' },
      { id: 'taboo', label: 'Taboo' },
      { id: 'fishbowl', label: 'Fishbowl' },
      { id: 'cranium', label: 'Cranium' },
    ],
  },
  {
    vibe: 'Stunts & Stupid Human Tricks',
    accent: '#92400E',
    softBg: '#FFFBEB',
    border: '#FDE68A',
    picks: [
      { id: 'wanna-bet', label: 'Wanna Bet?' },
      { id: 'minute-to-win-it', label: 'Minute to Win It' },
      { id: 'taskmaster', label: 'Taskmaster' },
    ],
  },
  {
    vibe: 'Roll-and-Write & Spatial Puzzles (1–12p)',
    accent: '#065F46',
    softBg: '#ECFDF5',
    border: '#A7F3D0',
    picks: [
      { id: 'cartographers', label: 'Cartographers' },
      { id: 'railroad-ink', label: 'Railroad Ink' },
      { id: 'qwixx', label: 'Qwixx' },
      { id: 'boggle', label: 'Boggle' },
    ],
  },
  {
    vibe: 'Laugh-Out-Loud Drawing & Bluffing',
    accent: '#5B21B6',
    softBg: '#F5F3FF',
    border: '#DDD6FE',
    picks: [
      { id: 'drawful', label: 'Drawful' },
      { id: 'monsdrawsity', label: 'MonsDRAWsity' },
      { id: 'telestrations', label: 'Telestrations' },
      { id: 'fake-artist-goes-to-new-york', label: 'Fake Artist' },
    ],
  },
  {
    vibe: 'Instant Icebreakers & Betting',
    accent: '#1E40AF',
    softBg: '#EFF6FF',
    border: '#BFDBFE',
    picks: [
      { id: 'blank-slate', label: 'Blank Slate' },
      { id: 'herd-mentality', label: 'Herd Mentality' },
      { id: 'wits-and-wagers', label: 'Wits & Wagers' },
      { id: 'say-anything', label: 'Say Anything' },
    ],
  },
  {
    vibe: 'Clever Co-op & Word Connections',
    accent: '#115E59',
    softBg: '#F0FDFA',
    border: '#99F6E4',
    picks: [
      { id: 'just-one', label: 'Just One' },
      { id: 'back-to-back', label: 'Back to Back' },
      { id: 'word-bridges', label: 'Word Bridges' },
      { id: 'wavelength', label: 'Wavelength' },
    ],
  },
];

export function GiftBoxModal({ onSelectGame }: GiftBoxModalProps) {
  const { giftGuideOpen, setGiftGuideOpen } = useParty();
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!giftGuideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGiftGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [giftGuideOpen, setGiftGuideOpen]);

  if (!giftGuideOpen) return null;

  const handleJump = (slug: string) => {
    setGiftGuideOpen(false);
    onSelectGame(slug);
  };

  const handleCopyUrl = () => {
    const finish = () => {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(LIVE_APP_URL)
        .then(finish)
        .catch(() => {
          fallbackCopy(LIVE_APP_URL);
          finish();
        });
    } else {
      fallbackCopy(LIVE_APP_URL);
      finish();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F2430]/45 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={() => setGiftGuideOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mightboard Games Gift Box and Print Guide"
        className="relative z-10 w-full max-w-2xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#E5DFD3] overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Festive Gradient Top Strip */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #059669 0%, #D97706 50%, #E11D48 100%)',
          }}
        />

        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E5DFD3] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#1F2430] leading-tight">
                Mightboard Games — Gift Box &amp; Guide
              </h2>
              <p className="text-xs text-[#525B6E]">
                Merry Christmas, Melinda! Everything inside your 33-game Whiteboard Party Box
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setGiftGuideOpen(false)}
            className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition"
            aria-label="Close Gift Box Guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Install as Offline Phone App */}
          <section className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="font-display text-base font-bold text-[#1F2430]">
                  Install on Any iPhone or Android (Works 100% Offline)
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied Link!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy App Link
                  </>
                )}
              </button>
            </div>

            <div className="mb-3 px-3 py-2 rounded-xl bg-white border border-[#BFDBFE] text-xs sm:text-sm font-mono font-bold text-[#1E40AF] break-all">
              {LIVE_APP_URL}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#1E3A8A]">
              <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-3">
                <div className="font-extrabold text-[#1F2430] mb-1">iPhone &amp; iPad (Safari)</div>
                <p className="leading-relaxed">
                  Open the link in Safari, tap the <strong>Share</strong> icon (square with ↑), then choose{' '}
                  <strong>Add to Home Screen</strong>.
                </p>
              </div>
              <div className="rounded-xl bg-white/90 border border-[#DBEAFE] p-3">
                <div className="font-extrabold text-[#1F2430] mb-1">Android (Chrome)</div>
                <p className="leading-relaxed">
                  Open the link in Chrome, tap the <strong>⋮ Menu</strong> (top right), then choose{' '}
                  <strong>Install App</strong> or <strong>Add to Home screen</strong>.
                </p>
              </div>
            </div>
          </section>

          {/* What's in the Box */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-3 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
              What&apos;s In Your Game Box
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="cardstock-card rounded-xl p-3.5 flex items-start gap-3">
                <Users className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#1F2430]">12 Dry-Erase Whiteboards</div>
                  <p className="text-xs text-[#525B6E] mt-0.5">
                    Enough boards for big holiday tables — clues, sketches, wagers, and secret slates.
                  </p>
                </div>
              </div>
              <div className="cardstock-card rounded-xl p-3.5 flex items-start gap-3">
                <Palette className="w-5 h-5 text-[#E11D48] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#1F2430]">Colored Dry-Erase Markers</div>
                  <p className="text-xs text-[#525B6E] mt-0.5">
                    Match your physical marker color right inside the Scorekeeper &amp; Fake Artist!
                  </p>
                </div>
              </div>
              <div className="cardstock-card rounded-xl p-3.5 flex items-start gap-3">
                <BookOpen className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#1F2430]">33 QR-Linked Rule Cards</div>
                  <p className="text-xs text-[#525B6E] mt-0.5">
                    Illustrated 5.5&quot;×8.5&quot; cardstock cards: scan any card back to launch that game directly.
                  </p>
                </div>
              </div>
              <div className="cardstock-card rounded-xl p-3.5 flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#7C3AED] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#1F2430]">Mightboard Companion App</div>
                  <p className="text-xs text-[#525B6E] mt-0.5">
                    Word decks, spectrum dial, secret role dealers, timers &amp; scores — zero Wi-Fi required once installed.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Quick-Start Picks */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-3">
              Quick-Start Picks by Vibe
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {RECOMMENDATIONS.map((group) => (
                <div
                  key={group.vibe}
                  className="rounded-xl p-3.5 border"
                  style={{
                    backgroundColor: group.softBg,
                    borderColor: group.border,
                  }}
                >
                  <div
                    className="text-xs font-extrabold uppercase tracking-wide mb-2"
                    style={{ color: group.accent }}
                  >
                    {group.vibe}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.picks.map((pick) => (
                      <button
                        key={pick.id}
                        type="button"
                        onClick={() => handleJump(pick.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#E5DFD3] hover:border-[#1F2430] transition"
                      >
                        {pick.label}
                        <ArrowUpRight className="w-3 h-3 text-[#525B6E]" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Printing & Re-printing Guide */}
          <section className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Printer className="w-4 h-4 text-[#1D4ED8]" />
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                Re-Printing Cardstock Rule Cards (<code className="text-xs font-mono bg-[#F5EFE6] px-1.5 py-0.5 rounded">print/</code>)
              </h3>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm text-[#374151]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#1F2430]">Primary 2-Up Deck:</strong>{' '}
                  <code className="text-xs font-mono bg-[#F5EFE6] px-1 py-0.5 rounded">
                    print/Melindas_Game_Cards_2Up_Duplex.pdf
                  </code>{' '}
                  — prints two 5.5&quot;×8.5&quot; portrait cards per US Letter sheet. Print at{' '}
                  <strong className="text-[#1F2430]">100% / Actual Size</strong> on{' '}
                  <strong className="text-[#1F2430]">80–110 lb cardstock</strong>, double-sided{' '}
                  <strong className="text-[#1F2430]">Flip on Short Edge</strong>, then make one straight cut down the center ticks.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#1F2430]">Full-Page Binder Edition:</strong>{' '}
                  <code className="text-xs font-mono bg-[#F5EFE6] px-1 py-0.5 rounded">
                    print/Melindas_Game_Cards_FullPage_8.5x11.pdf
                  </code>{' '}
                  — 1 full 8.5&quot;×11&quot; card per sheet (Flip on Long Edge, zero cutting).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#1F2430]">Gift Cover &amp; Directory:</strong>{' '}
                  <code className="text-xs font-mono bg-[#F5EFE6] px-1 py-0.5 rounded">
                    print/Melindas_Gift_Cover_and_Printing_Guide.pdf
                  </code>{' '}
                  plus individual 2-page PDFs inside{' '}
                  <code className="text-xs font-mono bg-[#F5EFE6] px-1 py-0.5 rounded">
                    print/individual/
                  </code>.
                </span>
              </li>
            </ul>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-[#E5DFD3] flex justify-end">
          <button
            type="button"
            onClick={() => setGiftGuideOpen(false)}
            className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
          >
            Back to Game Shelf
          </button>
        </div>
      </div>
    </div>
  );
}

function fallbackCopy(text: string): void {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  } catch {
    // ignore
  }
}
