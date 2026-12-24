import { Gift, Sparkles, X } from 'lucide-react';
import { useParty } from '../context/PartyContext';

export function HolidayBanner() {
  const { holidayBannerVisible, dismissHolidayBanner, setGiftGuideOpen } = useParty();

  if (!holidayBannerVisible) return null;

  return (
    <div className="mb-6 rounded-2xl border border-[#D9C7A3] bg-gradient-to-r from-[#FFFDF8] via-[#FBF5E8] to-[#F4F9F5] px-4 py-3.5 sm:px-5 sm:py-4 shadow-2xs relative overflow-hidden">
      {/* Subtle festive top border accent */}
      <div
        className="absolute top-0 left-0 right-0 h-1"
        style={{
          background:
            'linear-gradient(90deg, #059669 0%, #D97706 50%, #E11D48 100%)',
        }}
      />

      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-bold text-base sm:text-lg text-[#1F2430]">
                Merry Christmas, Melinda!
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                <Sparkles className="w-3 h-3" />
                Mightboard Games
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#525B6E] mt-0.5">
              Welcome to <strong className="text-[#1F2430]">Mightboard Games</strong> — 12 whiteboards, vibrant markers, and your offline companion app for 20 tabletop party games.{' '}
              <button
                type="button"
                onClick={() => setGiftGuideOpen(true)}
                className="font-bold text-[#047857] hover:underline ml-0.5"
              >
                Gift Box &amp; Phone Install Guide →
              </button>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={dismissHolidayBanner}
          className="p-1.5 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-white/80 transition shrink-0"
          aria-label="Dismiss Christmas welcome note"
          title="Dismiss note"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
