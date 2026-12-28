import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Sparkles, Users, Wifi, X } from 'lucide-react';
import { usePartyRoster } from '../context/PartyContext';
import { GAME_CATALOG } from '../games/catalog';
import { useModalBehavior } from '../hooks/useModalBehavior';
import {
  GiftCoverBadgeSvg,
  TabletopMarkerDivider,
} from './assets/TabletopIllustrations';

export function HolidayBanner() {
  const { holidayBannerVisible, dismissHolidayBanner } = usePartyRoster();
  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [modalArtFailed, setModalArtFailed] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);

  useModalBehavior({
    open: coverModalOpen,
    onClose: () => setCoverModalOpen(false),
    containerRef: modalRef,
  });

  if (!holidayBannerVisible) return null;

  const coverModal = coverModalOpen ? (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#221D1A]/55 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Mightboard Games Gift Box Cover"
    >
      <div
        className="fixed inset-0"
        onClick={() => setCoverModalOpen(false)}
        aria-hidden="true"
      />
      <div
        ref={modalRef}
        className="relative z-10 w-full sm:max-w-2xl bg-[#FBF6EC] paper-canvas rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#DFD2BC] overflow-hidden max-h-[92vh] flex flex-col animate-pop-in pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className="h-2 w-full shrink-0"
          style={{
            background:
              'repeating-linear-gradient(90deg, #047857 0 28px, #D97706 28px 56px, #BE123C 56px 84px)',
          }}
          aria-hidden="true"
        />

        <div className="px-4 sm:px-6 py-3.5 bg-[#FFFDF9] border-b-2 border-[#E5D9C5] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <GiftCoverBadgeSvg className="w-9 h-9 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#221D1A] leading-tight truncate">
                Mightboard Games • Gift Edition
              </h2>
              <p className="font-hand text-sm font-bold text-[#78350F] truncate">
                {GAME_CATALOG.length} Tabletop Party Games • Whiteboards &amp; Dry-Erase Markers
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCoverModalOpen(false)}
            className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] bg-[#F5ECDC] hover:bg-[#EBE0CC] border border-[#CEBFA7] transition shrink-0"
            aria-label="Close Gift Box Cover preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-5 flex justify-center">
              <div className="w-44 sm:w-full max-w-[220px] aspect-[3/4] rounded-2xl overflow-hidden bg-[#FFFDF9] border-2 border-[#221D1A] shadow-[0_6px_0_#CEBFA7,0_14px_26px_-12px_rgba(34,29,26,0.28)]">
                {!modalArtFailed ? (
                  <img
                    src="./artwork/gift-cover.webp"
                    alt="Mightboard Games gift collection cover"
                    onError={() => setModalArtFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#FDF3DC]">
                    <GiftCoverBadgeSvg className="w-24 h-24" />
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-7 space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#047857] text-white">
                <Sparkles className="w-3 h-3" />
                Merry Christmas, Melinda!
              </span>

              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#221D1A] leading-tight">
                Your Complete Whiteboard Game Night Box
              </h3>

              <p className="text-xs sm:text-sm text-[#5C5249] leading-relaxed">
                Every game in this box is crafted for dry-erase whiteboards and markers — with instant companion tools, timers, privacy curtains, and optional multi-phone sync.
              </p>

              <div className="space-y-2 pt-1">
                <div className="rounded-xl bg-[#FFFDF9] border border-[#E5D9C5] px-3 py-2 flex items-start gap-2.5">
                  <BookOpen className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#221D1A] leading-snug">
                    <strong>{GAME_CATALOG.length} Curated Games:</strong> 5 native Co-op favorites plus 13 built-in Co-op variants.
                  </p>
                </div>
                <div className="rounded-xl bg-[#FFFDF9] border border-[#E5D9C5] px-3 py-2 flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#221D1A] leading-snug">
                    <strong>1 Phone or Many:</strong> Pass one phone around the table or join a 4-letter Live Table room.
                  </p>
                </div>
                <div className="rounded-xl bg-[#FFFDF9] border border-[#E5D9C5] px-3 py-2 flex items-start gap-2.5">
                  <Wifi className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#221D1A] leading-snug">
                    <strong>Offline Ready:</strong> Installable PWA with Scoreboard, Party Timer, and Hall of Fame saved locally.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <TabletopMarkerDivider className="w-full max-w-xs h-5" accentColor="#D97706" />
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3 bg-[#FFFDF9] border-t-2 border-[#E5D9C5] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setCoverModalOpen(false)}
            className="btn-tactile px-5 py-2.5 rounded-xl text-sm font-extrabold text-white bg-[#047857] hover:bg-[#065F46] border-2 border-[#065F46] transition"
          >
            Start Playing
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <div className="mb-5 rounded-2xl border-2 border-[#D9B87A] bg-gradient-to-r from-[#FFFDF7] via-[#FDF3DC] to-[#EEF8F2] px-3.5 py-3 sm:px-5 sm:py-4 shadow-[0_4px_0_#DFC79C,0_12px_24px_-12px_rgba(34,29,26,0.18)] relative overflow-hidden">
        {/* Subtle festive confetti motif wash */}
        <div
          className="pointer-events-none absolute inset-0 motif-confetti-burst opacity-80"
          aria-hidden="true"
        />

        {/* Festive gift-ribbon trim along top */}
        <div
          className="absolute top-0 left-0 right-0 h-1.5"
          style={{
            background:
              'repeating-linear-gradient(90deg, #047857 0 28px, #D97706 28px 56px, #BE123C 56px 84px)',
          }}
          aria-hidden="true"
        />

        {/* Subtle decorative corner ribbon bow glow */}
        <div
          className="pointer-events-none absolute -right-10 -bottom-10 w-36 h-36 rounded-full bg-[#F59E0B]/15 blur-xl"
          aria-hidden="true"
        />

        <div className="relative flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {/* Clickable Risograph Gift Cover Thumbnail */}
            <button
              type="button"
              onClick={() => setCoverModalOpen(true)}
              aria-label="Unwrap Collection Cover preview"
              title="Unwrap Collection Cover"
              className="group relative w-12 h-16 sm:w-14 sm:h-[74px] rounded-xl overflow-hidden bg-[#FFFDF9] border-2 border-[#047857] shadow-[0_3px_0_rgba(4,120,87,0.28)] shrink-0 -rotate-2 hover:rotate-0 hover:scale-[1.04] transition-transform"
            >
              {!thumbFailed ? (
                <img
                  src="./artwork/gift-cover.webp"
                  alt="Mightboard Games gift box cover"
                  onError={() => setThumbFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#FDF3DC]">
                  <GiftCoverBadgeSvg className="w-9 h-9" />
                </div>
              )}
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="font-display font-extrabold text-base sm:text-xl text-[#221D1A] leading-tight">
                  Merry Christmas, Melinda!
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#047857] text-white shadow-2xs">
                  <Sparkles className="w-3 h-3" />
                  {GAME_CATALOG.length} Games Unwrapped
                </span>
              </div>
              <p className="font-hand text-sm sm:text-base font-bold text-[#78350F] mt-0.5 leading-snug">
                Grab the whiteboards &amp; dry-erase markers — your whole tabletop game shelf is ready to play!
              </p>
              <button
                type="button"
                onClick={() => setCoverModalOpen(true)}
                className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-extrabold bg-[#FFFDF9] text-[#065F46] border border-[#6EE7B7] hover:bg-[#ECFDF5] shadow-2xs transition"
              >
                <GiftCoverBadgeSvg className="w-4 h-4 shrink-0" />
                <span>Unwrap Collection Cover</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissHolidayBanner}
            className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] bg-[#FFFDF9]/90 hover:bg-[#FFFDF9] border-2 border-[#E5D9C5] hover:border-[#CEBFA7] shadow-2xs transition shrink-0 self-start"
            aria-label="Dismiss Christmas welcome note"
            title="Dismiss note"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {coverModal && typeof document !== 'undefined' ? createPortal(coverModal, document.body) : coverModal}
    </>
  );
}
