import { Gift, X } from 'lucide-react';
import { useParty } from '../context/PartyContext';

export function HolidayBanner() {
  const { holidayBannerVisible, dismissHolidayBanner } = useParty();

  if (!holidayBannerVisible) return null;

  return (
    <div className="mb-4 rounded-xl border border-[#D9C7A3] bg-gradient-to-r from-[#FFFDF8] via-[#FBF5E8] to-[#F4F9F5] px-3.5 py-2.5 sm:px-4 shadow-2xs relative overflow-hidden">
      {/* Subtle festive top border accent */}
      <div
        className="absolute top-0 left-0 right-0 h-[3px]"
        style={{
          background:
            'linear-gradient(90deg, #059669 0%, #D97706 50%, #E11D48 100%)',
        }}
      />

      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
            <span className="font-display font-bold text-sm sm:text-base text-[#1F2430] leading-tight">
              Merry Christmas, Melinda!
            </span>
            <span className="text-xs text-[#525B6E] truncate">
              33 whiteboard games, ready whenever you are.
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={dismissHolidayBanner}
          className="p-1.5 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-white/90 border border-transparent hover:border-[#E5DFD3] transition shrink-0"
          aria-label="Dismiss Christmas welcome note"
          title="Dismiss note"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
